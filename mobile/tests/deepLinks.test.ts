import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createDeliveryShareUrl,
  deliveryPath,
  parseDeliveryLink,
  previewDeliveryShareUrl,
} from '../src/deepLinks.ts'

test('parses recipient delivery links', () => {
  assert.deepEqual(parseDeliveryLink('https://cartopia.test/d/abc-123#token=secret'), {
    publicId: 'abc-123',
    token: 'secret',
    role: 'recipient',
  })
})

test('parses sender role and preserves encoded values', () => {
  const path = deliveryPath('abc/123', 'token value', 'sender')
  assert.deepEqual(parseDeliveryLink(`https://cartopia.test${path}`), {
    publicId: 'abc/123',
    token: 'token value',
    role: 'sender',
  })
})

test('rejects links without an access token', () => {
  assert.equal(parseDeliveryLink('https://cartopia.test/d/abc-123'), null)
})

test('creates different web links for recipient and sender', () => {
  assert.equal(
    createDeliveryShareUrl('https://cartopia.test/', 'abc/123', 'recipient token', 'recipient'),
    'https://cartopia.test/d/abc%2F123#token=recipient%20token',
  )
  assert.equal(
    createDeliveryShareUrl('https://cartopia.test/', 'abc/123', 'sender token', 'sender'),
    'https://cartopia.test/d/abc%2F123#token=sender%20token&role=sender',
  )
  assert.equal(createDeliveryShareUrl('', 'abc', 'token', 'recipient'), null)
})

test('shows a short link preview without exposing the access token', () => {
  const url = createDeliveryShareUrl('https://cartopia.test/', '12345678-abcdef', 'secret-token', 'sender')

  assert.equal(previewDeliveryShareUrl(url!), 'cartopia.test/d/12345678…')
  assert.deepEqual(parseDeliveryLink(url!), {
    publicId: '12345678-abcdef',
    token: 'secret-token',
    role: 'sender',
  })
})

test('rejects malformed and unsupported tracking links without throwing', () => {
  assert.equal(parseDeliveryLink('https://cartopia.test/d/%ZZ#token=secret'), null)
  assert.equal(parseDeliveryLink('https://cartopia.test/d/abc#token=%ZZ'), null)
  assert.equal(parseDeliveryLink('file:///d/abc#token=secret'), null)
  assert.equal(parseDeliveryLink('not a link'), null)
})

test('only recognizes an explicit sender role', () => {
  assert.equal(parseDeliveryLink('https://cartopia.test/d/abc#token=secret&otherrole=sender')?.role, 'recipient')
})
