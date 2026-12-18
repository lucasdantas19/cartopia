import assert from 'node:assert/strict'
import test from 'node:test'
import type { ActiveMapDelivery } from '../src/domain/account/types.ts'
import { prioritizeUpcomingDeliveries } from '../src/utils/accountJourneys.ts'

function delivery(publicId: string, arrivesAt: string): ActiveMapDelivery {
  return {
    public_id: publicId,
    recipient_name: 'Pessoa querida',
    courier: 'paper-swallow',
    origin: 'Recife',
    destination: 'Olinda',
    origin_location: null,
    destination_location: null,
    starts_at: '2026-11-28T10:00:00Z',
    arrives_at: arrivesAt,
    status: 'IN_TRANSIT',
    progress: 40,
  }
}

test('prioritizes the closest arrivals without changing the source list', () => {
  const source = [
    delivery('later', '2026-11-28T14:00:00Z'),
    delivery('soonest', '2026-11-28T11:00:00Z'),
    delivery('middle', '2026-11-28T12:00:00Z'),
    delivery('last', '2026-11-28T15:00:00Z'),
  ]

  assert.deepEqual(prioritizeUpcomingDeliveries(source).map((item) => item.public_id), [
    'soonest',
    'middle',
    'later',
  ])
  assert.deepEqual(source.map((item) => item.public_id), ['later', 'soonest', 'middle', 'last'])
})

test('returns fewer journeys when the limit is lower than the active list', () => {
  const source = [
    delivery('later', '2026-11-28T14:00:00Z'),
    delivery('soonest', '2026-11-28T11:00:00Z'),
  ]

  assert.deepEqual(prioritizeUpcomingDeliveries(source, 1).map((item) => item.public_id), ['soonest'])
})
