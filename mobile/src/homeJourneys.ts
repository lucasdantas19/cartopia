import type { ActiveMapDelivery } from './domain'

export function prioritizeHomeJourneys(deliveries: ActiveMapDelivery[], limit = 3): ActiveMapDelivery[] {
  return deliveries
    .filter((delivery) => delivery.status === 'IN_TRANSIT')
    .slice()
    .sort((first, second) => Date.parse(first.arrives_at ?? '') - Date.parse(second.arrives_at ?? ''))
    .slice(0, Math.max(0, limit))
}
