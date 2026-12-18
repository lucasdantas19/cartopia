import assert from 'node:assert/strict'
import test from 'node:test'
import { mailboxOpenedFilter, makeMailboxDateFilter, pluralizedUnreadSubtitle } from '../src/mailboxFilters.ts'

test('date presets produce inclusive local-day ranges and clamp their end at now', () => {
  const now = new Date(2026, 10, 28, 12, 30, 0)
  const today = makeMailboxDateFilter('today', now)
  const lastSevenDays = makeMailboxDateFilter('last7', now)

  assert.ok(today)
  assert.ok(lastSevenDays)
  assert.equal(new Date(today.from!).getHours(), 0)
  assert.equal(new Date(today.from!).getDate(), 28)
  assert.equal(new Date(today.to!).getTime(), now.getTime())
  assert.equal(new Date(lastSevenDays.from!).getDate(), 22)
  assert.equal(new Date(lastSevenDays.to!).getTime(), now.getTime())
})

test('custom dates reject invalid, reversed and future ranges', () => {
  const now = new Date(2026, 10, 28, 12, 30, 0)

  assert.equal(makeMailboxDateFilter('custom', now, '31/02/2026', '01/03/2026'), null)
  assert.equal(makeMailboxDateFilter('custom', now, '20/11/2026', '19/11/2026'), null)
  assert.equal(makeMailboxDateFilter('custom', now, '28/11/2026', '29/11/2026'), null)
  assert.ok(makeMailboxDateFilter('custom', now, '20/11/2026', '28/11/2026'))
})

test('empty date and unread subtitle states are described correctly', () => {
  assert.equal(makeMailboxDateFilter('any')?.from, null)
  assert.equal(pluralizedUnreadSubtitle(0), 'Suas cartas recebidas.')
  assert.equal(pluralizedUnreadSubtitle(1), 'Você tem 1 carta para abrir.')
  assert.equal(pluralizedUnreadSubtitle(3), 'Você tem 3 cartas para abrir.')
})

test('opening filters map to API semantics without treating all as opened', () => {
  assert.equal(mailboxOpenedFilter('all'), undefined)
  assert.equal(mailboxOpenedFilter('unopened'), false)
  assert.equal(mailboxOpenedFilter('opened'), true)
})
