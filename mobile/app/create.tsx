import { colors, displayFont, fontFamilies, radii, spacing } from '../src/theme'
import { useEffect, useRef, useState } from 'react'
import { deliveryDraftStore } from '../src/deliveryDraft'
import * as Clipboard from 'expo-clipboard'
import { Link, usePreventRemove, useRouter } from 'expo-router'
import {
  ActivityIndicator,
  Animated,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
  type TextInputInstance,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ApiError, createDelivery, fetchRecipientDeliveryOptions, fetchSavedLocations, fetchSavedRecipients, type RecipientDeliveryOptions } from '../src/api'
import { webUrl } from '../src/config'
import { RealLocationPicker } from '../src/components/RealLocationPicker'
import { CreateWizardHeader } from '../src/components/CreateWizardHeader'
import { FormSectionHeader } from '../src/components/FormSectionHeader'
import { SelectedLocationCard } from '../src/components/SelectedLocationCard'
import { ReviewRow, ReviewSection } from '../src/components/ReviewSection'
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

const couriers = [
  {
    code: 'paper-swallow',
    label: 'Andorinha de Papel',
    image: require('../assets/couriers/paper-swallow-icon.png'),
  },
  {
    code: 'postal-cat',
    label: 'Gatinho Carteiro',
    image: require('../assets/couriers/postal-cat-icon.png'),
  },
  {
    code: 'little-dragon',
    label: 'Dragão Mensageiro',
    image: require('../assets/couriers/little-dragon-icon.png'),
  },
]

export default function CreateScreen() {
  const router = useRouter()
  const { session, sessionExpired } = useSession()
  const scrollRef = useRef<ScrollViewInstance>(null)
  const destinationInputRef = useRef<TextInputInstance>(null)
  const fieldOffsets = useRef<Partial<Record<CreateDeliveryField, number>>>({})
  const sectionOffsets = useRef({ recipient: 0, message: 0, route: 0 })
  const [draftReady, setDraftReady] = useState(false)
  const [draftNotice, setDraftNotice] = useState('')
  const draftStopped = useRef(false)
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
  const hasDraft = Boolean(
    senderName || recipientName || recipientEmail || message || origin || destination || deliveryMode !== 'real' ||
    unlockType !== 'none' || unlockPassword ||
    originLocation || destinationLocation || courier !== couriers[0].code || duration !== '30' || adventureEnabled || steps.length > 0,
  )
  useEffect(() => {
    let active = true
    void deliveryDraftStore.read().then((draft) => {
      if (!active || !draft) return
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
      setDraftNotice('Rascunho recuperado neste dispositivo.')
    }).catch(() => {
      if (active) setDraftNotice('Não foi possível recuperar o rascunho.')
    }).finally(() => {
      if (active) setDraftReady(true)
    })
    return () => { active = false }
  }, [])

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

  useEffect(() => {
    if (!draftReady || created || draftStopped.current) return
    const operation = hasDraft
      ? deliveryDraftStore.save({ flowVersion: 3, senderName, recipientName, recipientEmail, message, deliveryMode, unlockType, unlockPassword, origin, destination, originLocation, destinationLocation, destinationSource, courier, duration, stage, adventureEnabled, routeVisibility, steps })
      : deliveryDraftStore.clear()
    void operation.then(() => setDraftNotice(hasDraft ? 'Rascunho salvo neste dispositivo.' : '')).catch(() => {
      setDraftNotice('Não foi possível salvar o rascunho. Mantenha esta tela aberta para não perder o texto.')
    })
  }, [draftReady, created, hasDraft, senderName, recipientName, recipientEmail, message, deliveryMode, unlockType, unlockPassword, origin, destination, originLocation, destinationLocation, destinationSource, courier, duration, stage, adventureEnabled, routeVisibility, steps])

  const disablePrevention = usePreventRemove(hasDraft && !created, ({ repeat }) => {
    Alert.alert(
      'Sair da criação?',
      'Você pode guardar o rascunho neste dispositivo ou descartá-lo.',
      [
        { text: 'Continuar editando', style: 'cancel' },
        {
          text: 'Guardar e sair',
          onPress: () => {
            void deliveryDraftStore.save({ flowVersion: 3, senderName, recipientName, recipientEmail, message, deliveryMode, unlockType, unlockPassword, origin, destination, originLocation, destinationLocation, destinationSource, courier, duration, stage, adventureEnabled, routeVisibility, steps }).then(() => {
              draftStopped.current = true
              disablePrevention()
              repeat()
            }).catch(() => setDraftNotice('Não foi possível salvar. Tente novamente antes de sair.'))
          },
        },
        {
          text: 'Descartar',
          style: 'destructive',
          onPress: () => {
            draftStopped.current = true
            void deliveryDraftStore.clear().then(() => {
              disablePrevention()
              repeat()
            }).catch(() => {
              draftStopped.current = false
              setDraftNotice('Não foi possível descartar o rascunho. Tente novamente.')
            })
          },
        },
      ],
    )
  })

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
    draftStopped.current = true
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
    draftStopped.current = false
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

      draftStopped.current = true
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

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      {mapPickerOpen ? (
        <RealLocationPicker
          kind={mapPickerOpen}
          initialCenter={mapPickerOpen === 'origin' ? originLocation ?? destinationLocation ?? initialMapCenter : mapPickerOpen === 'destination' ? destinationLocation ?? originLocation ?? initialMapCenter : steps[mapPickerStopIndex ?? -1]?.location ?? originLocation ?? initialMapCenter}
          initialLocation={mapPickerOpen === 'origin' ? originLocation : mapPickerOpen === 'destination' ? destinationLocation : steps[mapPickerStopIndex ?? -1]?.location ?? null}
          otherLocation={mapPickerOpen === 'origin' ? destinationLocation : mapPickerOpen === 'destination' ? originLocation : null}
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
            <View
              onLayout={(event) => {
                sectionOffsets.current.recipient = event.nativeEvent.layout.y
              }}
              style={styles.sectionCard}
            >
              <FormSectionHeader first icon="♡" title="Destinatário" />
              <View
                onLayout={(event) => {
                  fieldOffsets.current.recipientName = event.nativeEvent.layout.y
                }}
              >
                <Text style={styles.label}>Nome do destinatário <Text style={styles.requiredField}>*</Text></Text>
                <TextInput
                  accessibilityLabel="Nome do destinatário, obrigatório"
                  maxLength={120}
                  placeholder="Quem vai receber?"
                  value={recipientName}
                  onChangeText={(value) => {
                    setRecipientName(value)
                    clearFieldError('recipientName')
                  }}
                  style={styles.input}
                />
                {fieldErrors.recipientName ? <Text style={styles.fieldError}>{fieldErrors.recipientName}</Text> : null}
                {savedRecipients.length > 0 ? (
                  <View style={styles.savedChoices}>
                    <Text style={styles.fieldHint}>Usar destinatário salvo</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      {savedRecipients.map((recipient) => (
                        <Pressable
                          key={recipient.id}
                          accessibilityRole="button"
                          onPress={() => {
                            setRecipientName(recipient.name)
                            setRecipientEmail(recipient.email ?? '')
                          }}
                          style={styles.savedChoice}
                        >
                          <Text style={styles.savedChoiceText}>{recipient.nickname || recipient.name}</Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}
              </View>
              <View
                onLayout={(event) => {
                  fieldOffsets.current.recipientEmail = event.nativeEvent.layout.y
                }}
              >
                <Text style={styles.label}>E-mail do destinatário <Text style={styles.optional}>(opcional)</Text></Text>
                <Text style={styles.fieldHint}>
                  Ajuda a associar a entrega à conta da pessoa. Você ainda precisará enviar o link após criar.
                </Text>
                <TextInput
                  accessibilityLabel="E-mail do destinatário, opcional"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  maxLength={255}
                  placeholder="nome@exemplo.com"
                  value={recipientEmail}
                  onBlur={() => void checkRecipientOptions()}
                  onChangeText={(value) => {
                    setRecipientEmail(value)
                    setRecipientOptions(null)
                    setDestinationSource('specific')
                    clearFieldError('recipientEmail')
                  }}
                  style={styles.input}
                />
                {(fieldErrors.recipientEmail ?? (recipientEmail.trim() ? currentValidationErrors.recipientEmail : undefined)) ? (
                  <Text style={styles.fieldError}>
                    {fieldErrors.recipientEmail ?? currentValidationErrors.recipientEmail}
                  </Text>
                ) : null}
              </View>
            </View>

            <View
              onLayout={(event) => {
                sectionOffsets.current.message = event.nativeEvent.layout.y
              }}
              style={styles.sectionCard}
            >
              <FormSectionHeader first icon="✉" required title="Mensagem" />
              <View
                onLayout={(event) => {
                  fieldOffsets.current.message = event.nativeEvent.layout.y
                }}
              >
                <TextInput
                  accessibilityLabel="Mensagem da entrega, obrigatória"
                  multiline
                  maxLength={10000}
                  numberOfLines={6}
                  placeholder="Era uma vez uma mensagem..."
                  value={message}
                  onChangeText={(value) => {
                    setMessage(value)
                    clearFieldError('message')
                  }}
                  style={[styles.input, styles.messageInput]}
                  textAlignVertical="top"
                />
                {fieldErrors.message ? <Text style={styles.fieldError}>{fieldErrors.message}</Text> : null}
                <Text style={styles.characterCount}>{message.length}/10.000 caracteres</Text>
              </View>
              <View
                onLayout={(event) => {
                  fieldOffsets.current.senderName = event.nativeEvent.layout.y
                }}
                style={styles.signatureField}
              >
                <Text style={styles.label}>Assinatura <Text style={styles.optional}>(opcional)</Text></Text>
                <TextInput
                  accessibilityLabel="Sua assinatura, opcional"
                  autoComplete="name"
                  maxLength={120}
                  placeholder="Como deseja assinar sua carta?"
                  value={senderName}
                  onChangeText={(value) => {
                    setSenderName(value)
                    clearFieldError('senderName')
                  }}
                  style={styles.input}
                />
                {fieldErrors.senderName ? <Text style={styles.fieldError}>{fieldErrors.senderName}</Text> : null}
              </View>
            </View>

          </View>
          <View style={{ display: stage === 1 ? 'flex' : 'none' }}>
            <View style={styles.sectionCard}>
              <FormSectionHeader first icon="⌖" title="Tipo de local" />
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: deliveryMode === 'real' }}
                onPress={() => {
                setDeliveryMode('real')
                setOrigin(originLocation?.label ?? '')
                setDestination(destinationLocation?.label ?? '')
                  setStage(2)
                }}
                style={[styles.locationTypeCard, styles.realLocationCard, deliveryMode === 'real' ? styles.selectedRealLocationCard : undefined]}
              >
                <View style={styles.locationTypeIcon}>
                  <Text style={styles.realLocationIcon}>⌖</Text>
                </View>
                <View style={styles.locationTypeCopy}>
                  <Text style={styles.locationTypeTitle}>Locais reais</Text>
                  <Text style={styles.locationTypeDescription}>Escolha endereços no mapa.</Text>
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: deliveryMode === 'playful' }}
                onPress={() => {
                setDeliveryMode('playful')
                setDestinationSource('specific')
                setOriginLocation(null)
                setDestinationLocation(null)
                setStage(2)
                }}
                style={[styles.locationTypeCard, styles.playfulLocationCard, deliveryMode === 'playful' ? styles.selectedPlayfulLocationCard : undefined]}
              >
                <View style={styles.locationTypeIcon}>
                  <Text style={styles.playfulLocationIcon}>✦</Text>
                </View>
                <View style={styles.locationTypeCopy}>
                  <Text style={styles.locationTypeTitle}>Locais lúdicos</Text>
                  <Text style={styles.locationTypeDescription}>Invente os lugares da aventura.</Text>
                </View>
              </Pressable>
            </View>
          </View>
          <View style={{ display: [2, 3, 4].includes(stage) ? 'flex' : 'none' }}>
            {stage === 2 ? <Text style={styles.journeyTitle}>Sua jornada</Text> : null}
            <View
              onLayout={(event) => {
                sectionOffsets.current.route = event.nativeEvent.layout.y
              }}
              style={styles.sectionCard}
            >
              {stage === 2 && recipientOptions?.available ? (
                <View style={styles.destinationOptions}>
                  <FormSectionHeader first title="Preferência de destino" />
                  <Pressable style={styles.destinationOption} onPress={() => setDestinationSource('specific')}>
                    <Text style={styles.destinationOptionTitle}>Escolher um lugar específico</Text>
                    <Text style={styles.fieldHint}>Defina o destino desta carta agora.</Text>
                  </Pressable>
                  {recipientOptions.recipient_default_available ? (
                    <Pressable style={styles.destinationOption} onPress={() => setDestinationSource('recipient_default')}>
                      <Text style={styles.destinationOptionTitle}>Endereço padrão do destinatário</Text>
                      <Text style={styles.fieldHint}>O endereço fica protegido e é resolvido pela conta.</Text>
                    </Pressable>
                  ) : null}
                  {recipientOptions.contact_preference_available ? (
                    <Pressable style={styles.destinationOption} onPress={() => setDestinationSource('contact_preference')}>
                      <Text style={styles.destinationOptionTitle}>Preferência salva para você</Text>
                      <Text style={styles.fieldHint}>Usar a configuração deixada para seu contato.</Text>
                    </Pressable>
                  ) : null}
                  <Text style={styles.fieldHint}>Opção selecionada: {destinationSource === 'specific' ? 'lugar específico' : destinationSource === 'recipient_default' ? 'endereço padrão' : 'preferência salva'}</Text>
                </View>
              ) : null}
              <View style={{ display: stage === 3 ? 'flex' : 'none' }}>
              <FormSectionHeader first title="Entregador" />
              <View style={styles.courierOptions}>
                {couriers.map((item) => (
                  <Pressable
                    accessibilityLabel={item.label}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: courier === item.code }}
                    key={item.code}
                    onPress={() => setCourier(item.code)}
                    style={[
                      styles.courierOption,
                      courier === item.code ? styles.selectedCourierOption : undefined,
                    ]}
                  >
                    <View
                      style={[
                        styles.courierImageRing,
                        courier === item.code ? styles.selectedCourierImageRing : undefined,
                      ]}
                    >
                      <Image
                        accessible={false}
                        source={item.image}
                        style={styles.courierImage}
                      />
                      {courier === item.code ? (
                        <View accessibilityElementsHidden style={styles.courierCheck}>
                          <Text style={styles.courierCheckText}>✓</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.courierLabel,
                        courier === item.code ? styles.selectedCourierLabel : undefined,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              </View>
              <View style={{ display: stage === 2 ? 'flex' : 'none' }}>
              <View
                onLayout={(event) => {
                  fieldOffsets.current.origin = event.nativeEvent.layout.y
                }}
              >
                <FormSectionHeader first icon="⌖" required title="Origem" />
                {deliveryMode === 'playful' ? (
                  <>
                    <TextInput
                      accessibilityLabel="Origem lúdica"
                      maxLength={160}
                      onSubmitEditing={confirmPlayfulOrigin}
                      onChangeText={(value) => {
                        setOrigin(value)
                        clearFieldError('origin')
                      }}
                      placeholder="Ex.: Narnia"
                      returnKeyType="next"
                      style={styles.input}
                      value={origin}
                    />
                    <Animated.View
                      pointerEvents={showOriginConfirmation ? 'auto' : 'none'}
                      style={[
                        styles.originConfirmationSlot,
                        {
                          height: originConfirmationAnimation.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 48],
                          }),
                          opacity: originConfirmationAnimation,
                        },
                      ]}
                    >
                      <Pressable
                        accessibilityElementsHidden={!showOriginConfirmation}
                        accessibilityRole="button"
                        importantForAccessibility={showOriginConfirmation ? 'auto' : 'no-hide-descendants'}
                        onPress={confirmPlayfulOrigin}
                        style={styles.confirmPlayfulOrigin}
                      >
                        <Text style={styles.confirmPlayfulOriginText}>Confirmar partida e escolher destino</Text>
                      </Pressable>
                    </Animated.View>
                  </>
                ) : showOriginCard && originLocation ? (
                  <SelectedLocationCard
                    endpoint="origem"
                    label={savedOrigin?.name || originLocation.label}
                    details={savedOrigin?.label || originLocation.label}
                    onChange={() => {
                      setEditingOrigin(true)
                      setMapPickerOpen('origin')
                    }}
                  />
                ) : <>
                  <Text style={styles.fieldHint}>Escolha no mapa de onde a carta vai partir.</Text>
                  {savedLocations.length > 0 ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.savedLocations}>
                      {savedLocations.map((location) => (
                        <Pressable
                          key={location.id}
                          accessibilityRole="button"
                          onPress={() => {
                            setOrigin(location.label)
                            setOriginLocation({ label: location.label, latitude: location.latitude, longitude: location.longitude })
                            clearFieldError('origin')
                            setEditingOrigin(false)
                          }}
                          style={styles.savedChoice}
                        >
                          <Text style={styles.savedChoiceText}>{location.name}</Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setMapPickerOpen('origin')}
                    style={styles.mapChoice}
                  >
                    <Text style={styles.mapChoiceIcon}>⌖</Text>
                    <View style={styles.locationChoiceText}>
                      <Text style={styles.locationChoiceName}>Escolher origem no mapa</Text>
                      <Text style={styles.locationChoiceDescription}>Pesquise um endereço ou marque um ponto.</Text>
                    </View>
                    <Text style={styles.mapChoiceArrow}>›</Text>
                  </Pressable>
                  {editingOrigin && originLocation ? (
                    <View style={styles.locationEditActions}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setEditingOrigin(false)}
                        style={styles.locationEditAction}
                      >
                        <Text style={styles.locationEditText}>Manter seleção</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setOrigin('')
                          setOriginLocation(null)
                          setEditingOrigin(false)
                          clearFieldError('origin')
                        }}
                        style={styles.locationEditAction}
                      >
                        <Text style={styles.locationRemoveText}>Remover</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </>}
                {fieldErrors.origin ? <Text style={styles.fieldError}>{fieldErrors.origin}</Text> : null}
              </View>
              </View>
              <View style={{ display: stage === 2 ? 'flex' : 'none' }}>
              <View
                onLayout={(event) => {
                  fieldOffsets.current.destination = event.nativeEvent.layout.y
                }}
                style={styles.destinationSection}
              >
                <FormSectionHeader
                  first
                  icon="⌖"
                  required={deliveryMode === 'playful' || destinationSource === 'specific'}
                  title="Destino"
                />
                {deliveryMode === 'playful' ? (
                  <TextInput
                    accessibilityLabel="Destino lúdico"
                    maxLength={160}
                    onChangeText={(value) => {
                      setDestination(value)
                      clearFieldError('destination')
                    }}
                    placeholder="Ex.: O seu coração"
                    ref={destinationInputRef}
                    style={styles.input}
                    value={destination}
                  />
                ) : showDestinationCard && destinationSource === 'specific' && destinationLocation ? (
                  <SelectedLocationCard
                    endpoint="destino"
                    label={savedDestination?.name || destinationLocation.label}
                    details={savedDestination?.label || destinationLocation.label}
                    onChange={() => {
                      setEditingDestination(true)
                      setMapPickerOpen('destination')
                    }}
                  />
                ) : <>
                <Text style={styles.fieldHint}>{destinationSource === 'specific' ? 'Escolha no mapa onde a carta vai chegar.' : 'O destino protegido será resolvido pela conta do destinatário.'}</Text>
                {destinationSource === 'specific' && savedLocations.length > 0 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.savedLocations}>
                    {savedLocations.map((location) => (
                      <Pressable
                        key={location.id}
                        accessibilityRole="button"
                        onPress={() => {
                          setDestination(location.label)
                          setDestinationLocation({ label: location.label, latitude: location.latitude, longitude: location.longitude })
                          setEditingDestination(false)
                          clearFieldError('destination')
                        }}
                        style={styles.savedChoice}
                      >
                        <Text style={styles.savedChoiceText}>{location.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}
                {destinationSource === 'specific' ? <Pressable
                  accessibilityRole="button"
                  onPress={() => setMapPickerOpen('destination')}
                  style={styles.mapChoice}
                >
                  <Text style={styles.mapChoiceIcon}>⌖</Text>
                  <View style={styles.locationChoiceText}>
                    <Text style={styles.locationChoiceName}>
                      Escolher destino no mapa
                    </Text>
                    <Text style={styles.locationChoiceDescription}>
                      Pesquise um endereço ou marque um ponto.
                    </Text>
                  </View>
                  <Text style={styles.mapChoiceArrow}>›</Text>
                </Pressable> : null}
                {editingDestination && destinationLocation && destinationSource === 'specific' ? (
                  <View style={styles.locationEditActions}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setEditingDestination(false)}
                      style={styles.locationEditAction}
                    >
                      <Text style={styles.locationEditText}>Manter seleção</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setDestination('')
                        setDestinationLocation(null)
                        setEditingDestination(false)
                        clearFieldError('destination')
                      }}
                      style={styles.locationEditAction}
                    >
                      <Text style={styles.locationRemoveText}>Remover</Text>
                    </Pressable>
                  </View>
                ) : null}
                </>}
                {(fieldErrors.destination ?? (destination.trim() ? currentValidationErrors.destination : undefined)) ? (
                  <Text style={styles.fieldError}>
                    {fieldErrors.destination ?? currentValidationErrors.destination}
                  </Text>
                ) : null}
              </View>
              </View>
              <View style={{ display: stage === 3 ? 'flex' : 'none' }}>
              <View
                onLayout={(event) => {
                  fieldOffsets.current.duration = event.nativeEvent.layout.y
                }}
              >
                <FormSectionHeader icon="◷" required title="Tempo de entrega" />
                <Text style={styles.fieldHint}>
                  A carta chegará ao destino após esse tempo. Escolha entre 1 minuto e 24 horas.
                </Text>
                <View style={styles.durationPresets}>
                  {['15', '60', '1440'].map((minutes) => (
                    <Pressable
                      key={minutes}
                      accessibilityRole="button"
                      accessibilityState={{ selected: duration === minutes }}
                      onPress={() => {
                        setDuration(minutes)
                        clearFieldError('duration')
                      }}
                      style={styles.durationPreset}
                    >
                      <Text>{minutes === '15' ? '15 min' : minutes === '60' ? '1 hora' : '24 horas'}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.durationRow}>
                  <TextInput
                    accessibilityLabel="Duração da viagem em minutos"
                    keyboardType="number-pad"
                    maxLength={4}
                    value={duration}
                    onChangeText={(value) => {
                      setDuration(value)
                      clearFieldError('duration')
                    }}
                    style={[styles.input, styles.durationInput]}
                  />
                  <Text style={styles.durationUnit}>minutos</Text>
                </View>
                {(fieldErrors.duration ?? (duration.trim() ? currentValidationErrors.duration : undefined)) ? (
                  <Text style={styles.fieldError}>
                    {fieldErrors.duration ?? currentValidationErrors.duration}
                  </Text>
                ) : null}
              </View>
              </View>
              <View style={styles.adventureSection}>
                {stage === 3 ? (
                  <>
                    <FormSectionHeader title="Modalidade de entrega" />
                    <Text style={styles.fieldHint}>
                      Adicione momentos especiais ao caminho. A duração de cada parada é contada a partir da etapa anterior.
                    </Text>
                  </>
                ) : null}
                <View style={[styles.destinationOptions, { display: stage === 3 ? 'flex' : 'none' }]}>
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: !adventureEnabled }}
                    onPress={() => setAdventureEnabled(false)}
                    style={[styles.destinationOption, !adventureEnabled ? styles.selectedLocationMode : undefined]}
                  >
                    <Text style={styles.destinationOptionTitle}>Entrega direta</Text>
                    <Text style={styles.fieldHint}>Uma viagem simples entre origem e destino.</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: adventureEnabled }}
                    onPress={() => setAdventureEnabled(true)}
                    style={[styles.destinationOption, adventureEnabled ? styles.selectedLocationMode : undefined]}
                  >
                    <Text style={styles.destinationOptionTitle}>Criar uma aventura</Text>
                    <Text style={styles.fieldHint}>Revele a rota aos poucos, com paradas e descrições.</Text>
                  </Pressable>
                </View>
                {adventureEnabled && stage === 3 ? (
                  <>
                    <FormSectionHeader icon="✧" title="Configurações da aventura" />
                    <Text style={styles.label}>Visibilidade da rota</Text>
                    <View style={styles.destinationOptions}>
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ checked: routeVisibility === 'full' }}
                        onPress={() => setRouteVisibility('full')}
                        style={[styles.destinationOption, routeVisibility === 'full' ? styles.selectedLocationMode : undefined]}
                      >
                        <Text style={styles.destinationOptionTitle}>Rota completa</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ checked: routeVisibility === 'progressive' }}
                        onPress={() => setRouteVisibility('progressive')}
                        style={[styles.destinationOption, routeVisibility === 'progressive' ? styles.selectedLocationMode : undefined]}
                      >
                        <Text style={styles.destinationOptionTitle}>Revelação progressiva</Text>
                      </Pressable>
                    </View>
                    <FormSectionHeader required title="Paradas" />
                    {steps.map((step, index) => (
                      <View key={`${index}-${step.title}`} style={styles.stepCard}>
                        <Text style={styles.stepNumber}>PARADA {index + 1}</Text>
                        <Pressable accessibilityRole="button" onPress={() => {
                          setMapPickerStopIndex(index)
                          setMapPickerOpen('stop')
                        }} style={styles.mapChoice}>
                          <View style={styles.locationChoiceText}>
                            <Text style={styles.locationChoiceName}>{step.location?.label ?? 'Adicionar local da parada'}</Text>
                            <Text style={styles.locationChoiceDescription}>Selecionar no mapa</Text>
                          </View>
                          <Text style={styles.mapChoiceArrow}>›</Text>
                        </Pressable>
                        <Text style={styles.label}>Título da parada <Text style={styles.requiredField}>*</Text></Text>
                        <TextInput
                          accessibilityLabel={`Título da parada ${index + 1}`}
                          maxLength={120}
                          onChangeText={(value) => setSteps((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, title: value } : item))}
                          placeholder="Título da parada"
                          style={styles.input}
                          value={step.title}
                        />
                        <Text style={styles.label}>Descrição <Text style={styles.optional}>(opcional)</Text></Text>
                        <TextInput
                          accessibilityLabel={`Descrição da parada ${index + 1}`}
                          maxLength={500}
                          multiline
                          onChangeText={(value) => setSteps((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, description: value } : item))}
                          placeholder="O que acontece neste momento?"
                          style={[styles.input, styles.stepDescription]}
                          value={step.description ?? ''}
                        />
                        <Text style={styles.label}>Tempo até a próxima parada <Text style={styles.requiredField}>*</Text></Text>
                        <View style={styles.durationRow}>
                          <TextInput
                            accessibilityLabel={`Duração da parada ${index + 1} em minutos`}
                            keyboardType="number-pad"
                            maxLength={4}
                            onChangeText={(value) => setSteps((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, duration_minutes: Number(value.replace(/\D/g, '')) || 0 } : item))}
                            style={[styles.input, styles.durationInput]}
                            value={step.duration_minutes ? String(step.duration_minutes) : ''}
                          />
                          <Text style={styles.durationUnit}>minutos</Text>
                        </View>
                        <Pressable onPress={() => setSteps((current) => current.filter((_, itemIndex) => itemIndex !== index))} style={styles.removeStepButton}>
                          <Text style={styles.removeStepText}>Remover parada</Text>
                        </Pressable>
                      </View>
                    ))}
                    <Pressable
                      accessibilityRole="button"
                      disabled={steps.length >= 12}
                      onPress={() => setSteps((current) => [...current, { title: '', description: '', duration_minutes: 15 }])}
                      style={styles.addStepButton}
                    >
                      <Text style={styles.addStepText}>+ Adicionar parada</Text>
                    </Pressable>
                    {adventureValidationError ? (
                      <Text accessibilityRole="alert" style={styles.fieldError}>
                        {adventureValidationError}
                      </Text>
                    ) : null}
                  </>
                ) : null}
              </View>
              <View style={[styles.challengeSection, { display: stage === 4 ? 'flex' : 'none' }]}>
                <FormSectionHeader first icon="✉" title="Forma de abertura" />
                <Text style={styles.fieldHint}>Você pode pedir uma senha antes de revelar a mensagem.</Text>
                <View style={styles.destinationOptions}>
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: unlockType === 'none' }}
                    onPress={() => setUnlockType('none')}
                    style={[styles.destinationOption, unlockType === 'none' ? styles.selectedLocationMode : undefined]}
                  >
                    <Text style={styles.destinationOptionTitle}>Abrir normalmente</Text>
                    <Text style={styles.fieldHint}>Revela a carta assim que ela chegar.</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: unlockType === 'password' }}
                    onPress={() => setUnlockType('password')}
                    style={[styles.destinationOption, unlockType === 'password' ? styles.selectedLocationMode : undefined]}
                  >
                    <Text style={styles.destinationOptionTitle}>Proteger com senha</Text>
                    <Text style={styles.fieldHint}>Compartilhe a senha com o destinatário.</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: unlockType === 'hangman' }}
                    onPress={() => setUnlockType('hangman')}
                    style={[styles.destinationOption, unlockType === 'hangman' ? styles.selectedLocationMode : undefined]}
                  >
                    <Text style={styles.destinationOptionTitle}>Jogo da forca</Text>
                    <Text style={styles.fieldHint}>O destinatário descobre uma palavra letra por letra.</Text>
                  </Pressable>
                </View>
                {unlockType !== 'none' ? (
                  <FormSectionHeader required={unlockType === 'password'} title="Condições de desbloqueio" />
                ) : null}
                {unlockType === 'password' ? (
                  <TextInput
                    accessibilityLabel="Senha da carta"
                    autoCapitalize="none"
                    maxLength={120}
                    onChangeText={(value) => {
                      setUnlockPassword(value)
                      clearFieldError('unlockPassword')
                    }}
                    placeholder="Digite a senha"
                    secureTextEntry
                    style={styles.input}
                    value={unlockPassword}
                  />
                ) : null}
                {unlockType === 'hangman' ? (
                  <TextInput
                    accessibilityLabel="Palavra secreta da forca"
                    maxLength={120}
                    onChangeText={(value) => {
                      setUnlockPassword(value)
                      clearFieldError('unlockPassword')
                    }}
                    placeholder="Ex.: Nárnia"
                    style={styles.input}
                    value={unlockPassword}
                  />
                ) : null}
                {fieldErrors.unlockPassword ? <Text style={styles.fieldError}>{fieldErrors.unlockPassword}</Text> : null}
              </View>
            </View>

          </View>
          <View style={{ display: stage === 5 ? 'flex' : 'none' }}>
            <Text style={styles.reviewTitle}>Revise sua carta</Text>
            <Text style={styles.reviewIntro}>
              Confira os detalhes antes de enviar. Você pode editar cada etapa abaixo.
            </Text>

            <ReviewSection title="Carta" onEdit={() => editReview(0)}>
              <ReviewRow label="Destinatário" value={recipientName.trim() || 'Não informado'} />
              <ReviewRow label="E-mail do destinatário" value={recipientEmail.trim() || 'Não informado'} />
              <ReviewRow label="Mensagem" value={message.trim() || 'Não informada'} />
              <ReviewRow label="Assinatura" value={senderName.trim() || 'Sem assinatura'} />
            </ReviewSection>

            <ReviewSection title="Percurso" onEdit={() => editReview(1, 2)}>
              <ReviewRow label="Tipo de local" value={deliveryMode === 'real' ? 'Locais reais' : 'Locais lúdicos'} />
              <ReviewRow label="Origem" value={origin || 'Não escolhida'} />
              <ReviewRow
                label="Destino"
                value={destinationSource === 'recipient_default'
                  ? 'Endereço protegido do destinatário'
                  : destinationSource === 'contact_preference'
                    ? 'Preferência protegida do destinatário'
                    : destination || 'Não escolhido'}
              />
            </ReviewSection>

            <ReviewSection title="Entrega" onEdit={() => editReview(3)}>
              <ReviewRow label="Entregador" value={selectedCourier.label} />
              <ReviewRow label="Modalidade" value={adventureEnabled ? 'Aventura com paradas' : 'Entrega direta'} />
              <ReviewRow
                label="Duração total"
                value={`${adventureEnabled ? steps.reduce((total, step) => total + step.duration_minutes, 30) : Number(duration)} minutos`}
              />
              {adventureEnabled ? (
                <>
                  <ReviewRow
                    label="Visibilidade"
                    value={routeVisibility === 'progressive' ? 'Revelação progressiva' : 'Rota completa'}
                  />
                  {steps.map((step, index) => (
                    <View key={index} style={styles.reviewStop}>
                      <Text style={styles.reviewStopTitle}>Parada {index + 1}</Text>
                      <ReviewRow label="Título" value={step.title || 'Sem título'} />
                      {step.description?.trim() ? <ReviewRow label="Descrição" value={step.description} /> : null}
                      {step.location ? <ReviewRow label="Local" value={step.location.label} /> : null}
                      <ReviewRow label="Tempo até a parada" value={`${step.duration_minutes} minutos`} />
                    </View>
                  ))}
                  <ReviewRow label="Trecho final" value="30 minutos" />
                </>
              ) : null}
              {Number(duration) > 0 && !adventureEnabled ? (
                <ReviewRow
                  label="Chegada estimada se enviar agora"
                  value={new Date(Date.now() + Number(duration) * 60000).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                />
              ) : null}
            </ReviewSection>

            <ReviewSection title="Abertura" onEdit={() => editReview(4)}>
              <ReviewRow
                label="Forma de abertura"
                value={unlockType === 'none' ? 'Sem proteção' : unlockType === 'password' ? 'Protegida por senha' : 'Jogo da forca'}
              />
              {unlockType !== 'none' ? <ReviewRow label="Proteção" value="Definida" /> : null}
            </ReviewSection>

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
  locationTypeCard: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.md, borderWidth: 1.5, flexDirection: 'row', marginTop: 12, minHeight: 82, padding: 14 },
  realLocationCard: { borderColor: colors.line },
  playfulLocationCard: { borderColor: colors.line },
  selectedRealLocationCard: { backgroundColor: colors.sand, borderColor: colors.primary, borderWidth: 2 },
  selectedPlayfulLocationCard: { backgroundColor: colors.coralTint, borderColor: colors.coral, borderWidth: 2 },
  locationTypeIcon: { alignItems: 'center', backgroundColor: colors.sand, borderRadius: radii.md, height: 44, justifyContent: 'center', marginRight: 12, width: 44 },
  realLocationIcon: { color: colors.primary, fontSize: 26, fontWeight: '700' },
  playfulLocationIcon: { color: colors.coral, fontSize: 22, fontWeight: '800' },
  locationTypeCopy: { flex: 1 },
  locationTypeTitle: { color: colors.primaryDark, fontFamily: fontFamilies.bold, fontSize: 17, marginBottom: 4 },
  locationTypeDescription: { color: colors.muted, fontFamily: fontFamilies.regular, fontSize: 13, lineHeight: 18 },
  durationPresets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  journeyTitle: { color: colors.primaryDark, fontFamily: fontFamilies.bold, fontSize: 20, marginBottom: 12 },
  destinationSection: { marginTop: spacing.md },
  durationPreset: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: radii.md, backgroundColor: colors.sand },
  safeArea: { backgroundColor: colors.background, flex: 1 },
  keyboardView: { flex: 1 },
  scrollView: { flex: 1 },
  container: { backgroundColor: colors.background, flexGrow: 1, paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  footer: { backgroundColor: colors.background, paddingHorizontal: spacing.xl, paddingTop: 0, paddingBottom: spacing.xs },
  primaryActionSlot: { overflow: 'hidden', width: '100%' },
  back: { color: colors.primary, fontFamily: fontFamilies.semiBold, fontSize: 14, marginBottom: 24, marginTop: 8, minHeight: 44, textAlignVertical: 'center' },
  eyebrow: { color: colors.primary, fontFamily: fontFamilies.bold, fontSize: 11, letterSpacing: 1.4, marginBottom: 8 },
  title: { fontFamily: displayFont, color: colors.ink, fontSize: 28, fontWeight: '800', lineHeight: 36 },
  body: { color: colors.muted, fontFamily: fontFamilies.regular, fontSize: 14, lineHeight: 21, marginBottom: 20, marginTop: 8 },
  sectionCard: { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg, borderWidth: 1, marginBottom: 14, padding: 16 },
  sectionTitle: { color: colors.ink, fontFamily: fontFamilies.bold, fontSize: 19 },
  sectionDescription: { color: colors.muted, fontFamily: fontFamilies.regular, fontSize: 13, lineHeight: 19, marginBottom: 8, marginTop: 4 },
  label: { color: colors.ink, fontFamily: fontFamilies.semiBold, fontSize: 13, marginBottom: 8, marginTop: 14 },
  optional: { color: '#8a8193', fontWeight: '400' },
  requiredField: { color: colors.primary, fontFamily: fontFamilies.bold, fontSize: 14 },
  fieldHint: { color: colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 10 },
  savedChoices: { marginTop: 10 },
  savedLocations: { marginBottom: 8, marginTop: 10 },
  savedChoice: { backgroundColor: '#f0eafa', borderColor: colors.line, borderRadius: 10, borderWidth: 1, justifyContent: 'center', marginRight: 8, minHeight: 42, paddingHorizontal: 12 },
  savedChoiceText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  locationEditActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  locationEditAction: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 4,
  },
  locationEditText: { color: colors.primary, fontFamily: fontFamilies.semiBold, fontSize: 14 },
  locationRemoveText: { color: colors.notification, fontFamily: fontFamilies.semiBold, fontSize: 14 },
  fieldError: { color: colors.notification, fontFamily: fontFamilies.regular, fontSize: 12, lineHeight: 18, marginTop: 7 },
  input: { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.md, borderWidth: 1, color: colors.ink, fontFamily: fontFamilies.regular, fontSize: 15, minHeight: 48, paddingHorizontal: 13, paddingVertical: 11 },
  messageInput: { minHeight: 130 },
  characterCount: { color: '#8a8193', fontSize: 14, marginTop: 8, textAlign: 'right' },
  signatureField: { borderTopColor: colors.line, borderTopWidth: 1, marginTop: 12 },
  courierOptions: { flexDirection: 'row', gap: 8 },
  clearDraftButton: { alignSelf: 'flex-start', marginBottom: 12, paddingVertical: 6 },
  clearDraftText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  destinationOptions: { marginTop: 12 },
  destinationOption: { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.md, borderWidth: 1, marginTop: 8, padding: 12 },
  selectedLocationMode: { borderColor: colors.primary, borderWidth: 2 },
  challengeSection: { marginTop: 0 },
  adventureSection: { marginTop: 0 },
  stepCard: { backgroundColor: colors.sand, borderColor: colors.line, borderRadius: radii.md, borderWidth: 1, marginTop: 12, padding: 12 },
  stepNumber: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 4 },
  stepDescription: { minHeight: 76, marginTop: 10, textAlignVertical: 'top' },
  addStepButton: { alignItems: 'center', borderColor: colors.primary, borderRadius: 12, borderWidth: 1, justifyContent: 'center', marginTop: 12, minHeight: 46 },
  addStepText: { color: colors.primary, fontSize: 14, fontWeight: '800' },
  removeStepButton: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 40, marginTop: 4 },
  removeStepText: { color: '#b42318', fontSize: 13, fontWeight: '700' },
  destinationOptionTitle: { color: colors.ink, fontSize: 14, fontWeight: '800', marginBottom: 3 },
  confirmPlayfulOrigin: { alignSelf: 'flex-start', marginTop: 8, minHeight: 40, justifyContent: 'center' },
  originConfirmationSlot: { overflow: 'hidden' },
  confirmPlayfulOriginText: { color: colors.primary, fontSize: 14, fontWeight: '800' },
  courierOption: { alignItems: 'center', borderColor: colors.line, borderRadius: 16, borderWidth: 1, flex: 1, minWidth: 0, paddingHorizontal: 4, paddingVertical: 10 },
  selectedCourierOption: { backgroundColor: colors.sand, borderColor: colors.primary },
  courierImageRing: { alignItems: 'center', borderColor: 'transparent', borderRadius: 32, borderWidth: 3, height: 64, justifyContent: 'center', position: 'relative', width: 64 },
  selectedCourierImageRing: { borderColor: colors.primary },
  courierImage: { borderRadius: 29, height: 58, width: 58 },
  courierLabel: { color: colors.muted, fontSize: 14, fontWeight: '700', lineHeight: 16, marginTop: 8, textAlign: 'center' },
  selectedCourierLabel: { color: '#4b2782' },
  courierCheck: { alignItems: 'center', backgroundColor: colors.primary, borderColor: colors.surface, borderRadius: 12, borderWidth: 2, height: 22, justifyContent: 'center', position: 'absolute', right: -3, top: -3, width: 22 },
  courierCheckText: { color: colors.surface, fontSize: 12, fontWeight: '800', lineHeight: 16 },
  mapChoice: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.md, borderWidth: 1, flexDirection: 'row', minHeight: 76, marginTop: 10, padding: 14 },
  selectedMapChoice: { backgroundColor: colors.sand, borderColor: colors.primary },
  mapChoiceIcon: { color: colors.primary, fontSize: 28, marginRight: 12 },
  locationChoiceText: { flex: 1, paddingRight: 10 },
  locationChoiceName: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  locationChoiceDescription: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  mapChoiceArrow: { color: colors.primary, fontSize: 28 },
  durationRow: { alignItems: 'center', flexDirection: 'row' },
  durationInput: { flex: 1 },
  durationUnit: { color: colors.muted, fontSize: 15, marginLeft: 12 },
  reviewTitle: { color: colors.ink, fontFamily: fontFamilies.bold, fontSize: 26 },
  reviewIntro: { color: colors.muted, fontFamily: fontFamilies.regular, fontSize: 14, lineHeight: 21, marginBottom: 16, marginTop: 4 },
  reviewStop: { backgroundColor: colors.sand, borderRadius: radii.md, marginTop: 12, padding: 12 },
  reviewStopTitle: { color: colors.primaryDark, fontFamily: fontFamilies.bold, fontSize: 15 },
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
  createAnotherText: { color: colors.surface, fontFamily: fontFamilies.bold, fontSize: 16 },
  error: { color: colors.notification, fontFamily: fontFamilies.regular, fontSize: 14, lineHeight: 21, marginTop: 16 },
  submitButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radii.md, justifyContent: 'center', minHeight: 50, paddingHorizontal: 16 },
  submitText: { color: colors.surface, fontFamily: fontFamilies.bold, fontSize: 14 },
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
  successHeroCopy: { flex: 1, minWidth: 0 },
  successBadge: { alignSelf: 'flex-start', color: colors.green, fontFamily: fontFamilies.bold, fontSize: 13 },
  successTitle: { color: colors.ink, fontFamily: fontFamilies.bold, fontSize: 23, lineHeight: 29, marginTop: 6 },
  successCourier: { color: colors.muted, fontFamily: fontFamilies.semiBold, fontSize: 13, marginTop: 5 },
  successCourierImage: { borderRadius: 40, height: 80, width: 80 },
  successCard: { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg, borderWidth: 1, marginBottom: 16, padding: 16 },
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
  secondaryButton: { alignItems: 'center', borderColor: colors.line, borderRadius: 12, borderWidth: 1, marginTop: 16, padding: 16 },
  secondaryButtonText: { color: colors.primary, fontSize: 16, fontWeight: '700' },
  backHome: { color: colors.primary, fontSize: 16, marginBottom: 24, marginTop: 28, textAlign: 'center' },
})
