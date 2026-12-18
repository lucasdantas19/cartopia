import assert from 'node:assert/strict'
import test from 'node:test'
import type { AccountDelivery } from '../src/domain.ts'
import { localNotificationCounts } from '../src/homeNotificationCounts.ts'

function delivery(overrides: Partial<AccountDelivery> = {}): AccountDelivery {
  return {
    public_id: 'delivery-id',
    recipient_name: 'Pessoa querida',
    origin: 'Recife',
    destination: 'Olinda',
    status: 'DELIVERED',
    progress: 100,
    arrives_at: '2026-12-01T10:00:00Z',
    opened_at: null,
    delivery_confirmation_viewed_at: null,
    ...overrides,
  }
}

test('counts arrived unopened letters and unviewed delivery confirmations only', () => {
  const counts = localNotificationCounts(
    [
      delivery(),
      delivery({ public_id: 'opened', opened_at: '2026-12-02T10:00:00Z' }),
      delivery({ public_id: 'in-transit', status: 'IN_TRANSIT' }),
    ],
    [
      delivery(),
      delivery({ public_id: 'viewed', delivery_confirmation_viewed_at: '2026-12-02T10:00:00Z' }),
      delivery({ public_id: 'scheduled', status: 'SCHEDULED' }),
    ],
  )

  assert.deepEqual(counts, { incoming: 1, sent: 1 })
})
