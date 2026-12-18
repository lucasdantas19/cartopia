import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  BackHandler,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg'
import {
  ApiError,
  fetchDelivery,
  fetchIncomingDeliveryToken,
  openDeliveryMessage,
} from '../../src/api'
import { useSession } from '../../src/context/SessionContext'
import {
  hasPreviouslyOpenedLetter,
  takeOpenedLetterForReturn,
} from '../../src/correspondenceOpening'
import { arrivalLabel, deliveryProgressPercent } from '../../src/trackingDisplay'
import type { Delivery, DeliveryMessage } from '../../src/domain'
import { colors, elevation, fontFamilies, radii, spacing } from '../../src/theme'
import { Button, Card, StatusBadge } from '../../src/components/ui'

function formatDate(value: string | null | undefined) {
  if (!value) return 'Data não disponível'
  return new Date(value).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

function BackGlyph() {
  return (
    <Svg
      fill="none"
      height={22}
      stroke={colors.ink}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
      width={22}
    >
      <Path d="m15 18-6-6 6-6M9 12h12" />
    </Svg>
  )
}

function Envelope() {
  return (
    <View
      accessibilityLabel="Envelope original Cartopia V2 fechado, com selo de estrela dourada"
      accessible
      style={styles.envelopeStage}
    >
      <View style={styles.envelopeArtwork}>
        <Svg
          height="100%"
          preserveAspectRatio="xMidYMid meet"
          viewBox="0 0 340 255"
          width="100%"
        >
          <Ellipse cx="170" cy="224" fill="#E9D9FB" rx="114" ry="12" />
          <Circle cx="170" cy="123" fill="#F3EBFF" r="107" />
          <G id="envelope" rotation={-9} originX={170} originY={130}>
              <Rect
                fill="#E9D5FF"
                height="170"
                rx="15"
                stroke="#7028E4"
                strokeWidth="3"
                width="256"
                x="42"
                y="54"
              />
              <Rect
                  fill="#FFFCF4"
                  height="112"
                  rx="4"
                  stroke="#EDE3CE"
                  strokeWidth="1.5"
                  width="152"
                  x="94"
                  y="80"
                />
              <Path
                d="M42 224 147 133 170 151 193 133 298 224Z"
                fill="#E9D5FF"
              />
              <Path
                id="dobras"
                d="M44 62 170 151 296 62 M45 217 147 133 M295 217 193 133"
                fill="none"
                stroke="#B88DF5"
                strokeLinejoin="round"
                strokeWidth="2"
              />
              <G id="aba" rotation={0} originX={170} originY={54}>
                <Path
                  d="M44 67 Q44 54 57 54 H283 Q296 54 296 67 L185 151 Q170 162 155 151 Z"
                  fill="#FCF8FF"
                  stroke="#7028E4"
                  strokeLinejoin="round"
                  strokeWidth="3"
                />
              </G>
              <G id="selo">
                <Circle cx="170" cy="151" fill="#50139B" r="23" />
                <Circle
                  cx="170"
                  cy="151"
                  fill="#7028E4"
                  r="18"
                  stroke="#B98BFF"
                  strokeWidth="1.5"
                />
                <Path
                  d="M170 138 Q172 148 183 151 Q172 154 170 164 Q168 154 157 151 Q168 148 170 138Z"
                  fill="#FFBD24"
                />
              </G>
          </G>
          <Path
            d="M296 12 Q299 26 313 29 Q299 32 296 46 Q293 32 279 29 Q293 26 296 12Z"
            fill="#FFBD24"
          />
          <Path
            d="M37 38 Q39 46 47 48 Q39 50 37 58 Q35 50 27 48 Q35 46 37 38Z"
            fill="#A855F7"
          />
          <Circle cx="19" cy="117" fill="#FF526D" r="5" />
          <Circle cx="320" cy="171" fill="#20BDE0" r="4" />
        </Svg>
      </View>
    </View>
  )
}

type CorrespondencePresentation =
  | { status: 'closed' }
  | { status: 'transitioning'; message: DeliveryMessage }
  | { status: 'reading'; message: DeliveryMessage }

export default function CorrespondenceScreen() {
  const { publicId } = useLocalSearchParams<{ publicId?: string }>()
  const router = useRouter()
  const { session } = useSession()
  const { width: viewportWidth } = useWindowDimensions()
  const [delivery, setDelivery] = useState<Delivery | null>(null)
  const [presentation, setPresentation] = useState<CorrespondencePresentation>({
    status: 'closed',
  })
  const presentationRef = useRef(presentation)
  const [token, setToken] = useState('')
  const [loading, setLoading] = useState(true)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState('')
  const [reducedMotion, setReducedMotion] = useState(false)
  const requestLock = useRef(false)
  const transitionActive = useRef(false)
  const loadRequestId = useRef(0)
  const transitionProgress = useRef(new Animated.Value(0)).current
  const activePublicId = useRef(publicId)

  const updatePresentation = useCallback((next: CorrespondencePresentation) => {
    presentationRef.current = next
    setPresentation(next)
  }, [])

  useEffect(() => {
    let mounted = true
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReducedMotion(value)
    })
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion)
    return () => {
      mounted = false
      subscription.remove()
    }
  }, [])

  const load = useCallback(async () => {
    if (transitionActive.current) return
    if (
      activePublicId.current === publicId
      && (requestLock.current || presentationRef.current.status !== 'closed')
    ) return

    activePublicId.current = publicId
    const request = ++loadRequestId.current
    requestLock.current = false
    setDelivery(null)
    updatePresentation({ status: 'closed' })
    transitionProgress.setValue(0)
    setToken('')

    if (!session || typeof publicId !== 'string') {
      setLoading(false)
      setError('Entre na sua conta para acessar esta correspondência.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const access = await fetchIncomingDeliveryToken(publicId, session.token)
      const deliveryResponse = await fetchDelivery(publicId, access.data.access_token, 'recipient')
      if (loadRequestId.current !== request) return

      setToken(access.data.access_token)
      setDelivery(deliveryResponse.data)

      if (hasPreviouslyOpenedLetter(deliveryResponse.data.opened_at)) {
        const messageResponse = await openDeliveryMessage(publicId, access.data.access_token)
        if (loadRequestId.current !== request) return
        transitionProgress.setValue(1)
        updatePresentation({ status: 'reading', message: messageResponse.data })
      }
    } catch (caught) {
      if (loadRequestId.current !== request) return
      setError(caught instanceof ApiError
        ? caught.message
        : 'Não foi possível carregar a correspondência. Verifique sua conexão e tente novamente.')
    } finally {
      if (loadRequestId.current === request) setLoading(false)
    }
  }, [publicId, session?.token, transitionProgress, updatePresentation])

  useEffect(() => {
    void load()
    return () => {
      loadRequestId.current += 1
    }
  }, [load])

  useFocusEffect(useCallback(() => {
    if (typeof publicId !== 'string') return

    const message = takeOpenedLetterForReturn(publicId)
    if (!message) return

    requestLock.current = true
    transitionProgress.setValue(1)
    updatePresentation({ status: 'reading', message })
  }, [publicId, transitionProgress, updatePresentation]))

  const goToJourney = useCallback(() => {
    if (!publicId || !token) return
    router.push({ pathname: '/track', params: { publicId: String(publicId), token } })
  }, [publicId, router, token])

  const goToUnlock = useCallback(() => {
    if (!publicId || !token) return
    router.push({
      pathname: '/unlock/[publicId]',
      params: {
        publicId: String(publicId),
        token,
        method: delivery?.unlock_type ?? 'password',
      },
    })
  }, [delivery?.unlock_type, publicId, router, token])

  const openLetter = useCallback(async () => {
    if (
      requestLock.current
      || !token
      || !delivery
      || delivery.status !== 'DELIVERED'
      || !publicId
    ) return

    if (delivery.unlock_type && delivery.unlock_type !== 'none' && !delivery.opened_at) {
      goToUnlock()
      return
    }

    requestLock.current = true
    setOpening(true)
    setError('')
    try {
      const confirmedMessage = await openDeliveryMessage(String(publicId), token)
      setOpening(false)
      if (reducedMotion) {
        transitionProgress.setValue(1)
        updatePresentation({ status: 'reading', message: confirmedMessage.data })
        return
      }

      transitionProgress.setValue(0)
      transitionActive.current = true
      updatePresentation({ status: 'transitioning', message: confirmedMessage.data })
      Animated.timing(transitionProgress, {
        toValue: 1,
        duration: 350,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        transitionActive.current = false
        if (!finished) return
        updatePresentation({ status: 'reading', message: confirmedMessage.data })
      })
    } catch (caught) {
      requestLock.current = false
      setOpening(false)

      if (caught instanceof ApiError && caught.code === 'DELIVERY_CHALLENGE_REQUIRED') {
        goToUnlock()
        return
      }

      setError(caught instanceof ApiError && caught.code === 'DELIVERY_NOT_ARRIVED'
        ? 'Sua carta ainda está a caminho. Você poderá abri-la quando chegar.'
        : caught instanceof ApiError
          ? caught.message
          : 'Não foi possível abrir sua carta. Tente novamente.')
    }
  }, [delivery, goToUnlock, publicId, reducedMotion, token, transitionProgress, updatePresentation])

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      router.back()
      return true
    })
    return () => subscription.remove()
  }, [router])

  const protectedLetter = delivery?.unlock_type === 'password' || delivery?.unlock_type === 'hangman'
  const inTransit = delivery?.status === 'IN_TRANSIT' || delivery?.status === 'SCHEDULED'
  const arrivedLabel = delivery?.arrives_at
    ? formatDate(delivery.arrives_at)
    : arrivalLabel(delivery?.arrives_at ?? null)
  const progress = delivery ? deliveryProgressPercent(delivery.progress) : 0
  const transitioning = presentation.status === 'transitioning'
  const letter = presentation.status === 'closed' ? null : presentation.message

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Voltar à Caixa postal"
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <BackGlyph />
        </Pressable>
        <Text style={styles.headerTitle}>Correspondência</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.contentViewport}>
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={styles.stateText}>Buscando sua correspondência…</Text>
          </View>
        ) : error && !delivery ? (
          <View style={styles.centerState}>
            <Text style={styles.stateTitle}>Não foi possível encontrar esta carta</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Button onPress={() => void load()} style={styles.stateAction}>
              Tentar novamente
            </Button>
            <Button onPress={() => router.back()} variant="tertiary" style={styles.backAction}>
              Voltar à Caixa postal
            </Button>
          </View>
        ) : delivery ? (
          <>
            {presentation.status !== 'reading' ? (
              <Animated.View
                key="closed-correspondence"
                pointerEvents={transitioning ? 'none' : 'auto'}
                style={[
                  styles.screenPage,
                  letter ? {
                    transform: [{
                      translateX: transitionProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -viewportWidth],
                      }),
                    }],
                  } : null,
                ]}
              >
                <ScrollView
                  removeClippedSubviews={false}
                  style={styles.pageScrollView}
                  contentContainerStyle={styles.envelopeContent}
                  keyboardShouldPersistTaps="handled"
                >
                  <View style={styles.arrivalHeading}>
                    <Text style={styles.eyebrow}>
                      {inTransit ? 'UMA CARTA ESTÁ A CAMINHO' : 'UMA SURPRESA PARA VOCÊ'}
                    </Text>
                    <Text style={styles.heroTitle}>
                      {inTransit ? 'Sua carta está chegando!' : 'Uma carta chegou!'}
                    </Text>
                    <Text style={styles.heroSubtitle}>
                      {delivery.sender_name?.trim()
                        ? `${delivery.sender_name.trim()} escreveu para você.`
                        : 'Alguém escreveu para você.'}
                    </Text>
                  </View>

                  <Envelope />

                  <View style={styles.deliveryInfo}>
                    <Text style={styles.envelopeSenderLabel}>Enviada por</Text>
                    <Text style={[styles.senderName, styles.envelopeSenderName]}>
                      {delivery.sender_name?.trim() || 'Remetente'}
                    </Text>
                    <Text style={[styles.receiveDate, styles.envelopeReceiveDate]}>
                      {inTransit
                        ? `Chegada prevista: ${arrivedLabel}`
                        : `Recebida em ${formatDate(delivery.arrives_at)}`}
                    </Text>
                    {protectedLetter && !delivery.opened_at ? (
                      <StatusBadge
                        label={delivery.unlock_type === 'password'
                          ? 'Protegida por senha'
                          : 'Protegida por jogo da forca'}
                        tone="warning"
                      />
                    ) : null}
                  </View>

                  {error ? (
                    <Text accessibilityRole="alert" style={styles.errorText}>
                      {error}
                    </Text>
                  ) : null}

                  <View style={styles.envelopeActions}>
                    {inTransit ? (
                      <Button onPress={goToJourney} style={styles.primaryAction}>
                        Acompanhar jornada
                      </Button>
                    ) : (
                      <Button
                        disabled={opening || transitioning}
                        loading={opening}
                        onPress={() => void openLetter()}
                        style={styles.primaryAction}
                      >
                        {protectedLetter && !delivery.opened_at
                          ? 'Desbloquear a carta'
                          : delivery.opened_at
                            ? 'Tentar abrir novamente'
                            : 'Abrir minha carta'}
                      </Button>
                    )}
                    <Button
                      disabled={opening || transitioning}
                      onPress={() => router.back()}
                      variant="tertiary"
                      style={styles.laterButton}
                    >
                      Abrir mais tarde
                    </Button>
                  </View>
                </ScrollView>
              </Animated.View>
            ) : null}

            {letter ? (
              <Animated.View
                key="reading-correspondence"
                pointerEvents={transitioning ? 'none' : 'auto'}
                style={[
                  styles.screenPage,
                  styles.readingPage,
                  letter ? {
                    transform: [{
                      translateX: transitionProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [viewportWidth, 0],
                      }),
                    }],
                  } : null,
                ]}
              >
                <ScrollView
                  removeClippedSubviews={false}
                  style={styles.pageScrollView}
                  contentContainerStyle={styles.readContent}
                  keyboardShouldPersistTaps="handled"
                >
                  <View style={styles.senderRow}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {delivery.sender_name?.trim().charAt(0).toLocaleUpperCase() || '✉'}
                      </Text>
                    </View>
                    <View style={styles.senderCopy}>
                      <Text style={styles.senderLabel}>Enviada por</Text>
                      <Text numberOfLines={1} style={styles.senderName}>
                        {delivery.sender_name?.trim() || 'Remetente'}
                      </Text>
                      <Text style={styles.receiveDate}>
                        Recebida em {formatDate(letter.delivered_at)}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ver detalhes da jornada"
                      onPress={goToJourney}
                      style={styles.journeyLink}
                    >
                      <Text style={styles.journeyLinkText}>Jornada</Text>
                    </Pressable>
                  </View>

                  <Card style={styles.paper}>
                    {letter.title ? <Text style={styles.letterTitle}>{letter.title}</Text> : null}
                    <Text selectable style={styles.letterBody}>{letter.message}</Text>
                  </Card>

                  <Card style={styles.journeyCard}>
                    <View style={styles.journeyHeading}>
                      <View style={styles.journeyIcon}>
                        <Text style={styles.journeyIconGlyph}>✦</Text>
                      </View>
                      <Text style={styles.journeyTitle}>A jornada desta carta</Text>
                    </View>
                    <Text style={styles.journeyDescription}>
                      Acompanhe o caminho virtual que a carta percorreu.
                    </Text>
                    <View style={styles.journeyProgressRow}>
                      <Text style={styles.journeyProgressLabel}>Progresso da jornada</Text>
                      <Text style={styles.journeyProgressValue}>{progress}%</Text>
                    </View>
                    <View
                      accessibilityLabel={`Progresso da jornada: ${progress}%`}
                      accessibilityRole="progressbar"
                      accessibilityValue={{ min: 0, max: 100, now: progress }}
                      style={styles.progressTrack}
                    >
                      <View style={[styles.progressFill, { width: `${progress}%` }]} />
                    </View>
                    <Button onPress={goToJourney} variant="secondary" style={styles.journeyButton}>
                      Ver detalhes da jornada
                    </Button>
                  </Card>
                </ScrollView>
              </Animated.View>
            ) : null}
          </>
        ) : null}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  header: {
    alignItems: 'center',
    borderBottomColor: colors.line,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    height: 54,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  backButton: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
    width: 48,
  },
  headerTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.semiBold,
    fontSize: 16,
  },
  headerSpacer: {
    width: 48,
  },
  centerState: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: spacing['2xl'],
  },
  contentViewport: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  screenPage: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  readingPage: {
    zIndex: 2,
  },
  pageScrollView: {
    flex: 1,
  },
  stateTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 21,
    lineHeight: 28,
    textAlign: 'center',
  },
  stateText: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    lineHeight: 23,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  stateAction: {
    marginTop: spacing.lg,
    width: '100%',
  },
  backAction: {
    marginTop: spacing.sm,
  },
  envelopeContent: {
    alignItems: 'center',
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing['2xl'],
  },
  arrivalHeading: {
    alignItems: 'center',
    width: '100%',
  },
  eyebrow: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 11,
    letterSpacing: 1,
    textAlign: 'center',
  },
  heroTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 29,
    lineHeight: 36,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  heroSubtitle: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  envelopeStage: {
    alignItems: 'center',
    height: 255,
    justifyContent: 'center',
    marginTop: spacing.md,
    width: '100%',
  },
  envelopeArtwork: {
    aspectRatio: 340 / 255,
    maxWidth: 340,
    width: '100%',
  },
  paperPeek: {
    backgroundColor: colors.letterPaper,
    borderColor: colors.letterBorder,
    borderRadius: radii.sm,
    borderWidth: 1,
    height: 145,
    position: 'absolute',
    top: 20,
    width: '65%',
  },
  envelope: {
    backgroundColor: colors.sand,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    height: 150,
    maxWidth: 350,
    overflow: 'hidden',
    position: 'absolute',
    top: 70,
    width: '100%',
  },
  envelopeBack: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.sand,
  },
  envelopeFlap: {
    backgroundColor: colors.brandVioletTint,
    height: 110,
    left: 0,
    position: 'absolute',
    right: 0,
    top: -55,
    zIndex: 3,
  },
  envelopeFront: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    zIndex: 2,
  },
  envelopeFoldLeft: {
    backgroundColor: colors.borderDefault,
    height: 2,
    left: -25,
    position: 'absolute',
    top: 72,
    transform: [{ rotate: '33deg' }],
    width: '75%',
  },
  envelopeFoldRight: {
    backgroundColor: colors.brandVioletTint,
    height: 2,
    position: 'absolute',
    right: -25,
    top: 72,
    transform: [{ rotate: '-33deg' }],
    width: '75%',
  },
  seal: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: colors.primary,
    borderColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 3,
    height: 44,
    justifyContent: 'center',
    position: 'absolute',
    top: 53,
    width: 44,
    zIndex: 4,
  },
  deliveryInfo: {
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  envelopeSenderLabel: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  envelopeSenderName: {
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
  },
  envelopeReceiveDate: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  envelopeActions: {
    marginTop: 'auto',
    paddingTop: spacing.lg,
    width: '100%',
  },
  primaryAction: {
    minHeight: 52,
    width: '100%',
  },
  laterButton: {
    minHeight: 44,
    marginTop: spacing.xs,
  },
  errorText: {
    color: colors.notification,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  readContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  senderRow: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 64,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.sand,
    borderRadius: radii.md,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  avatarText: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 19,
  },
  senderCopy: {
    flex: 1,
    marginLeft: spacing.md,
    minWidth: 0,
  },
  senderName: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 16,
    lineHeight: 21,
  },
  senderLabel: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 11,
    lineHeight: 15,
  },
  receiveDate: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
  journeyLink: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingLeft: spacing.sm,
  },
  journeyLinkText: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
  },
  letterTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 22,
    lineHeight: 29,
    marginBottom: spacing.sm,
  },
  paper: {
    backgroundColor: colors.letterPaper,
    borderColor: colors.letterBorder,
    borderRadius: radii.lg,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    ...elevation.card,
  },
  letterBody: {
    color: colors.letterText,
    fontFamily: fontFamilies.regular,
    fontSize: 17,
    lineHeight: 28,
  },
  journeyCard: {
    marginTop: spacing.lg,
    padding: spacing.lg,
  },
  journeyHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  journeyIcon: {
    alignItems: 'center',
    backgroundColor: colors.sand,
    borderRadius: radii.sm,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  journeyIconGlyph: {
    color: colors.primary,
    fontSize: 17,
  },
  journeyTitle: {
    color: colors.ink,
    flex: 1,
    fontFamily: fontFamilies.bold,
    fontSize: 16,
    lineHeight: 22,
  },
  journeyDescription: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.sm,
  },
  journeyProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  journeyProgressLabel: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  journeyProgressValue: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 12,
  },
  progressTrack: {
    backgroundColor: colors.sand,
    borderRadius: radii.pill,
    height: 6,
    marginTop: spacing.sm,
    overflow: 'hidden',
  },
  progressFill: {
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    height: '100%',
  },
  journeyButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.md,
  },
})
