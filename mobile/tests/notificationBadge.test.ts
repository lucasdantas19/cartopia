import assert from 'node:assert/strict'
import test from 'node:test'
import { notificationBadgeText } from '../src/notificationBadge.ts'

test('formats nonnegative notification counts and caps large badges', () => {
  assert.equal(notificationBadgeText(0), '0')
  assert.equal(notificationBadgeText(7), '7')
  assert.equal(notificationBadgeText(100), '99+')
  assert.equal(notificationBadgeText(-2), '0')
})
