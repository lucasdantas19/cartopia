import * as Location from 'expo-location'
import type { DeliveryLocation } from './domain'
import { currentLocationErrorMessage } from './locationFeedback'

export type CurrentLocationError = 'permission' | 'unavailable' | 'failed'

export async function getCurrentLocation(): Promise<DeliveryLocation> {
  let permission: Location.LocationPermissionResponse
  try {
    permission = await Location.requestForegroundPermissionsAsync()
  } catch {
    throw new Error('failed')
  }
  if (!permission.granted) throw new Error('permission')

  try {
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
    const { latitude, longitude } = position.coords
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw new Error('failed')
    return { label: 'Minha localização', latitude, longitude }
  } catch (error) {
    if (error instanceof Error && ['failed', 'unavailable'].includes(error.message)) throw error
    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : null
    throw new Error(code === 2 ? 'unavailable' : 'failed')
  }
}
