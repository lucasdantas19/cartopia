import { colors } from '../../src/theme'
import { MobileTabBar } from '../../src/components/MobileTabBar'
import { Tabs, usePathname } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import {
  fetchAccountDeliveries,
  fetchIncomingDeliveries,
  fetchNotificationCounts,
} from '../../src/api'
import { useSession } from '../../src/context/SessionContext'
import { ActivityIndicator, View } from 'react-native'

export default function TabLayout() {
  const { session, loading } = useSession()
  const pathname = usePathname()
  const [unreadCount, setUnreadCount] = useState(0)
  const [deliveryCount, setDeliveryCount] = useState(0)

  const refreshCounts = useCallback(async () => {
    if (!session) {
      setUnreadCount(0)
      setDeliveryCount(0)
      return
    }
    try {
      const counts = await fetchNotificationCounts(session.token)
      setUnreadCount(counts.data.incoming)
      setDeliveryCount(counts.data.sent)
    } catch {
      try {
        const [incomingPage, sentPage] = await Promise.all([
          fetchIncomingDeliveries(session.token, 1, 20, false),
          fetchAccountDeliveries(session.token, 1, 20),
        ])
        const pages = await Promise.all([
          ...Array.from({ length: incomingPage.meta.last_page - 1 }, (_, index) =>
            fetchIncomingDeliveries(session.token, index + 2, 20, false)),
          ...Array.from({ length: sentPage.meta.last_page - 1 }, (_, index) =>
            fetchAccountDeliveries(session.token, index + 2, 20)),
        ])
        const incoming = [incomingPage, ...pages.slice(0, incomingPage.meta.last_page - 1)]
          .flatMap((page) => page.data)
        const sent = [sentPage, ...pages.slice(incomingPage.meta.last_page - 1)]
          .flatMap((page) => page.data)
        setUnreadCount(incoming.filter((delivery) => delivery.status === 'DELIVERED').length)
        setDeliveryCount(sent.filter((delivery) => (
          delivery.status === 'DELIVERED' && !delivery.delivery_confirmation_viewed_at
        )).length)
      } catch {
        // Keep the last known counts during network errors.
      }
    }
  }, [session?.token])

  useEffect(() => { void refreshCounts() }, [pathname, refreshCounts])
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshCounts()
    })
    return () => subscription.remove()
  }, [refreshCounts])

  if (loading) return <View style={{ backgroundColor: colors.background, flex: 1, justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>

  return (
    <Tabs
      tabBar={(props) => <MobileTabBar {...props} unreadCount={unreadCount} deliveryCount={deliveryCount} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Início' }} />
      <Tabs.Screen name="received" options={{ title: 'Recebidas' }} />
      <Tabs.Screen name="create" options={{ title: 'Nova' }} />
      <Tabs.Screen name="sent" options={{ title: 'Envios' }} />
      <Tabs.Screen name="map" options={{ title: 'Mapa' }} />
      <Tabs.Screen name="journeys" options={{ href: null }} />
    </Tabs>
  )
}
