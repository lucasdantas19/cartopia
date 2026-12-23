import type { CreateDeliveryInput } from './types'

export const quickDurations = [1, 15, 60, 1440] as const

export function quickLetter(form: CreateDeliveryInput, minutes: number, courier: string): CreateDeliveryInput {
  return {
    recipient_name: form.recipient_name.trim(),
    sender_name: form.sender_name?.trim() || undefined,
    message: form.message,
    photos: form.photos,
    courier,
    origin: 'Ilha dos sonhos',
    destination: 'Jardim das lembranças',
    origin_location: null,
    destination_location: null,
    destination_source: 'specific',
    delivery_mode: 'playful',
    route_visibility: 'full',
    unlock_type: 'none',
    duration_minutes: minutes,
  }
}
