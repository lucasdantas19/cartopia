import assert from 'node:assert/strict'
import test from 'node:test'
import { whatsappShareUrl } from '../src/domain/delivery/shareLinks.ts'

test('WhatsApp share link includes the private recipient link in a readable message', () => {
  const recipientUrl = 'https://cartopia.example/d/abc#token=private-token'
  const result = new URL(whatsappShareUrl(recipientUrl))

  assert.equal(result.origin, 'https://wa.me')
  assert.match(result.searchParams.get('text') ?? '', /surpresa está a caminho/)
  assert.ok(result.searchParams.get('text')?.includes(recipientUrl))
})
