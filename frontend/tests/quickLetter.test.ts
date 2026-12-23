import assert from 'node:assert/strict'
import test from 'node:test'
import { quickLetter, quickDurations } from '../src/domain/delivery/quickLetter.ts'

test('quick letters exclude private fields and locations from the customized draft', () => {
  const input = quickLetter({
    recipient_name: ' Lia ', message: 'Olá', sender_name: ' Sol ', courier: 'old',
    recipient_email: 'test@example.com', unlock_password: 'private', unlock_type: 'password',
    origin: 'Casa', destination: 'Rua', delivery_mode: 'real', route_visibility: 'full',
    origin_location: { latitude: 10, longitude: 12, label: 'Casa' },
    destination_location: null, destination_source: 'specific',
  }, quickDurations[0], 'postal-cat')
  assert.equal(input.courier, 'postal-cat')
  assert.equal(input.duration_minutes, 1)
  assert.equal(input.recipient_name, 'Lia')
  assert.equal(input.sender_name, 'Sol')
  assert.equal(input.origin_location, null)
  assert.equal(input.delivery_mode, 'playful')
  assert.equal(input.unlock_password, undefined)
  assert.equal(input.recipient_email, undefined)
})
