import { colors } from '../src/theme'
import { useCallback, useState } from 'react'
import { Link, useFocusEffect, usePathname, useRouter } from 'expo-router'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ApiError, fetchActiveMapDeliveries } from '../src/api'
import { SimultaneousDeliveryMap, deliveryColors } from '../src/components/SimultaneousDeliveryMap'
import { useSession } from '../src/context/SessionContext'
import type { ActiveMapDelivery } from '../src/domain'
import { deliveryMapRoute } from '../src/trackingMap'
import { Card, StatusBadge } from '../src/components/ui'
import { CartopiaHeader } from '../src/components/CartopiaHeader'
import { IllustratedEmptyState } from '../src/components/IllustratedEmptyState'

export default function SimultaneousScreen() {
  const router = useRouter()
  const pathname = usePathname()
  const { session, loading: sessionLoading } = useSession()
  const [deliveries, setDeliveries] = useState<ActiveMapDelivery[]>([])
  const [fetchedAt, setFetchedAt] = useState(Date.now())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!session) return
    setError('')
    try {
      const response = await fetchActiveMapDeliveries(session.token)
      setDeliveries(response.data)
      setFetchedAt(Date.now())
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Não foi possível carregar as entregas.')
    } finally {
      setLoading(false)
    }
  }, [session?.token])

  useFocusEffect(useCallback(() => {
    if (!session) {
      setDeliveries([])
      return
    }
    setLoading(true)
    void load()
    const interval = setInterval(() => void load(), 30000)
    return () => clearInterval(interval)
  }, [session?.token, load]))

  const mapped = deliveries.filter((delivery) => deliveryMapRoute(delivery) !== null)

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        {pathname === '/map' ? <CartopiaHeader /> : (
          <Link href="/(tabs)/journeys" style={styles.back}>← Voltar às viagens</Link>
        )}
        <Text style={styles.eyebrow}>CORRESPONDÊNCIAS EM MOVIMENTO</Text>
        <Text style={styles.title}>Viagens no mapa</Text>
        <Text style={styles.description}>
          Até cinco entregas recentes em andamento. As posições são estimadas pelo tempo de viagem.
        </Text>
        {sessionLoading || (session && loading) ? <ActivityIndicator color="#7c3aed" /> : null}
        {!sessionLoading && !session ? (
          <IllustratedEmptyState
            kind="map"
            title="Entre para acompanhar no mapa"
            description="Acesse sua conta para ver suas entregas em uma mesma viagem."
            actionLabel="Entrar ou criar conta"
            onAction={() => router.push('/auth')}
          />
        ) : null}
        {session && error ? (
          <View style={styles.notice}>
            <Text accessibilityRole="alert">{error}</Text>
            <Pressable onPress={() => void load()} accessibilityRole="button">
              <Text style={styles.back}>Tentar novamente</Text>
            </Pressable>
          </View>
        ) : null}
        {session && !loading && !error && deliveries.length === 0 ? (
          <IllustratedEmptyState
            kind="map"
            title="Nenhuma viagem em andamento"
            description="Quando uma carta estiver a caminho, ela aparecerá aqui."
            actionLabel="Criar uma carta"
            onAction={() => router.push('/create')}
          />
        ) : null}
        {session && !loading && !error && mapped.length === 0 && deliveries.length > 0 ? (
          <IllustratedEmptyState
            kind="map"
            title="Viagens sem localização no mapa"
            description="As entregas abaixo não têm coordenadas disponíveis. Você ainda pode acompanhar seus detalhes."
          />
        ) : null}
        {session && Platform.OS === 'web' && mapped.length > 0 ? (
          <Text style={styles.notice}>O mapa simultâneo está disponível no aplicativo para celular.</Text>
        ) : null}
        {session && mapped.length > 0 && Platform.OS !== 'web' ? (
          <SimultaneousDeliveryMap
            deliveries={deliveries}
            fetchedAt={fetchedAt}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        ) : null}
        {session && !loading && deliveries.map((delivery, index) => (
          <Card
            key={delivery.public_id}
            style={[styles.row, selectedId === delivery.public_id && styles.selectedRow]}
          >
            <View style={[styles.dot, { backgroundColor: deliveryColors[index] }]} />
            <View style={styles.rowText}>
              <Text style={styles.name}>Para {delivery.recipient_name}</Text>
              <Text style={styles.route}>{delivery.origin} → {delivery.destination}</Text>
              <StatusBadge
                label={deliveryMapRoute(delivery) ? 'Jornada no mapa' : 'Sem localização'}
                tone={deliveryMapRoute(delivery) ? 'info' : 'warning'}
              />
              {!deliveryMapRoute(delivery) ? (
                <Text style={styles.unmapped}>Sem coordenadas para o mapa</Text>
              ) : null}
              <View style={styles.rowActions}>
                {deliveryMapRoute(delivery) && Platform.OS !== 'web' ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: selectedId === delivery.public_id }}
                    onPress={() => setSelectedId(delivery.public_id)}
                    style={styles.secondaryButton}
                  >
                    <Text style={styles.secondaryButtonText}>Ver no mapa</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/track', params: { publicId: delivery.public_id, fromAccount: 'sender' } })}
                  style={styles.trackButton}
                >
                  <Text style={styles.trackButtonText}>Acompanhar</Text>
                </Pressable>
              </View>
            </View>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: 20,
    paddingBottom: 32,
    gap: 14,
  },
  back: {
    color: colors.primary,
    fontWeight: '800',
    fontSize: 14,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  title: {
    color: colors.ink,
    fontWeight: '800',
    fontSize: 28,
  },
  description: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  notice: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    color: colors.muted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
  },
  selectedRow: {
    borderColor: colors.primary,
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  rowText: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
  },
  route: {
    color: colors.muted,
    lineHeight: 19,
    marginVertical: 7,
  },
  unmapped: {
    color: colors.yellow,
    marginTop: 5,
    fontSize: 12,
  },
  rowActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: colors.sand,
    borderRadius: 10,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 12,
  },
  secondaryButtonText: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: '700',
  },
  trackButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 10,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 14,
  },
  trackButtonText: {
    color: colors.surface,
    fontSize: 12,
    fontWeight: '700',
  },
})
