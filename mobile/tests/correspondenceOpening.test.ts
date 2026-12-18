import assert from 'node:assert/strict'
import test from 'node:test'
import {
  hasPreviouslyOpenedLetter,
  keepOpenedLetterForReturn,
  revealConfirmedMessage,
  takeOpenedLetterForReturn,
} from '../src/correspondenceOpening.ts'

test('opening the envelope does not fetch the message until an opening was previously recorded', () => {
  assert.equal(hasPreviouslyOpenedLetter(null), false)
  assert.equal(hasPreviouslyOpenedLetter(undefined), false)
  assert.equal(hasPreviouslyOpenedLetter('2026-12-02T10:00:00Z'), true)
})

test('does not reveal a message when opening confirmation fails', async () => {
  let revealed: string | null = null
  let requestCount = 0

  await assert.rejects(
    revealConfirmedMessage(
      async () => {
        requestCount += 1
        throw new Error('DELIVERY_NOT_ARRIVED')
      },
      (message) => { revealed = message },
    ),
    /DELIVERY_NOT_ARRIVED/,
  )

  assert.equal(requestCount, 1)
  assert.equal(revealed, null)
})

test('reveals only the message returned after successful confirmation', async () => {
  const events: string[] = []

  await revealConfirmedMessage(
    async () => {
      events.push('confirmed')
      return 'mensagem autorizada'
    },
    (message) => events.push(`revealed:${message}`),
  )

  assert.deepEqual(events, ['confirmed', 'revealed:mensagem autorizada'])
})

test('returns an opened letter to its correspondence screen only once', () => {
  const message = {
    public_id: 'carta-123',
    message: 'Conteúdo autorizado',
    delivered_at: null,
    opened_at: '2026-12-05T10:00:00Z',
  }

  keepOpenedLetterForReturn('carta-123', message)

  assert.equal(takeOpenedLetterForReturn('outra-carta'), null)
  assert.deepEqual(takeOpenedLetterForReturn('carta-123'), message)
  assert.equal(takeOpenedLetterForReturn('carta-123'), null)
})
