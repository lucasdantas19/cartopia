import assert from 'node:assert/strict'
import test from 'node:test'
import { canInviteLetterCreation } from '../src/utils/letterReveal.ts'

test('invites recipients only after the letter is revealed', () => {
  assert.equal(canInviteLetterCreation('recipient', null, 'closed'), false)
  assert.equal(canInviteLetterCreation('recipient', 'Olá!', 'opening'), false)
  assert.equal(canInviteLetterCreation('recipient', 'Olá!', 'opened'), true)
  assert.equal(canInviteLetterCreation('recipient', null, 'opened'), false)
})

test('never invites the sender to create from the reveal', () => {
  assert.equal(canInviteLetterCreation('sender', 'Olá!', 'opened'), false)
})
