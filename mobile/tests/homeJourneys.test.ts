import assert from 'node:assert/strict'
import test from 'node:test'
import type { ActiveMapDelivery } from '../src/domain.ts'
import { prioritizeHomeJourneys } from '../src/homeJourneys.ts'

function delivery(publicId: string, arrivesAt: string, status: ActiveMapDelivery['status'] = 'IN_TRANSIT'): ActiveMapDelivery {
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
    status,
    progress: 40,
  }
}

test('shows up to three in-transit deliveries by nearest arrival', () => {
  const source = [
    delivery('late', '2026-11-28T14:00:00Z'),
    delivery('delivered', '2026-11-28T10:00:00Z', 'DELIVERED'),
    delivery('soon', '2026-11-28T11:00:00Z'),
    delivery('middle', '2026-11-28T12:00:00Z'),
    delivery('last', '2026-11-28T15:00:00Z'),
  ]

  assert.deepEqual(prioritizeHomeJourneys(source).map((item) => item.public_id), [
    'soon',
    'middle',
    'late',
  ])
  assert.equal(source[0].public_id, 'late')
})
