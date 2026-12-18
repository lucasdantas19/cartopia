import assert from 'node:assert/strict'
import test from 'node:test'
import { parseDeliveryLink } from '../src/services/accessToken.ts'

test('parses the complete public delivery link and preserves the access role', () => {
  assert.deepEqual(
    parseDeliveryLink('https://cartopia.example/d/carta-123#token=segredo&role=sender'),
    { publicId: 'carta-123', token: 'segredo', role: 'sender' },
  )
})

test('rejects public delivery links without a delivery token', () => {
  assert.equal(parseDeliveryLink('https://cartopia.example/d/carta-123'), null)
  assert.equal(parseDeliveryLink('https://cartopia.example/privacidade#token=segredo'), null)
  assert.equal(parseDeliveryLink(''), null)
})

test('accepts a copied same-site delivery path', () => {
  assert.deepEqual(
    parseDeliveryLink('/d/carta-456#token=destinatario'),
    { publicId: 'carta-456', token: 'destinatario', role: 'recipient' },
  )
})
