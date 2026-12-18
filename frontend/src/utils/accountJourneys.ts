import type { ActiveMapDelivery } from '../domain/account/types'

export function prioritizeUpcomingDeliveries(deliveries: ActiveMapDelivery[], limit = 3): ActiveMapDelivery[] {
  return [...deliveries]
    .sort((first, second) => Date.parse(first.arrives_at) - Date.parse(second.arrives_at))
    .slice(0, Math.max(0, limit))
}
