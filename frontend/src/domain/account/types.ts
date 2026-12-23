export interface AuthUser {
  email_verified_at?: string | null
  id: number
  name: string
  email: string
}

export interface DeliverySettings {
  allow_contact_delivery: boolean
}

export interface DeliveryPreference {
  id: number
  sender: { id: number; name: string; email: string }
  location: { id: number; name: string; label: string }
}

export interface RecipientDeliveryOptions {
  available: boolean
  recipient_name: string | null
  recipient_default_available: boolean
  contact_preference_available: boolean
}

export interface SavedLocation {
  id: number
  name: string
  label: string
  latitude: number
  longitude: number
  is_default: boolean
}

export interface SavedRecipient {
  id: number
  name: string
  email: string | null
  nickname: string | null
}

export interface AccountDelivery {
  public_id: string
  recipient_name: string
  recipient_email: string | null
  origin: string
  destination: string
  status: string
  progress: number
  starts_at: string
  arrives_at: string
}

export interface IncomingDelivery {
  public_id: string
  sender_name: string | null
  recipient_name: string
  origin: string
  destination: string
  status: string
  progress: number
  arrives_at: string
  opened_at: string | null
}

export interface TrackedDelivery {
  id: number
  public_id: string
  label: string | null
  role: 'sender' | 'recipient'
  recipient_name: string
  origin: string
  destination: string
  status: string
  progress: number
  arrives_at: string
}

export interface PaginationMeta {
  total: number
  per_page: number
  current_page: number
  last_page: number
}

export type AccountListKey =
  | 'deliveries'
  | 'locations'
  | 'recipients'
  | 'trackedDeliveries'
  | 'unopenedDeliveries'
  | 'openedLetters'
  | 'deliveryPreferences'

export type AccountPages = Partial<Record<AccountListKey, number>>

export interface ActiveMapDelivery {
  public_id: string
  recipient_name: string
  courier: string
  origin: string
  destination: string
  origin_location: { label: string; latitude: number; longitude: number } | null
  destination_location: { label: string; latitude: number; longitude: number } | null
  starts_at: string
  arrives_at: string
  status: 'IN_TRANSIT'
  progress: number
}
