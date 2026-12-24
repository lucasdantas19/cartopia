import { useCouriers } from '../src/useCouriers'
import { colors, displayFont, fontFamilies, radii, spacing } from '../src/theme'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { deliveryDraftStore } from '../src/deliveryDraft'
import type { DeliveryDraft } from '../src/deliveryDraftStore'
import * as Clipboard from 'expo-clipboard'
import { Link, useRouter } from 'expo-router'
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
  type TextInputInstance,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ApiError, createDelivery, fetchRecipientDeliveryOptions, fetchSavedLocations, fetchSavedRecipients, type RecipientDeliveryOptions } from '../src/api'
import { webUrl } from '../src/config'
import { RealLocationPicker } from '../src/components/RealLocationPicker'
import { CreateWizardHeader } from '../src/components/CreateWizardHeader'
import { CreateDeliveryReview } from '../src/components/CreateDeliveryReview'
import { DeliveryLocationModeStep } from '../src/components/DeliveryLocationModeStep'
import { CreateLetterStep } from '../src/components/CreateLetterStep'
import { DeliveryUnlockStep } from '../src/components/DeliveryUnlockStep'
import { CreateDeliveryOptionsStep } from '../src/components/CreateDeliveryOptionsStep'
import { CreateRouteStep } from '../src/components/CreateRouteStep'
import { useCreateDeliveryDraft } from '../src/useCreateDeliveryDraft'
import { canAdvanceCreateWizardStage, createWizardProgress, migrateCreateWizardStage } from '../src/createWizard'
import { nextEndpointAfterOrigin } from '../src/routeSelection'
import { useSession } from '../src/context/SessionContext'
import { createDeliveryShareUrl, previewDeliveryShareUrl } from '../src/deepLinks'
import type { DeliveryLocation, DeliveryMode, DeliveryStep, DestinationSource, RouteVisibility, SavedLocation, SavedRecipient, UnlockType } from '../src/domain'
import { saveRecentDelivery } from '../src/recentDeliveries'
import {
  validateCreateDelivery,
  validateAdventureConfiguration,
  validLocation,
  type CreateDeliveryErrors,
  type CreateDeliveryField,
} from '../src/createDeliveryForm'

const initialMapCenter = { latitude: -8.047, longitude: -34.912 }

export default function CreateScreen() {
  const router = useRouter()
  const { session, sessionExpired } = useSession()
  const scrollRef = useRef<ScrollViewInstance>(null)
  const destinationInputRef = useRef<TextInputInstance>(null)
  const fieldOffsets = useRef<Partial<Record<CreateDeliveryField, number>>>({})
  const sectionOffsets = useRef({ recipient: 0, message: 0, route: 0 })
  const [stage, setStage] = useState(0)
  const [reviewReturnAfter, setReviewReturnAfter] = useState<number | null>(null)
  const [senderName, setSenderName] = useState('')
  const [recipientName, setRecipientName] = useState('')
  const [recipientEmail, setRecipientEmail] = useState('')
  const [recipientOptions, setRecipientOptions] = useState<RecipientDeliveryOptions | null>(null)
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>([])
  const [savedRecipients, setSavedRecipients] = useState<SavedRecipient[]>([])
  const [destinationSource, setDestinationSource] = useState<DestinationSource>('specific')
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('real')
  const [unlockType, setUnlockType] = useState<UnlockType>('none')
  const [unlockPassword, setUnlockPassword] = useState('')
  const [message, setMessage] = useState('')
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState('')
  const [originLocation, setOriginLocation] = useState<DeliveryLocation | null>(null)
  const [destinationLocation, setDestinationLocation] = useState<DeliveryLocation | null>(null)
  const [editingOrigin, setEditingOrigin] = useState(false)
  const [editingDestination, setEditingDestination] = useState(false)
  const [mapPickerOpen, setMapPickerOpen] = useState<'origin' | 'destination' | 'stop' | null>(null)
  const [mapPickerStopIndex, setMapPickerStopIndex] = useState<number | null>(null)
  const { active: couriers, loaded } = useCouriers()
  const [courier, setCourier] = useState(couriers[0].code)
  const [duration, setDuration] = useState('30')
  const [adventureEnabled, setAdventureEnabled] = useState(false)
  const [routeVisibility, setRouteVisibility] = useState<RouteVisibility>('full')
  const [steps, setSteps] = useState<DeliveryStep[]>([])
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<CreateDeliveryErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [copying, setCopying] = useState(false)
  const [copiedLink, setCopiedLink] = useState<'sender' | 'recipient' | null>(null)
  const [expandedLink, setExpandedLink] = useState<'sender' | 'recipient' | null>(null)
  const [recentSaveState, setRecentSaveState] = useState<'idle' | 'saved' | 'failed'>('idle')
  const [created, setCreated] = useState<{
    publicId: string
    recipientToken: string
    senderToken: string
  } | null>(null)

  const actionAnimation = useRef(new Animated.Value(0)).current
  const originConfirmationAnimation = useRef(new Animated.Value(0)).current

  function validateCurrentForm() {
    return validateCreateDelivery({
      senderName,
      recipientName,
      recipientEmail,
      message,
      deliveryMode,
      unlockType,
      unlockPassword,
      origin,
      destination,
      originLocation,
      destinationLocation,
      destinationSource,
      duration,
    })
  }

  const currentValidationErrors = validateCurrentForm()
  const showOriginCard = validLocation(originLocation) && !editingOrigin
  const showDestinationCard = validLocation(destinationLocation) && !currentValidationErrors.destination && !editingDestination
  function savedLocationFor(location: DeliveryLocation | null) {
    if (!location) return undefined
    return savedLocations.find((saved) => saved.latitude === location.latitude && saved.longitude === location.longitude)
  }
  const savedOrigin = savedLocationFor(originLocation)
  const savedDestination = savedLocationFor(destinationLocation)
  const adventureValidationError = validateAdventureConfiguration(adventureEnabled, steps)
  const showPrimaryAction = canAdvanceCreateWizardStage(
    stage as 0 | 1 | 2 | 3 | 4 | 5,
    currentValidationErrors,
    adventureValidationError,
  )
  const showOriginConfirmation = stage === 2
    && deliveryMode === 'playful'
    && Boolean(nextEndpointAfterOrigin(origin, destination))

  useEffect(() => {
    Animated.timing(actionAnimation, {
      toValue: showPrimaryAction ? 1 : 0,
      duration: 150,
      useNativeDriver: false,
    }).start()
  }, [actionAnimation, showPrimaryAction])

  useEffect(() => {
    Animated.timing(originConfirmationAnimation, {
      toValue: showOriginConfirmation ? 1 : 0,
      duration: 150,
      useNativeDriver: false,
    }).start()
  }, [originConfirmationAnimation, showOriginConfirmation])

  useEffect(() => {
    if (loaded && !couriers.some((item) => item.code === courier)) setCourier(couriers[0].code)
  }, [loaded, couriers, courier])

  const selectedCourier = couriers.find((item) => item.code === courier) ?? couriers[0]
  const wizardProgress = createWizardProgress(stage as 0 | 1 | 2 | 3 | 4 | 5)

  function confirmPlayfulOrigin() {
    if (!nextEndpointAfterOrigin(origin, destination)) {
      setFieldErrors((current) => ({ ...current, origin: 'Informe uma partida diferente do destino.' }))
      return
    }
    clearFieldError('origin')
    destinationInputRef.current?.focus()
  }
  const currentDraft = useMemo<DeliveryDraft>(() => ({
    flowVersion: 3,
    senderName,
    recipientName,
    recipientEmail,
    message,
    deliveryMode,
    unlockType,
    unlockPassword,
    origin,
    destination,
    originLocation,
    destinationLocation,
    destinationSource,
    courier,
    duration,
    stage,
    adventureEnabled,
    routeVisibility,
    steps,
  }), [
    senderName,
    recipientName,
    recipientEmail,
    message,
    deliveryMode,
    unlockType,
    unlockPassword,
    origin,
    destination,
    originLocation,
    destinationLocation,
    destinationSource,
    courier,
    duration,
    stage,
    adventureEnabled,
    routeVisibility,
    steps,
  ])
  const hasDraft = Boolean(
    senderName || recipientName || recipientEmail || message || origin || destination || deliveryMode !== 'real' ||
    unlockType !== 'none' || unlockPassword ||
    originLocation || destinationLocation || courier !== couriers[0].code || duration !== '30' || adventureEnabled || steps.length > 0,
  )

  const restoreDraft = useCallback((draft: DeliveryDraft) => {
    setSenderName(draft.senderName)
    setRecipientName(draft.recipientName)
    setRecipientEmail(draft.recipientEmail)
    setMessage(draft.message)
    setDeliveryMode(draft.deliveryMode ?? 'real')
    setUnlockType(draft.unlockType ?? 'none')
    setUnlockPassword(draft.unlockPassword ?? '')
    setOrigin(draft.origin ?? draft.originLocation?.label ?? '')
    setDestination(draft.destination ?? draft.destinationLocation?.label ?? '')
    setOriginLocation(draft.originLocation)
    setDestinationLocation(draft.destinationLocation)
    setDestinationSource(draft.destinationSource ?? 'specific')
    setCourier(draft.courier)
    setDuration(draft.duration)
    setAdventureEnabled(draft.adventureEnabled ?? false)
    setRouteVisibility(draft.routeVisibility ?? 'full')
    setSteps(draft.steps ?? [])
    setStage(migrateCreateWizardStage(draft.stage, draft.flowVersion))
  }, [])

  const {
    draftReady,
    draftNotice,
    setDraftNotice,
    setDraftStopped,
  } = useCreateDeliveryDraft({
    draft: currentDraft,
    hasDraft,
    created: Boolean(created),
    onRestore: restoreDraft,
  })

  function updateStep(index: number, changes: Partial<DeliveryStep>) {
    setSteps((current) => current.map((step, stepIndex) => (
      stepIndex === index
        ? { ...step, ...changes }
        : step
    )))
  }

  useEffect(() => {
    if (!session?.token) return
    void Promise.all([
      fetchSavedLocations(session.token),
      fetchSavedRecipients(session.token),
    ]).then(([locationsResponse, recipientsResponse]) => {
      setSavedLocations(locationsResponse.data)
      setSavedRecipients(recipientsResponse.data)
    }).catch(() => undefined)
  }, [session?.token])

  async function checkRecipientOptions() {
    if (!session?.token || !recipientEmail.trim()) {
      setRecipientOptions(null)
      return
    }
    try {
      setRecipientOptions((await fetchRecipientDeliveryOptions(recipientEmail.trim(), session.token)).data)
    } catch {
      setRecipientOptions(null)
    }
  }

  function clearDraft() {
    setDraftStopped(true)
    void deliveryDraftStore.clear().catch(() => {
      setDraftNotice('Não foi possível apagar o rascunho deste dispositivo.')
    })
    setSenderName('')
    setRecipientName('')
    setRecipientEmail('')
    setRecipientOptions(null)
    setDestinationSource('specific')
    setMessage('')
    setDeliveryMode('real')
    setUnlockType('none')
    setUnlockPassword('')
    setOrigin('')
    setDestination('')
    setOriginLocation(null)
    setDestinationLocation(null)
    setEditingOrigin(false)
    setEditingDestination(false)
    setCourier(couriers[0].code)
    setDuration('30')
    setAdventureEnabled(false)
    setRouteVisibility('full')
    setSteps([])
    setStage(0)
    setReviewReturnAfter(null)
    setDraftNotice('')
    setFieldErrors({})
    setError('')
    setDraftStopped(false)
  }

  function createAnother() {
    clearDraft()
    setCreated(null)
    setCopiedLink(null)
    setExpandedLink(null)
    setRecentSaveState('idle')
  }

  function clearFieldError(field: CreateDeliveryField) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  function showFieldErrors(errors: CreateDeliveryErrors) {
    setFieldErrors(errors)
    const firstField = (Object.keys(errors) as CreateDeliveryField[]).find((field) => Boolean(errors[field]))
    if (firstField) {
      const section = firstField === 'message'
        ? 'message'
        : firstField === 'unlockPassword'
          ? 'adventure'
        : ['origin', 'destination', 'duration'].includes(firstField) ? 'route' : 'recipient'
      setStage(section === 'recipient' || section === 'message' ? 0 : section === 'route' ? (firstField === 'duration' ? 3 : 2) : 4)
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: false }))
    }
  }

  function advanceStage() {
    setError('')
    if (!canAdvanceCreateWizardStage(
      stage as 0 | 1 | 2 | 3 | 4 | 5,
      currentValidationErrors,
      adventureValidationError,
    )) {
      if (stage === 3 && adventureValidationError) setError(adventureValidationError)
      return
    }

    if (reviewReturnAfter === stage) {
      setReviewReturnAfter(null)
      setStage(5)
      scrollRef.current?.scrollTo({ y: 0, animated: true })
      return
    }

    if (stage === 2) {
      setStage(3)
    } else if (stage === 3) {
      setStage(4)
    } else if (stage === 4) {
      setStage(5)
    } else if (stage === 1) {
      setStage(2)
    } else if (stage === 0) {
      setStage(1)
    }
    scrollRef.current?.scrollTo({ y: 0, animated: true })
  }

  function goBack() {
    if (reviewReturnAfter !== null) {
      setReviewReturnAfter(null)
      setStage(5)
      setError('')
      scrollRef.current?.scrollTo({ y: 0, animated: true })
      return
    }
    if (stage === 5) {
      setStage(4)
    } else if (stage > 1) {
      setStage(stage - 1)
    } else if (stage === 1) {
      setStage(0)
    }
    setError('')
    scrollRef.current?.scrollTo({ y: 0, animated: true })
  }

  function editReview(firstStage: number, lastStage = firstStage) {
    setReviewReturnAfter(lastStage)
    setStage(firstStage)
    setError('')
    scrollRef.current?.scrollTo({ y: 0, animated: true })
  }

  async function submit() {
    if (sessionExpired) {
      setError('Sua sessão terminou. Entre novamente antes de criar a entrega.')
      return
    }

    const validationErrors = validateCurrentForm()
    if (Object.keys(validationErrors).length) {
      showFieldErrors(validationErrors)
      setError('Revise os campos indicados antes de criar a entrega.')
      return
    }
    if (deliveryMode === 'real' && (!originLocation || (destinationSource === 'specific' && !destinationLocation))) {
      setError('Escolha a origem e o destino no mapa antes de criar a entrega.')
      return
    }
    if (adventureValidationError) {
      setError(adventureValidationError)
      setStage(3)
      return
    }

    const durationMinutes = Number(duration)
    setSubmitting(true)
    setError('')
    setFieldErrors({})
    try {
      const response = await createDelivery({
        message: message.trim(),
        sender_name: senderName.trim() || undefined,
        recipient_name: recipientName.trim(),
        recipient_email: recipientEmail.trim() || undefined,
        delivery_mode: deliveryMode,
        unlock_type: unlockType,
        ...(unlockType === 'password' ? { unlock_password: unlockPassword } : {}),
        origin,
        ...(deliveryMode === 'real' && originLocation ? { origin_location: originLocation } : {}),
        destination,
        ...(deliveryMode === 'real' && destinationLocation ? { destination_location: destinationLocation } : {}),
        destination_source: deliveryMode === 'playful' ? 'specific' : destinationSource,
        courier,
        duration_minutes: durationMinutes,
        ...(adventureEnabled ? { steps, route_visibility: routeVisibility, final_duration_minutes: 30 } : {}),
      }, session?.token)

      if (Platform.OS !== 'web') {
        try {
          await saveRecentDelivery({
            publicId: response.data.public_id,
            accessToken: response.sender_access_token,
            role: 'sender',
            recipientName: recipientName.trim(),
            origin,
            destination,
            createdAt: new Date().toISOString(),
          })
          setRecentSaveState('saved')
        } catch {
          setRecentSaveState('failed')
        }
      }

      setDraftStopped(true)
      void deliveryDraftStore.clear().catch(() => {
        setDraftNotice('Carta enviada, mas não foi possível apagar o rascunho deste dispositivo.')
      })
      setCreated({
        publicId: response.data.public_id,
        recipientToken: response.recipient_access_token,
        senderToken: response.sender_access_token,
      })
    } catch (caught) {
      if (caught instanceof ApiError && caught.errors) {
        const errors = caught.errors
        showFieldErrors({
          senderName: errors.sender_name?.[0],
          recipientName: errors.recipient_name?.[0],
          recipientEmail: errors.recipient_email?.[0],
          message: errors.message?.[0],
          origin: errors.origin?.[0]
            ?? errors.origin_location?.[0]
            ?? errors['origin_location.label']?.[0]
            ?? errors['origin_location.latitude']?.[0]
            ?? errors['origin_location.longitude']?.[0],
          destination: errors.destination?.[0]
            ?? errors.destination_location?.[0]
            ?? errors['destination_location.label']?.[0]
            ?? errors['destination_location.latitude']?.[0]
            ?? errors['destination_location.longitude']?.[0],
          duration: errors.duration_minutes?.[0],
        })
      }
      setError(caught instanceof ApiError ? caught.message : 'Não foi possível criar a entrega agora.')
    } finally {
      setSubmitting(false)
    }
  }

  async function shareLink(role: 'sender' | 'recipient') {
    if (!created) return
    const token = role === 'sender' ? created.senderToken : created.recipientToken
    const url = createDeliveryShareUrl(webUrl, created.publicId, token, role)
    if (!url) return

    setSharing(true)
    setError('')
    try {
      await Share.share({ message: url })
    } catch {
      setError('Não foi possível compartilhar. Copie o link ou abra a versão completa abaixo.')
    } finally {
      setSharing(false)
    }
  }

  async function copyLink(role: 'sender' | 'recipient') {
    if (!created) return
    const token = role === 'sender' ? created.senderToken : created.recipientToken
    const url = createDeliveryShareUrl(webUrl, created.publicId, token, role)
    if (!url) return

    setCopying(true)
    setCopiedLink(null)
    setError('')
    try {
      const copied = await Clipboard.setStringAsync(url)
      if (!copied) throw new Error('Clipboard unavailable')
      setCopiedLink(role)
    } catch {
      setError('Não foi possível copiar automaticamente. Abra o link completo abaixo para selecionar e copiar.')
      setExpandedLink(role)
    } finally {
      setCopying(false)
    }
  }

  if (!draftReady) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ActivityIndicator accessibilityLabel="Recuperando rascunho" />
      </SafeAreaView>
    )
  }

  if (created) {
    const recipientUrl = createDeliveryShareUrl(webUrl, created.publicId, created.recipientToken, 'recipient')
    const senderUrl = createDeliveryShareUrl(webUrl, created.publicId, created.senderToken, 'sender')

    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.successHero}>
            <View style={styles.successHeroCopy}>
              <Text style={styles.successBadge}>✓  Carta criada</Text>
              <Text accessibilityRole="header" style={styles.successTitle}>Sua carta começou a viagem.</Text>
              <Text style={styles.successCourier}>{selectedCourier.label}</Text>
            </View>
            <Image accessible={false} source={selectedCourier.image} style={styles.successCourierImage} />
          </View>
          <Text style={styles.body}>
            Envie o link do destinatário para quem vai receber a surpresa. Guarde o seu link para acompanhar a viagem.
          </Text>

          {!recipientUrl || !senderUrl ? (
            <Text style={styles.error}>
              Os links ainda não estão disponíveis neste ambiente. A configuração do endereço web precisa ser concluída.
            </Text>
          ) : (
            <>
              <View style={styles.successCard}>
                <Text style={styles.sectionTitle}>Link do destinatário</Text>
                <Text style={styles.sectionDescription}>
                  Compartilhe este link para que a pessoa acompanhe e abra a carta quando ela chegar.
                </Text>
                <View style={styles.linkPreview}>
                  <Text style={styles.linkPreviewRole}>PARA QUEM RECEBE</Text>
                  <Text numberOfLines={1} style={styles.linkPreviewText}>
                    {previewDeliveryShareUrl(recipientUrl)}
                  </Text>
                </View>
                <View style={styles.linkActions}>
                  <Pressable
                    accessibilityLabel="Compartilhar link do destinatário"
                    accessibilityRole="button"
                    disabled={sharing}
                    onPress={() => void shareLink('recipient')}
                    style={styles.linkPrimaryButton}
                  >
                    <Text style={styles.linkPrimaryText}>Compartilhar</Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Copiar link do destinatário"
                    accessibilityRole="button"
                    disabled={copying}
                    onPress={() => void copyLink('recipient')}
                    style={styles.linkSecondaryButton}
                  >
                    <Text style={styles.linkSecondaryText}>Copiar link</Text>
                  </Pressable>
                </View>
                {copiedLink === 'recipient' ? (
                  <Text accessibilityRole="alert" style={styles.copiedText}>Link completo copiado.</Text>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setExpandedLink(expandedLink === 'recipient' ? null : 'recipient')}
                  style={styles.revealLinkButton}
                >
                  <Text style={styles.revealLinkText}>
                    {expandedLink === 'recipient' ? 'Ocultar link completo' : 'Ver link completo'}
                  </Text>
                </Pressable>
                {expandedLink === 'recipient' ? (
                  <Text selectable style={styles.shareUrl}>{recipientUrl}</Text>
                ) : null}
              </View>

              <View style={styles.successCard}>
                <Text style={styles.sectionTitle}>Seu link de remetente</Text>
                <Text style={styles.sectionDescription}>
                  Guarde este link. Ele dá acesso ao acompanhamento do remetente.
                </Text>
                <View style={styles.linkPreview}>
                  <Text style={styles.linkPreviewRole}>PARA VOCÊ</Text>
                  <Text numberOfLines={1} style={styles.linkPreviewText}>
                    {previewDeliveryShareUrl(senderUrl)}
                  </Text>
                </View>
                <View style={styles.linkActions}>
                  <Pressable
                    accessibilityLabel="Copiar meu link de remetente"
                    accessibilityRole="button"
                    disabled={copying}
                    onPress={() => void copyLink('sender')}
                    style={styles.linkPrimaryButton}
                  >
                    <Text style={styles.linkPrimaryText}>Copiar link</Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Compartilhar meu link de remetente"
                    accessibilityRole="button"
                    disabled={sharing}
                    onPress={() => void shareLink('sender')}
                    style={styles.linkSecondaryButton}
                  >
                    <Text style={styles.linkSecondaryText}>Compartilhar</Text>
                  </Pressable>
                </View>
                {copiedLink === 'sender' ? (
                  <Text accessibilityRole="alert" style={styles.copiedText}>Link completo copiado.</Text>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setExpandedLink(expandedLink === 'sender' ? null : 'sender')}
                  style={styles.revealLinkButton}
                >
                  <Text style={styles.revealLinkText}>
                    {expandedLink === 'sender' ? 'Ocultar link completo' : 'Ver link completo'}
                  </Text>
                </Pressable>
                {expandedLink === 'sender' ? (
                  <Text selectable style={styles.shareUrl}>{senderUrl}</Text>
                ) : null}
              </View>
            </>
          )}

          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          {recentSaveState === 'saved' ? (
            <Text style={styles.localSaveNote}>
              Esta entrega está em Recentes neste celular, na tela inicial. Guarde seu link para acessar em outro aparelho.
            </Text>
          ) : null}
          {recentSaveState === 'failed' ? (
            <Text accessibilityRole="alert" style={styles.localSaveError}>
              A entrega foi criada, mas não pôde ser salva neste celular. Guarde seu link de remetente.
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace({
              pathname: '/track',
              params: { publicId: created.publicId, token: created.senderToken },
            })}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>Acompanhar como remetente</Text>
          </Pressable>
          {draftNotice.includes('não foi possível apagar') ? (
            <Text accessibilityRole="alert" style={styles.fieldHint}>{draftNotice}</Text>
          ) : null}
          <Link href="/" style={styles.backHome}>Voltar ao início</Link>
        </ScrollView>
        <View style={styles.successFooter}>
          <Pressable
            accessibilityRole="button"
            onPress={createAnother}
            style={styles.createAnotherButton}
          >
            <Text style={styles.createAnotherText}>Criar outra carta</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    )
  }

  const selectedStopLocation = steps[mapPickerStopIndex ?? -1]?.location ?? null
  const initialPickerLocation = mapPickerOpen === 'origin'
    ? originLocation
    : mapPickerOpen === 'destination'
      ? destinationLocation
      : selectedStopLocation
  const otherPickerLocation = mapPickerOpen === 'origin'
    ? destinationLocation
    : mapPickerOpen === 'destination'
      ? originLocation
      : null
  const initialPickerCenter = initialPickerLocation
    ?? otherPickerLocation
    ?? (mapPickerOpen === 'stop' ? originLocation : null)
    ?? initialMapCenter

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      {mapPickerOpen ? (
        <RealLocationPicker
          kind={mapPickerOpen}
          initialCenter={initialPickerCenter}
          initialLocation={initialPickerLocation}
          otherLocation={otherPickerLocation}
          savedLocations={savedLocations}
          onClose={() => setMapPickerOpen(null)}
          onSelect={(location) => {
            if (mapPickerOpen === 'origin') {
              setOriginLocation(location)
              setOrigin(location.label)
              setEditingOrigin(false)
              clearFieldError('origin')
              setMapPickerOpen(null)
            } else if (mapPickerOpen === 'destination') {
              setDestinationLocation(location)
              setDestination(location.label)
              setEditingDestination(false)
              clearFieldError('destination')
              setMapPickerOpen(null)
            } else if (mapPickerStopIndex !== null) {
              setSteps((current) => current.map((step, index) => index === mapPickerStopIndex ? { ...step, location } : step))
              setMapPickerOpen(null)
              setMapPickerStopIndex(null)
            }
          }}
        />
      ) : null}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <CreateWizardHeader
          {...wizardProgress}
          backLabel={reviewReturnAfter !== null ? 'Voltar à revisão' : stage === 0 ? 'Voltar ao início' : 'Voltar à etapa anterior'}
          onBack={() => {
            if (stage === 0 && reviewReturnAfter === null) {
              router.replace('/')
            } else {
              goBack()
            }
          }}
        />
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          ref={scrollRef}
          style={styles.scrollView}
        >
          {draftNotice && stage === 0 ? (
            <Text accessibilityLiveRegion="polite" style={styles.fieldHint}>{draftNotice}</Text>
          ) : null}
          {hasDraft && stage === 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void clearDraft()}
              style={styles.clearDraftButton}
            >
              <Text style={styles.clearDraftText}>Limpar formulário</Text>
            </Pressable>
          ) : null}
          {stage === 0 ? <Text style={styles.title}>Prepare uma surpresa.</Text> : null}
          {stage === 0 ? <Text style={styles.body}>
            Uma carta simples, uma viagem inteira. Você pode criar sem login.
          </Text> : null}

          <View style={{ display: stage === 0 ? 'flex' : 'none' }}>
            <CreateLetterStep
              recipientName={recipientName}
              recipientEmail={recipientEmail}
              message={message}
              senderName={senderName}
              savedRecipients={savedRecipients}
              recipientEmailError={
                fieldErrors.recipientEmail
                ?? (recipientEmail.trim() ? currentValidationErrors.recipientEmail : undefined)
              }
              fieldErrors={fieldErrors}
              onRecipientNameChange={(value) => {
                setRecipientName(value)
                clearFieldError('recipientName')
              }}
              onRecipientEmailChange={(value) => {
                setRecipientEmail(value)
                setRecipientOptions(null)
                setDestinationSource('specific')
                clearFieldError('recipientEmail')
              }}
              onMessageChange={(value) => {
                setMessage(value)
                clearFieldError('message')
              }}
              onSenderNameChange={(value) => {
                setSenderName(value)
                clearFieldError('senderName')
              }}
              onRecipientSelect={(recipient) => {
                setRecipientName(recipient.name)
                setRecipientEmail(recipient.email ?? '')
              }}
              onRecipientEmailBlur={() => void checkRecipientOptions()}
              onRecipientSectionLayout={(event) => {
                sectionOffsets.current.recipient = event.nativeEvent.layout.y
              }}
              onRecipientNameLayout={(event) => {
                fieldOffsets.current.recipientName = event.nativeEvent.layout.y
              }}
              onRecipientEmailLayout={(event) => {
                fieldOffsets.current.recipientEmail = event.nativeEvent.layout.y
              }}
              onMessageSectionLayout={(event) => {
                sectionOffsets.current.message = event.nativeEvent.layout.y
              }}
              onMessageLayout={(event) => {
                fieldOffsets.current.message = event.nativeEvent.layout.y
              }}
              onSenderNameLayout={(event) => {
                fieldOffsets.current.senderName = event.nativeEvent.layout.y
              }}
            />
          </View>
          <View style={{ display: stage === 1 ? 'flex' : 'none' }}>
            <DeliveryLocationModeStep
              deliveryMode={deliveryMode}
              onSelectReal={() => {
                setDeliveryMode('real')
                setOrigin(originLocation?.label ?? '')
                setDestination(destinationLocation?.label ?? '')
                setStage(2)
              }}
              onSelectPlayful={() => {
                setDeliveryMode('playful')
                setDestinationSource('specific')
                setOriginLocation(null)
                setDestinationLocation(null)
                setStage(2)
              }}
            />
          </View>
          <View style={{ display: [2, 3, 4].includes(stage) ? 'flex' : 'none' }}>
            {stage === 2 ? <Text style={styles.journeyTitle}>Sua jornada</Text> : null}
            <View
              onLayout={(event) => {
                sectionOffsets.current.route = event.nativeEvent.layout.y
              }}
              style={styles.sectionCard}
            >
              <View style={{ display: stage === 2 ? 'flex' : 'none' }}>
                <CreateRouteStep
                  recipientOptions={recipientOptions}
                  destinationSource={destinationSource}
                  deliveryMode={deliveryMode}
                  origin={origin}
                  destination={destination}
                  originLocation={originLocation}
                  destinationLocation={destinationLocation}
                  savedLocations={savedLocations}
                  savedOrigin={savedOrigin}
                  savedDestination={savedDestination}
                  editingOrigin={editingOrigin}
                  editingDestination={editingDestination}
                  showOriginCard={showOriginCard}
                  showDestinationCard={showDestinationCard}
                  showOriginConfirmation={showOriginConfirmation}
                  originConfirmationAnimation={originConfirmationAnimation}
                  originError={fieldErrors.origin}
                  destinationError={
                    fieldErrors.destination
                    ?? (destination.trim() ? currentValidationErrors.destination : undefined)
                  }
                  destinationInputRef={destinationInputRef}
                  onDestinationSourceChange={setDestinationSource}
                  onOriginChange={(value) => {
                    setOrigin(value)
                    clearFieldError('origin')
                  }}
                  onDestinationChange={(value) => {
                    setDestination(value)
                    clearFieldError('destination')
                  }}
                  onOriginLocationSelect={(location) => {
                    setOrigin(location.label)
                    setOriginLocation({
                      label: location.label,
                      latitude: location.latitude,
                      longitude: location.longitude,
                    })
                    clearFieldError('origin')
                    setEditingOrigin(false)
                  }}
                  onDestinationLocationSelect={(location) => {
                    setDestination(location.label)
                    setDestinationLocation({
                      label: location.label,
                      latitude: location.latitude,
                      longitude: location.longitude,
                    })
                    setEditingDestination(false)
                    clearFieldError('destination')
                  }}
                  onConfirmOrigin={confirmPlayfulOrigin}
                  onOriginMapOpen={() => setMapPickerOpen('origin')}
                  onDestinationMapOpen={() => setMapPickerOpen('destination')}
                  onOriginEdit={() => {
                    setEditingOrigin(true)
                    setMapPickerOpen('origin')
                  }}
                  onDestinationEdit={() => {
                    setEditingDestination(true)
                    setMapPickerOpen('destination')
                  }}
                  onOriginKeep={() => setEditingOrigin(false)}
                  onDestinationKeep={() => setEditingDestination(false)}
                  onOriginRemove={() => {
                    setOrigin('')
                    setOriginLocation(null)
                    setEditingOrigin(false)
                    clearFieldError('origin')
                  }}
                  onDestinationRemove={() => {
                    setDestination('')
                    setDestinationLocation(null)
                    setEditingDestination(false)
                    clearFieldError('destination')
                  }}
                  onOriginLayout={(event) => {
                    fieldOffsets.current.origin = event.nativeEvent.layout.y
                  }}
                  onDestinationLayout={(event) => {
                    fieldOffsets.current.destination = event.nativeEvent.layout.y
                  }}
                />
              </View>
              <View style={{ display: stage === 3 ? 'flex' : 'none' }}>
                <CreateDeliveryOptionsStep
                  couriers={couriers}
                  courier={courier}
                  duration={duration}
                  durationError={
                    fieldErrors.duration
                    ?? (duration.trim() ? currentValidationErrors.duration : undefined)
                  }
                  adventureEnabled={adventureEnabled}
                  routeVisibility={routeVisibility}
                  steps={steps}
                  adventureError={adventureValidationError}
                  onCourierChange={setCourier}
                  onDurationChange={(value) => {
                    setDuration(value)
                    clearFieldError('duration')
                  }}
                  onAdventureChange={setAdventureEnabled}
                  onRouteVisibilityChange={setRouteVisibility}
                  onStepChange={updateStep}
                  onStepRemove={(index) => {
                    setSteps((current) => current.filter((_, stepIndex) => stepIndex !== index))
                  }}
                  onStepAdd={() => {
                    setSteps((current) => [
                      ...current,
                      { title: '', description: '', duration_minutes: 15 },
                    ])
                  }}
                  onStepLocation={(index) => {
                    setMapPickerStopIndex(index)
                    setMapPickerOpen('stop')
                  }}
                  onDurationLayout={(event) => {
                    fieldOffsets.current.duration = event.nativeEvent.layout.y
                  }}
                />
              </View>
              <View style={{ display: stage === 4 ? 'flex' : 'none' }}>
                <DeliveryUnlockStep
                  unlockType={unlockType}
                  password={unlockPassword}
                  error={fieldErrors.unlockPassword}
                  onUnlockTypeChange={setUnlockType}
                  onPasswordChange={(value) => {
                    setUnlockPassword(value)
                    clearFieldError('unlockPassword')
                  }}
                />
              </View>
            </View>

          </View>
          <View style={{ display: stage === 5 ? 'flex' : 'none' }}>
            <CreateDeliveryReview
              recipientName={recipientName}
              recipientEmail={recipientEmail}
              message={message}
              senderName={senderName}
              deliveryMode={deliveryMode}
              origin={origin}
              destination={destination}
              destinationSource={destinationSource}
              courierLabel={selectedCourier.label}
              adventureEnabled={adventureEnabled}
              steps={steps}
              duration={duration}
              routeVisibility={routeVisibility}
              unlockType={unlockType}
              onEditStage={editReview}
            />
          </View>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          {sessionExpired ? (
            <Link href="/auth" style={styles.back}>Entrar novamente</Link>
          ) : null}
        </ScrollView>
        <View style={styles.footer}>
          <Animated.View
            accessibilityElementsHidden={!showPrimaryAction}
            importantForAccessibility={showPrimaryAction ? 'auto' : 'no-hide-descendants'}
            pointerEvents={showPrimaryAction ? 'auto' : 'none'}
            style={[
              styles.primaryActionSlot,
              {
                height: actionAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 54],
                }),
                opacity: actionAnimation,
              },
            ]}
          >
            <Pressable
              accessibilityElementsHidden={!showPrimaryAction}
              accessibilityRole="button"
              disabled={!showPrimaryAction || submitting}
              onPress={() => {
                if (stage === 5) {
                  void submit()
                } else {
                  advanceStage()
                }
              }}
              style={styles.submitButton}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitText}>
                  {stage === 5 ? 'Enviar carta ✦'
                    : reviewReturnAfter === stage ? 'Voltar à revisão'
                      : stage === 4 ? 'Revisar carta' : 'Continuar'}
                </Text>
              )}
            </Pressable>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  journeyTitle: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 20,
    marginBottom: 12,
  },
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  container: {
    backgroundColor: colors.background,
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  footer: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xl,
    paddingTop: 0,
    paddingBottom: spacing.xs,
  },
  primaryActionSlot: {
    overflow: 'hidden',
    width: '100%',
  },
  back: {
    color: colors.primary,
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
    marginBottom: 24,
    marginTop: 8,
    minHeight: 44,
    textAlignVertical: 'center',
  },
  title: {
    fontFamily: displayFont,
    color: colors.ink,
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 36,
  },
  body: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 20,
    marginTop: 8,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginBottom: 14,
    padding: 16,
  },
  sectionTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 19,
  },
  sectionDescription: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 8,
    marginTop: 4,
  },
  fieldHint: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  clearDraftButton: {
    alignSelf: 'flex-start',
    marginBottom: 12,
    paddingVertical: 6,
  },
  clearDraftText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  successFooter: {
    backgroundColor: colors.background,
    borderTopColor: colors.line,
    borderTopWidth: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  createAnotherButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    justifyContent: 'center',
    minHeight: 54,
    paddingHorizontal: 16,
  },
  createAnotherText: {
    color: colors.surface,
    fontFamily: fontFamilies.bold,
    fontSize: 16,
  },
  error: {
    color: colors.notification,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 16,
  },
  submitButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 16,
  },
  submitText: {
    color: colors.surface,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  successHero: {
    alignItems: 'center',
    backgroundColor: colors.sand,
    borderColor: colors.borderDefault,
    borderRadius: radii.xl,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.lg,
  },
  successHeroCopy: {
    flex: 1,
    minWidth: 0,
  },
  successBadge: {
    alignSelf: 'flex-start',
    color: colors.green,
    fontFamily: fontFamilies.bold,
    fontSize: 13,
  },
  successTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 23,
    lineHeight: 29,
    marginTop: 6,
  },
  successCourier: {
    color: colors.muted,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    marginTop: 5,
  },
  successCourierImage: {
    borderRadius: 40,
    height: 80,
    width: 80,
  },
  successCard: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginBottom: 16,
    padding: 16,
  },
  linkPreview: {
    backgroundColor: '#f7f2ff',
    borderRadius: 12,
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  linkPreviewText: {
    color: '#4b2782',
    fontSize: 15,
    fontWeight: '700',
  },
  linkPreviewRole: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  linkActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  linkPrimaryButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 12,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 8,
  },
  linkPrimaryText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  linkSecondaryButton: {
    alignItems: 'center',
    borderColor: '#d7c6f1',
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 8,
  },
  linkSecondaryText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  copiedText: {
    color: '#24724b',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 10,
  },
  revealLinkButton: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
    marginTop: 4,
  },
  revealLinkText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  shareUrl: {
    color: '#554766',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 4,
  },
  localSaveNote: {
    color: '#24724b',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 4,
    marginTop: 10,
  },
  localSaveError: {
    color: '#b42318',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 4,
    marginTop: 10,
  },
  secondaryButton: {
    alignItems: 'center',
    borderColor: colors.line,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 16,
    padding: 16,
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  backHome: {
    color: colors.primary,
    fontSize: 16,
    marginBottom: 24,
    marginTop: 28,
    textAlign: 'center',
  },
})
