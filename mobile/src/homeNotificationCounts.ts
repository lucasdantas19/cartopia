import type { AccountDelivery } from './domain'

export function localNotificationCounts(incoming: AccountDelivery[], sent: AccountDelivery[]) {
  return {
    incoming: incoming.filter((delivery) => (
      delivery.status === 'DELIVERED' && !delivery.opened_at
    )).length,
    sent: sent.filter((delivery) => (
      delivery.status === 'DELIVERED' && !delivery.delivery_confirmation_viewed_at
    )).length,
  }
}
