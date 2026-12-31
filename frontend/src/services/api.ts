import type { CourierRecord } from '../domain/delivery/couriers'
import type {
  CreateDeliveryInput,
  CreateDeliveryResponse,
  Delivery,
  DeliveryMessage,
  ApiErrorPayload,
  AdminDeliverySummary,
  AdminUserDetails,
  AdminUserSummary,
} from '../domain/delivery/types'
import type {
  AccountDelivery,
  AccountPages,
  ActiveMapDelivery,
  AuthUser,
  DeliveryPreference,
  DeliverySettings,
  IncomingDelivery,
  PaginationMeta,
  RecipientDeliveryOptions,
  SavedLocation,
  SavedRecipient,
  TrackedDelivery,
} from '../domain/account/types'
import { resolveApiBaseUrl } from '../config/runtimeConfig.ts'
import { shouldExpireAccountSession } from './accountSession.ts'

const apiBaseUrl = resolveApiBaseUrl(import.meta.env)
const authTokenStorageKey = 'cartopia.auth_token'
export const accountSessionExpiredEvent = 'cartopia:account-session-expired'

export function getAuthToken(): string | null {
  return typeof window === 'undefined' ? null : window.localStorage.getItem(authTokenStorageKey)
}

export function setAuthToken(token: string | null) {
  if (typeof window === 'undefined') return
  if (token) window.localStorage.setItem(authTokenStorageKey, token)
  else window.localStorage.removeItem(authTokenStorageKey)
}

export class ApiError extends Error {
  status: number
  code?: string
  fields?: Record<string, string[]>
  retryAfter?: number

  constructor(status: number, payload: ApiErrorPayload, retryAfter?: number) {
    super(payload.error?.message ?? payload.message ?? 'Não foi possível concluir a operação.')
    this.name = 'ApiError'
    this.status = status
    this.code = payload.error?.code
    this.fields = payload.errors
    this.retryAfter = retryAfter
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const accountToken = getAuthToken()
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(accountToken ? { Authorization: `Bearer ${accountToken}` } : {}),
      ...options.headers,
    },
  })

  const payload = (await response.json().catch(() => ({}))) as ApiErrorPayload & T

  if (!response.ok) {
    if (shouldExpireAccountSession(response.status, path, accountToken, getAuthToken())) {
      setAuthToken(null)
      window.dispatchEvent(new Event(accountSessionExpiredEvent))
    }
    const retryAfter = Number(response.headers.get('Retry-After'))
    throw new ApiError(response.status, payload, Number.isFinite(retryAfter) ? retryAfter : undefined)
  }

  return payload as T
}

export function register(input: { name: string; email: string; password: string }) {
  return request<{ data: AuthUser; token: string }>('/auth/register', { method: 'POST', body: JSON.stringify(input) })
}

export function login(input: { email: string; password: string }) {
  return request<{ data: AuthUser; token: string }>('/auth/login', { method: 'POST', body: JSON.stringify(input) })
}

export function logout() {
  return request<{ data: { logged_out: boolean } }>('/auth/logout', { method: 'POST' })
}

function withQuery(path: string, params: Record<string, string | number>) {
  const searchParams = new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)]),
  )
  return `${path}?${searchParams.toString()}`
}

function accountListPath(path: string, page: number, params: Record<string, string> = {}) {
  return withQuery(path, { page, per_page: 5, ...params })
}

export type AccountListFilters = {
  deliveriesSearch?: string
  deliveriesStatus?: 'all' | 'journey' | 'delivered'
  incomingSearch?: string
  locationsSearch?: string
  preferencesSearch?: string
  recipientsSearch?: string
  trackedSearch?: string
  trackedStatus?: 'all' | 'journey' | 'delivered'
}

export function fetchAccount(pages: AccountPages = {}, filters: AccountListFilters = {}) {
  const params = (search?: string, status?: string) => ({
    ...(search?.trim() ? { search: search.trim() } : {}),
    ...(status && status !== 'all' ? { status } : {}),
  })

  return Promise.all([
    request<{ data: AuthUser }>('/auth/me'),
    request<{ data: AccountDelivery[]; meta: PaginationMeta }>(accountListPath('/account/deliveries', pages.deliveries ?? 1, params(filters.deliveriesSearch, filters.deliveriesStatus))),
    request<{ data: SavedLocation[]; meta: PaginationMeta }>(accountListPath('/account/locations', pages.locations ?? 1, params(filters.locationsSearch))),
    request<{ data: SavedRecipient[]; meta: PaginationMeta }>(accountListPath('/account/recipients', pages.recipients ?? 1, params(filters.recipientsSearch))),
    request<{ data: TrackedDelivery[]; meta: PaginationMeta }>(accountListPath('/account/tracked-deliveries', pages.trackedDeliveries ?? 1, params(filters.trackedSearch, filters.trackedStatus))),
    request<{ data: IncomingDelivery[]; meta: PaginationMeta }>(`${accountListPath('/account/incoming-deliveries', pages.unopenedDeliveries ?? 1, params(filters.incomingSearch))}&opened=false`),
    request<{ data: IncomingDelivery[]; meta: PaginationMeta }>(`${accountListPath('/account/incoming-deliveries', pages.openedLetters ?? 1, params(filters.incomingSearch))}&opened=true`),
    request<{ data: DeliverySettings }>('/account/delivery-settings'),
    request<{ data: DeliveryPreference[]; meta: PaginationMeta }>(accountListPath('/account/delivery-preferences', pages.deliveryPreferences ?? 1, params(filters.preferencesSearch))),
  ]).then(([user, deliveries, locations, recipients, trackedDeliveries, unopenedDeliveries, openedLetters, deliverySettings, deliveryPreferences]) => ({ ...user.data, deliveries: deliveries.data, locations: locations.data, recipients: recipients.data, trackedDeliveries: trackedDeliveries.data, incomingDeliveries: [...unopenedDeliveries.data, ...openedLetters.data], deliverySettings: deliverySettings.data, deliveryPreferences: deliveryPreferences.data, pagination: { deliveries: deliveries.meta, locations: locations.meta, recipients: recipients.meta, trackedDeliveries: trackedDeliveries.meta, unopenedDeliveries: unopenedDeliveries.meta, openedLetters: openedLetters.meta, deliveryPreferences: deliveryPreferences.meta } }))
}

export function fetchRecipientDeliveries(
  recipient: { name: string; email: string | null },
  page = 1,
  filters: { search?: string; status?: 'all' | 'journey' | 'delivered' } = {},
) {
  const params: Record<string, string> = { recipient_name: recipient.name }
  if (recipient.email) params.recipient_email = recipient.email
  if (filters.search?.trim()) params.search = filters.search.trim()
  if (filters.status && filters.status !== 'all') params.status = filters.status

  return request<{ data: AccountDelivery[]; meta: PaginationMeta }>(
    accountListPath('/account/deliveries', page, params),
  )
}

export function fetchActiveMapDeliveries() {
  return request<{ data: ActiveMapDelivery[] }>('/account/active-map-deliveries')
}

async function fetchAllSavedRecipients(): Promise<SavedRecipient[]> {
  const firstPage = await request<{ data: SavedRecipient[]; meta: PaginationMeta }>('/account/recipients?page=1&per_page=20')
  const pages = Array.from({ length: Math.max(0, firstPage.meta.last_page - 1) }, (_, index) => index + 2)
  const remainingPages = await Promise.all(
    pages.map((page) => request<{ data: SavedRecipient[] }>('/account/recipients?page=' + page + '&per_page=20')),
  )

  return [firstPage.data, ...remainingPages.map((response) => response.data)].flat()
}

export function fetchSavedItems() {
  return Promise.all([
    request<{ data: SavedLocation[] }>('/account/locations?per_page=20'),
    fetchAllSavedRecipients(),
  ]).then(([locations, recipients]) => ({ locations: locations.data, recipients }))
}

export async function fetchAllSavedLocations(): Promise<SavedLocation[]> {
  const firstPage = await request<{ data: SavedLocation[]; meta: PaginationMeta }>('/account/locations?page=1&per_page=20')
  const pages = Array.from({ length: Math.max(0, firstPage.meta.last_page - 1) }, (_, index) => index + 2)
  const remainingPages = await Promise.all(
    pages.map((page) => request<{ data: SavedLocation[] }>(`/account/locations?page=${page}&per_page=20`)),
  )

  return [firstPage.data, ...remainingPages.map((response) => response.data)].flat()
}

export function fetchRecipientDeliveryOptions(recipientEmail: string) {
  return request<{ data: RecipientDeliveryOptions }>('/account/recipient-delivery-options?recipient_email=' + encodeURIComponent(recipientEmail))
}

export function updateDeliverySettings(allowContactDelivery: boolean) {
  return request<{ data: DeliverySettings }>('/account/delivery-settings', {
    method: 'PUT',
    body: JSON.stringify({ allow_contact_delivery: allowContactDelivery }),
  })
}

export function saveDeliveryPreference(input: { sender_email: string; location_id: number }) {
  return request<{ data: DeliveryPreference }>('/account/delivery-preferences', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function deleteDeliveryPreference(id: number) {
  return request('/account/delivery-preferences/' + id, { method: 'DELETE' })
}

export function saveLocation(input: Omit<SavedLocation, 'id' | 'is_default'> & { is_default?: boolean }) {
  return request<{ data: SavedLocation }>('/account/locations', { method: 'POST', body: JSON.stringify(input) })
}

export function updateLocation(id: number, input: Omit<SavedLocation, 'id' | 'is_default'>) {
  return request<{ data: SavedLocation }>(`/account/locations/${id}`, { method: 'PUT', body: JSON.stringify(input) })
}

export function setDefaultLocation(id: number) {
  return request<{ data: SavedLocation }>(`/account/locations/${id}/default`, { method: 'PUT' })
}

export function clearDefaultLocation(id: number) {
  return request<{ data: SavedLocation }>(`/account/locations/${id}/default`, { method: 'DELETE' })
}

export function deleteLocation(id: number) {
  return request(`/account/locations/${id}`, { method: 'DELETE' })
}

export function saveRecipient(input: { name: string; email?: string; nickname?: string }) {
  return request<{ data: SavedRecipient }>('/account/recipients', { method: 'POST', body: JSON.stringify(input) })
}

export function updateRecipient(id: number, input: { name: string; email?: string; nickname?: string }) {
  return request<{ data: SavedRecipient }>(`/account/recipients/${id}`, { method: 'PUT', body: JSON.stringify(input) })
}

export function fetchIncomingDeliveryToken(publicId: string) {
  return request<{ data: { public_id: string; role: 'recipient'; access_token: string } }>(`/account/incoming-deliveries/${encodeURIComponent(publicId)}/token`)
}

export function deleteRecipient(id: number) {
  return request(`/account/recipients/${id}`, { method: 'DELETE' })
}

export function fetchSentDeliveryToken(publicId: string) {
  return request<{ data: { public_id: string; role: 'sender'; access_token: string } }>('/account/deliveries/' + encodeURIComponent(publicId) + '/token')
}

export function saveTrackedDelivery(input: { public_id: string; access_token: string; role: 'sender' | 'recipient'; label?: string }) {
  return request<{ data: { id: number; public_id: string; role: 'sender' | 'recipient' } }>('/account/tracked-deliveries', { method: 'POST', body: JSON.stringify(input) })
}

export function fetchTrackedDeliveryToken(id: number) {
  return request<{ data: { public_id: string; role: 'sender' | 'recipient'; access_token: string } }>(`/account/tracked-deliveries/${id}/token`)
}

export function deleteTrackedDelivery(id: number) {
  return request(`/account/tracked-deliveries/${id}`, { method: 'DELETE' })
}

export function createDelivery(input: CreateDeliveryInput) {
  return request<CreateDeliveryResponse>('/deliveries', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function fetchDelivery(publicId: string, token: string) {
  return request<{ data: Delivery }>(`/deliveries/${encodeURIComponent(publicId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function openDeliveryMessage(publicId: string, token: string) {
  return request<{ data: DeliveryMessage }>(`/deliveries/${encodeURIComponent(publicId)}/message`, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function fetchDeliveryChallenge(publicId: string, token: string) {
  return request<{ data: { type: 'none' | 'password' | 'hangman'; solved: boolean; attempts_remaining: number; hint?: string | null; pattern?: string; guessed_letters?: string[]; wrong_letters?: string[] } }>(`/deliveries/${encodeURIComponent(publicId)}/challenge`, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function submitDeliveryChallenge(publicId: string, token: string, answer: string) {
  return request<{ data: { solved: boolean; attempts_remaining: number; pattern?: string; guessed_letters?: string[]; wrong_letters?: string[] } }>(`/deliveries/${encodeURIComponent(publicId)}/challenge`, {
    method: 'POST',
    body: JSON.stringify({ answer }),
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function resetDeliveryChallenge(publicId: string, token: string) {
  return request<{ data: { reset: boolean; attempts_remaining: number } }>(`/deliveries/${encodeURIComponent(publicId)}/challenge/reset`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
}

function adminHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` }
}

export function fetchAdminDeliveries(
  token: string,
  query = '',
  status = '',
  page = 1,
  owner = '',
  dateFrom = '',
  dateTo = '',
) {
  const params = new URLSearchParams()
  if (query.trim()) params.set('q', query.trim())
  if (status) params.set('status', status)
  if (owner) params.set('owner', owner)
  if (dateFrom) params.set('date_from', dateFrom)
  if (dateTo) params.set('date_to', dateTo)
  params.set('page', String(page))
  return request<{ data: AdminDeliverySummary[]; meta: { total: number; per_page: number; current_page: number; last_page: number } }>(`/admin/deliveries?${params}`, { headers: adminHeaders(token) })
}

export function regenerateAdminLinks(publicId: string, token: string) {
  return request<{ data: { recipient_path: string; sender_path: string } }>(`/admin/deliveries/${encodeURIComponent(publicId)}/regenerate-links`, { method: 'POST', headers: adminHeaders(token) })
}

export function deleteAdminDelivery(publicId: string, token: string) {
  return request<{ data: { deleted: boolean } }>(`/admin/deliveries/${encodeURIComponent(publicId)}`, { method: 'DELETE', headers: adminHeaders(token) })
}

export function fetchAdminUsers(token: string, query = '', page = 1) {
  const params = new URLSearchParams()
  if (query.trim()) params.set('q', query.trim())
  params.set('page', String(page))

  return request<{
    data: AdminUserSummary[]
    meta: { total: number; per_page: number; current_page: number; last_page: number }
  }>(`/admin/users?${params}`, { headers: adminHeaders(token) })
}

export function fetchAdminUser(userId: number, token: string) {
  return request<{ data: AdminUserDetails }>(`/admin/users/${userId}`, {
    headers: adminHeaders(token),
  })
}

export function fetchCouriers() {
  return request<{ data: CourierRecord[] }>('/couriers')
}

export function changeCourier(
  token: string,
  item: CourierRecord,
  method: 'POST' | 'PUT' | 'DELETE',
  image?: File | null,
  animation?: File | null,
  removeAnimation = false,
) {
  const path = method === 'POST' ? '' : '/' + encodeURIComponent(item.code)
  let body: BodyInit | undefined
  let requestMethod = method
  if (method !== 'DELETE') {
    if (image || animation) {
      const form = new FormData()
      form.append('code', item.code)
      form.append('label', item.label)
      form.append('description', item.description)
      form.append('motto', item.motto)
      if (image) form.append('image', image)
      if (animation) form.append('animation', animation)
      if (removeAnimation) form.append('remove_animation', '1')
      if (method === 'PUT') {
        form.append('_method', 'PUT')
        requestMethod = 'POST'
      }
      body = form
    } else {
      body = JSON.stringify({ ...item, remove_animation: removeAnimation })
    }
  }
  return request<{ data: CourierRecord[] }>('/admin/couriers' + path, {
    method: requestMethod,
    headers: adminHeaders(token),
    body,
  })
}

export function fetchSentCount(token: string, user: string, from: string, to: string) {
  const filters = new URLSearchParams({ user_id: user, from, to })
  return request<{ data: { total: number; arrived: number; opened: number } }>(`/admin/sent-count?${filters}`, {
    headers: adminHeaders(token),
  })
}

export function fetchAdminMap(token: string) {
  return request<{ data: ActiveMapDelivery[]; meta: { limit: number } }>('/admin/active-map-deliveries', {
    headers: adminHeaders(token),
  })
}

export function verifyEmail(code?: string) {
  return request(code ? '/auth/email/confirm' : '/auth/email/send', {
    method: 'POST',
    body: code ? JSON.stringify({ code }) : undefined,
  })
}
