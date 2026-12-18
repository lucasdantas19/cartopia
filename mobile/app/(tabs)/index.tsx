import { useCallback, useRef, useState } from 'react'
import { Link, useFocusEffect, useRouter } from 'expo-router'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  ApiError,
  fetchActiveMapDeliveries,
  fetchAccountDeliveries,
  fetchIncomingDeliveries,
  fetchNotificationCounts,
} from '../../src/api'
import { useSession } from '../../src/context/SessionContext'
import type { ActiveMapDelivery, AccountDelivery } from '../../src/domain'
import { localNotificationCounts } from '../../src/homeNotificationCounts'
import { prioritizeHomeJourneys } from '../../src/homeJourneys'
import { notificationBadgeText } from '../../src/notificationBadge'
import { arrivalLabel, deliveryProgressPercent } from '../../src/trackingDisplay'
import {
  listRecentDeliveries,
  type RecentDelivery,
} from '../../src/recentDeliveries'
import { colors, fontFamilies, radii, spacing } from '../../src/theme'
import { CartopiaHeader } from '../../src/components/CartopiaHeader'
import { TabIcon } from '../../src/components/TabIcon'
import { LetterIllustration } from '../../src/components/LetterIllustration'
import { Button, Card, CountBadge } from '../../src/components/ui'

type ShortcutKind = 'mailbox' | 'delivery' | 'tracking'

type ShortcutCardProps = {
  kind: ShortcutKind
  title: string
  description: string
  count?: number
  onPress: () => void
}

function ShortcutCard({ kind, title, description, count = 0, onPress }: ShortcutCardProps) {
  const icon = kind === 'mailbox' ? 'letter' : kind === 'tracking' ? 'map' : 'delivery'
  const iconColor = kind === 'delivery' ? colors.cyan : colors.primary
  const iconBackground = kind === 'delivery' ? colors.cyanTint : colors.sand

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `${title}, ${count} não visualizadas` : title}
      onPress={onPress}
      style={({ pressed }) => [styles.shortcutPressable, pressed && styles.pressed]}
    >
      <Card style={styles.shortcutCard}>
        <View style={[styles.shortcutIcon, { backgroundColor: iconBackground }]}>
          <TabIcon name={icon} color={iconColor} />
        </View>
        <View style={styles.shortcutCopy}>
          <Text numberOfLines={1} style={styles.shortcutTitle}>{title}</Text>
          <Text numberOfLines={2} style={styles.shortcutDescription}>{description}</Text>
        </View>
        {count > 0 ? (
          <CountBadge count={count} accessibilityLabel={`${count} ${title.toLowerCase()} não visualizadas`} />
        ) : (
          <Text accessibilityElementsHidden style={styles.shortcutChevron}>›</Text>
        )}
      </Card>
    </Pressable>
  )
}

type JourneyPreviewProps = {
  delivery: ActiveMapDelivery
  onOpen: () => void
}

function JourneyPreview({ delivery, onOpen }: JourneyPreviewProps) {
  const progress = deliveryProgressPercent(delivery.progress)
  const arrival = arrivalLabel(delivery.arrives_at)

  return (
    <Pressable
      accessibilityLabel={`Acompanhar carta para ${delivery.recipient_name}, chegada prevista ${arrival ?? 'indisponível'}`}
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [styles.journeyPressable, pressed && styles.pressed]}
    >
      <Card style={styles.journeyCard}>
        <View style={styles.journeyTopline}>
          <View style={styles.journeyIcon}>
            <TabIcon name="delivery" color={colors.primary} />
          </View>
          <View style={styles.journeyCopy}>
            <Text numberOfLines={1} style={styles.journeyTitle}>Para {delivery.recipient_name}</Text>
            <Text numberOfLines={1} style={styles.journeyArrival}>
              {arrival ? `Chegada prevista: ${arrival}` : 'Em jornada'}
            </Text>
          </View>
          <Text style={styles.journeyPercent}>{progress}%</Text>
        </View>
        <View
          accessibilityLabel={`Progresso da jornada: ${progress}%`}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: progress }}
          style={styles.progressTrack}
        >
          <View style={[styles.progressValue, { width: `${progress}%` }]} />
        </View>
      </Card>
    </Pressable>
  )
}

export default function HomeScreen() {
  const router = useRouter()
  const { session, loading, sessionExpired } = useSession()
  const [recent, setRecent] = useState<RecentDelivery[]>([])
  const [recentLoading, setRecentLoading] = useState(Platform.OS !== 'web')
  const [recentError, setRecentError] = useState('')
  const [sent, setSent] = useState<AccountDelivery[]>([])
  const [incoming, setIncoming] = useState<AccountDelivery[]>([])
  const [journeys, setJourneys] = useState<ActiveMapDelivery[]>([])
  const [incomingCount, setIncomingCount] = useState(0)
  const [sentCount, setSentCount] = useState(0)
  const [accountLoading, setAccountLoading] = useState(true)
  const [accountRefreshing, setAccountRefreshing] = useState(false)
  const [accountError, setAccountError] = useState('')
  const loadedToken = useRef<string | null>(null)
  const accountRequestId = useRef(0)

  const loadAccount = useCallback(async (showRefresh = false) => {
    if (!session) {
      setIncomingCount(0)
      setSentCount(0)
      setAccountLoading(false)
      return
    }

    const currentRequest = ++accountRequestId.current
    if (loadedToken.current !== session.token) setAccountLoading(true)
    if (showRefresh) setAccountRefreshing(true)
    setAccountError('')

    try {
      const [sentResponse, incomingResponse, journeysResponse] = await Promise.all([
        fetchAccountDeliveries(session.token, 1, 20),
        fetchIncomingDeliveries(session.token, 1, 20),
        fetchActiveMapDeliveries(session.token),
      ])
      if (accountRequestId.current !== currentRequest) return

      setSent(sentResponse.data)
      setIncoming(incomingResponse.data)
      setJourneys(journeysResponse.data)

      try {
        const counts = await fetchNotificationCounts(session.token)
        if (accountRequestId.current !== currentRequest) return
        setIncomingCount(counts.data.incoming)
        setSentCount(counts.data.sent)
      } catch {
        if (accountRequestId.current !== currentRequest) return
        const fallbackCounts = localNotificationCounts(incomingResponse.data, sentResponse.data)
        setIncomingCount(fallbackCounts.incoming)
        setSentCount(fallbackCounts.sent)
      }

      loadedToken.current = session.token
    } catch (caught) {
      if (accountRequestId.current === currentRequest) {
        setAccountError(caught instanceof ApiError ? caught.message : 'Não foi possível carregar suas entregas.')
      }
    } finally {
      if (accountRequestId.current === currentRequest) {
        setAccountLoading(false)
        setAccountRefreshing(false)
      }
    }
  }, [session?.token])

  const loadRecent = useCallback(async () => {
    if (Platform.OS === 'web') return

    setRecentLoading(true)
    setRecentError('')
    try {
      setRecent(await listRecentDeliveries())
    } catch {
      setRecentError('Não foi possível carregar as entregas salvas neste celular.')
    } finally {
      setRecentLoading(false)
    }
  }, [])

  useFocusEffect(useCallback(() => {
    void loadRecent()
  }, [loadRecent]))

  useFocusEffect(useCallback(() => {
    void loadAccount()
    return () => {
      accountRequestId.current += 1
    }
  }, [loadAccount]))

  function openRecent(delivery: RecentDelivery) {
    router.push({
      pathname: '/track',
      params: { publicId: delivery.publicId, token: delivery.accessToken },
    })
  }

  if (loading) return <ActivityIndicator style={styles.centered} color={colors.primary} />

  const showAccountContent = loadedToken.current === session?.token
  const localOnlyRecent = session && showAccountContent
    ? recent.filter((delivery) => {
      const accountDeliveries = delivery.role === 'recipient' ? incoming : sent
      return !accountDeliveries.some((item) => item.public_id === delivery.publicId)
    })
    : recent
  const upcomingJourneys = prioritizeHomeJourneys(journeys, 3)

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={session ? (
          <RefreshControl
            refreshing={accountRefreshing}
            onRefresh={() => {
              void loadAccount(true)
              void loadRecent()
            }}
            tintColor={colors.primary}
          />
        ) : undefined}
      >
        <CartopiaHeader />

        {sessionExpired ? (
          <Card style={styles.errorCard}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              Sua sessão terminou. Entre novamente para ver suas viagens e mensagens.
            </Text>
            <Link href="/auth" style={styles.retryText}>Entrar novamente</Link>
          </Card>
        ) : null}

        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroCopy}>
              <Text style={styles.heroEyebrow}>CARTOPIA</Text>
              <Text accessibilityRole="header" style={styles.heroTitle}>Uma carta, uma jornada.</Text>
            </View>
            <LetterIllustration size={104} />
          </View>
          <Text style={styles.heroDescription}>Escreva uma mensagem e envie uma surpresa em viagem.</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/create')}
            style={({ pressed }) => [styles.heroButton, pressed && styles.pressed]}
          >
            <TabIcon name="plus" color={colors.surface} />
            <Text style={styles.heroButtonText}>Criar nova carta</Text>
          </Pressable>
        </View>

        <Text accessibilityRole="header" style={styles.shortcutsHeading}>Acessos rápidos</Text>
        <View style={styles.shortcutList}>
          <ShortcutCard
            kind="mailbox"
            title="Caixa Postal"
            description="Suas cartas recebidas"
            count={session ? incomingCount : 0}
            onPress={() => router.push('/received')}
          />
          <ShortcutCard
            kind="delivery"
            title="Envios"
            description="Acompanhe suas cartas enviadas"
            count={session ? sentCount : 0}
            onPress={() => router.push('/sent')}
          />
          <ShortcutCard
            kind="tracking"
            title="Acompanhar carta"
            description="Abra um link recebido, sem precisar de conta"
            onPress={() => router.push('/track')}
          />
        </View>

        {session ? (
          <View style={styles.accountSection}>
            {accountError ? (
              <Card style={styles.errorCard}>
                <Text accessibilityRole="alert" style={styles.errorText}>{accountError}</Text>
                <Button onPress={() => void loadAccount(true)} variant="tertiary" style={styles.retryButton}>
                  Tentar novamente
                </Button>
              </Card>
            ) : null}

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Cartas em jornada</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ver mapa"
                onPress={() => router.push('/map')}
                style={styles.mapLink}
              >
                <TabIcon name="map" color={colors.primary} />
                <Text style={styles.viewAll}>Ver mapa</Text>
              </Pressable>
            </View>

            {accountLoading ? (
              <Card style={styles.accountLoadingCard}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.accountLoadingText}>Procurando cartas em trânsito…</Text>
              </Card>
            ) : showAccountContent && upcomingJourneys.length > 0 ? (
              upcomingJourneys.map((delivery) => (
                <JourneyPreview
                  key={delivery.public_id}
                  delivery={delivery}
                  onOpen={() => router.push('/map')}
                />
              ))
            ) : showAccountContent ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  Nenhuma carta em trânsito por enquanto. As próximas jornadas aparecem aqui.
                </Text>
              </Card>
            ) : null}
          </View>
        ) : null}

        {Platform.OS !== 'web' && (localOnlyRecent.length > 0 || recentLoading || recentError) ? (
          <View style={styles.recentSection}>
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Neste celular</Text>
              {localOnlyRecent.length > 0 ? (
                <Link
                  href={{
                    pathname: '/journeys',
                    params: { section: localOnlyRecent[0]?.role === 'recipient' ? 'incoming' : 'sent' },
                  }}
                  style={styles.viewAll}
                >
                  Ver todas →
                </Link>
              ) : null}
            </View>
            <Text style={styles.sectionDescription}>
              As últimas cinco entregas criadas ou abertas por link ficam salvas neste aparelho.
            </Text>

            {recentLoading ? <ActivityIndicator color={colors.primary} style={styles.recentLoading} /> : null}
            {recentError ? (
              <Card style={styles.errorCard}>
                <Text accessibilityRole="alert" style={styles.errorText}>{recentError}</Text>
                <Button onPress={() => void loadRecent()} variant="tertiary" style={styles.retryButton}>
                  Tentar novamente
                </Button>
              </Card>
            ) : null}
            {localOnlyRecent.slice(0, 2).map((delivery) => (
              <Card key={delivery.publicId} style={styles.recentCard}>
                <Text style={styles.recentEyebrow}>
                  {delivery.role === 'recipient' ? 'CARTA RECEBIDA' : 'CARTA PARA'}
                </Text>
                <Text numberOfLines={2} style={styles.recentName}>
                  {delivery.role === 'recipient' ? `Para você, ${delivery.recipientName}` : delivery.recipientName}
                </Text>
                <Text numberOfLines={2} style={styles.recentRoute}>
                  {delivery.origin} → {delivery.destination}
                </Text>
                <Button onPress={() => openRecent(delivery)} style={styles.recentAction}>
                  Acompanhar
                </Button>
              </Card>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  centered: {
    flex: 1,
  },
  hero: {
    backgroundColor: colors.sand,
    borderColor: colors.borderDefault,
    borderRadius: radii.xl,
    borderWidth: 1,
    marginBottom: spacing.lg,
    padding: spacing.lg,
  },
  heroTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  heroCopy: {
    flex: 1,
    minWidth: 0,
  },
  heroEyebrow: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  heroTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 25,
    lineHeight: 31,
    marginTop: spacing.xs,
  },
  heroDescription: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    lineHeight: 21,
    marginBottom: spacing.md,
    marginTop: spacing.sm,
  },
  heroButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  heroButtonText: {
    color: colors.surface,
    fontFamily: fontFamilies.bold,
    fontSize: 16,
  },
  shortcutsHeading: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 18,
    marginBottom: spacing.sm,
  },
  shortcutList: {
    gap: spacing.sm,
  },
  shortcutPressable: {
    borderRadius: radii.lg,
  },
  shortcutCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 72,
    padding: spacing.md,
  },
  shortcutIcon: {
    alignItems: 'center',
    borderRadius: radii.md,
    flexShrink: 0,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  shortcutCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  shortcutTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 17,
    lineHeight: 23,
  },
  shortcutDescription: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  shortcutChevron: {
    color: colors.muted,
    fontSize: 24,
    lineHeight: 28,
  },
  pressed: {
    opacity: 0.78,
  },
  accountSection: {
    marginTop: spacing.md,
  },
  sectionHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
    minHeight: 26,
  },
  sectionTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 17,
    lineHeight: 23,
  },
  mapLink: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 40,
    paddingLeft: spacing.sm,
  },
  viewAll: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
  },
  journeyPressable: {
    borderRadius: radii.lg,
    marginBottom: spacing.sm,
  },
  journeyCard: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  journeyTopline: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  journeyIcon: {
    alignItems: 'center',
    backgroundColor: colors.sand,
    borderRadius: radii.sm,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  journeyCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  journeyTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    lineHeight: 19,
  },
  journeyArrival: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 11,
    lineHeight: 15,
  },
  journeyPercent: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 13,
  },
  progressTrack: {
    backgroundColor: colors.sand,
    borderRadius: radii.pill,
    height: 6,
    marginLeft: 44,
    overflow: 'hidden',
  },
  progressValue: {
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    height: '100%',
  },
  accountLoadingCard: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  accountLoadingText: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
  },
  emptyCard: {
    padding: spacing.lg,
  },
  emptyText: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  recentSection: {
    marginTop: spacing.lg,
  },
  sectionDescription: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  recentLoading: {
    marginVertical: spacing.lg,
  },
  recentCard: {
    marginBottom: spacing.md,
    padding: spacing.lg,
  },
  recentEyebrow: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  recentName: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 17,
    lineHeight: 23,
    marginTop: spacing.xs,
  },
  recentRoute: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  recentAction: {
    marginTop: spacing.md,
  },
  errorCard: {
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  errorText: {
    color: colors.notification,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  retryText: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    marginTop: spacing.sm,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
  },
})
