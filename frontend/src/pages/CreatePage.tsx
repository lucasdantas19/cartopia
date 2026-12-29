import { QuickLetterForm } from '../components/delivery/QuickLetterForm'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, createDelivery, fetchRecipientDeliveryOptions, fetchSavedItems, getAuthToken, saveLocation, saveRecipient } from '../services/api'
import type { RecipientDeliveryOptions, SavedLocation, SavedRecipient } from '../domain/account/types'
import { createShareUrl } from '../services/accessToken'
import { copyText } from '../utils/clipboard'
import { CreateDeliveryForm } from '../components/delivery/CreateDeliveryForm'
import { DeliverySummary } from '../components/delivery/DeliverySummary'
import { DeliveryCreationSuccess } from '../components/delivery/DeliveryCreationSuccess'
import { Shell } from '../components/layout/Shell'
import type { AccessRole, CreateDeliveryInput, CreateDeliveryStep, DeliveryMode, DestinationSource, UnlockType } from '../domain/delivery/types'
import { guidedStepForErrors, restoreGuidedStep, restoreLegacyGuidedStep, restoreVersionTwoGuidedStep, restoreVersionThreeGuidedStep } from '../utils/guidedCreation'
import { localDateTimeToIso, splitLocalDateTime, updateLocalDateTimeParts } from '../utils/localDateTimeInput'

interface CreatePageProps {
  onTrack: (publicId: string, token: string, role?: AccessRole) => void
  onHome: () => void
  onPrivacy: () => void
  onAccount: () => void
}

interface CreatedDelivery {
  publicId: string
  recipientUrl: string
  senderUrl: string
  recipientToken: string
  senderToken: string
}

const createdDeliveryStorageKey = 'cartopia.created_delivery'

function toLocalDateTimeInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function readCreatedDelivery(): CreatedDelivery | null {
  if (typeof window === 'undefined') return null

  try {
    const stored = window.sessionStorage.getItem(createdDeliveryStorageKey)
    if (!stored) return null

    const value = JSON.parse(stored) as Partial<CreatedDelivery>
    if (
      typeof value.publicId !== 'string' ||
      typeof value.recipientUrl !== 'string' ||
      typeof value.senderUrl !== 'string' ||
      typeof value.recipientToken !== 'string' ||
      typeof value.senderToken !== 'string'
    ) return null

    return value as CreatedDelivery
  } catch {
    return null
  }
}

const initialArrivalAt = toLocalDateTimeInput(new Date(Date.now() + 60 * 60 * 1000))
const initialArrivalParts = splitLocalDateTime(initialArrivalAt)

const initialForm: CreateDeliveryInput = {
  message: '', sender_name: '', recipient_name: '', origin: '', origin_location: null,
  delivery_mode: 'real', unlock_type: 'none', destination: '', destination_location: null, destination_source: 'specific', arrival_at: initialArrivalAt,
  arrival_date: initialArrivalParts.date, arrival_time: initialArrivalParts.time, courier: 'paper-swallow',
  final_duration_minutes: 30, steps: [], route_visibility: 'full',
}

const draftStorageKey = 'cartopia.delivery_draft'
type CreationMode = 'classic' | 'guided'

interface DeliveryDraft {
  form: CreateDeliveryInput
  adventureEnabled: boolean
  creationMode?: CreationMode
  guidedStep?: number
  guidedVersion?: number
}

function readDeliveryDraft(): DeliveryDraft | null {
  if (typeof window === 'undefined') return null

  try {
    const stored = window.sessionStorage.getItem(draftStorageKey)
    if (!stored) return null

    const value = JSON.parse(stored) as Partial<DeliveryDraft>
    if (!value.form || typeof value.form !== 'object') return null

    const draftForm = value.form
    if (
      typeof draftForm.message !== 'string' ||
      typeof draftForm.recipient_name !== 'string' ||
      typeof draftForm.origin !== 'string' ||
      typeof draftForm.destination !== 'string' ||
      typeof draftForm.final_duration_minutes !== 'number' ||
      typeof draftForm.courier !== 'string' ||
      typeof draftForm.route_visibility !== 'string'
    ) return null

    const savedArrivalParts = splitLocalDateTime(draftForm.arrival_at ?? initialForm.arrival_at)
    const steps = Array.isArray(draftForm.steps)
      ? draftForm.steps.map((step) => {
          const savedParts = splitLocalDateTime(step.arrival_at)
          return {
            ...step,
            arrival_date: step.arrival_date ?? savedParts.date,
            arrival_time: step.arrival_time ?? savedParts.time,
          }
        })
      : []

    return {
      form: {
        ...initialForm,
        ...draftForm,
        arrival_date: draftForm.arrival_date ?? savedArrivalParts.date,
        arrival_time: draftForm.arrival_time ?? savedArrivalParts.time,
        steps,
      },
      adventureEnabled: value.adventureEnabled === true,
      creationMode: value.creationMode === 'guided' ? 'guided' : 'classic',
      guidedStep: value.guidedVersion === 4
        ? restoreGuidedStep(value.guidedStep)
        : value.guidedVersion === 3
          ? restoreVersionThreeGuidedStep(value.guidedStep)
          : value.guidedVersion === 2
            ? restoreVersionTwoGuidedStep(value.guidedStep)
            : restoreLegacyGuidedStep(value.guidedStep),
    }
  } catch {
    return null
  }
}

function hasDeliveryDraft(form: CreateDeliveryInput, adventureEnabled: boolean): boolean {
  return Boolean(
    adventureEnabled ||
    form.message.trim() ||
    form.sender_name?.trim() ||
    form.recipient_name.trim() ||
    form.origin_location ||
    form.destination_location ||
    form.origin.trim() ||
    form.destination.trim() ||
    form.delivery_mode !== 'real' ||
    form.steps?.length,
  )
}

function newStep(): CreateDeliveryStep {
  return {
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `step-${Date.now()}-${Math.random()}`,
    title: '',
    description: '',
    arrival_at: '',
    arrival_date: '',
    arrival_time: '',
  }
}

export function CreatePage({ onTrack, onHome, onPrivacy, onAccount }: CreatePageProps) {
  const [form, setForm] = useState<CreateDeliveryInput>(() => readDeliveryDraft()?.form ?? initialForm)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const [quick, setQuick] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [adventureEnabled, setAdventureEnabled] = useState(() => readDeliveryDraft()?.adventureEnabled ?? false)
  const [creationMode, setCreationMode] = useState<CreationMode>(() => readDeliveryDraft()?.creationMode ?? 'guided')
  const [guidedStep, setGuidedStep] = useState(() => readDeliveryDraft()?.guidedStep ?? 0)
  const [showSummary, setShowSummary] = useState(() => (
    typeof window === 'undefined' || !window.matchMedia('(max-width: 800px)').matches
  ))
  const [created, setCreated] = useState<CreatedDelivery | null>(readCreatedDelivery)
  const [copied, setCopied] = useState<AccessRole | null>(null)
  const [copyError, setCopyError] = useState<AccessRole | null>(null)
  const [draftRecovered, setDraftRecovered] = useState(() => readDeliveryDraft() !== null)
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>([])
  const [savedRecipients, setSavedRecipients] = useState<SavedRecipient[]>([])
  const [recipientOptions, setRecipientOptions] = useState<RecipientDeliveryOptions | null>(null)
  const [saveNewRecipient, setSaveNewRecipient] = useState(false)
  const [saveNewOrigin, setSaveNewOrigin] = useState(false)
  const [saveNewDestination, setSaveNewDestination] = useState(false)
  const submissionLock = useRef(false)

  useEffect(() => {
    if (!getAuthToken()) return
    void fetchSavedItems().then(({ locations, recipients }) => {
      setSavedLocations(locations)
      setSavedRecipients(recipients)
      const defaultLocation = locations.find((location) => location.is_default)
      if (!draftRecovered && !form.origin_location && defaultLocation) {
        updateEndpoint('origin', defaultLocation)
      }
    }).catch(() => undefined)
  }, [draftRecovered, form.origin_location])

  useEffect(() => {
    if (created) {
      window.sessionStorage.setItem(createdDeliveryStorageKey, JSON.stringify(created))
    } else {
      window.sessionStorage.removeItem(createdDeliveryStorageKey)
    }
  }, [created])

  useEffect(() => {
    if (created || !hasDeliveryDraft(form, adventureEnabled)) {
      window.sessionStorage.removeItem(draftStorageKey)
      return
    }

    window.sessionStorage.setItem(draftStorageKey, JSON.stringify({ form, adventureEnabled, creationMode, guidedStep, guidedVersion: 4 } satisfies DeliveryDraft))
  }, [created, form, adventureEnabled, creationMode, guidedStep])

  useEffect(() => {
    const email = form.recipient_email?.trim()
    const needsRouteOptions = creationMode === 'guided'
      ? guidedStep === 3
      : form.destination_source !== 'specific'

    if (!needsRouteOptions || form.delivery_mode !== 'real' || !email || !getAuthToken()) return

    let cancelled = false
    void fetchRecipientDeliveryOptions(email).then(({ data }) => {
      if (!cancelled) setRecipientOptions(data)
    }).catch(() => {
      if (!cancelled) setRecipientOptions(null)
    })

    return () => { cancelled = true }
  }, [creationMode, guidedStep, form.recipient_email, form.delivery_mode, form.destination_source])

  function updateField(field: keyof CreateDeliveryInput, value: string | number) {
    setForm((current) => {
      if (field === 'arrival_date' || field === 'arrival_time') {
        const parts = updateLocalDateTimeParts(
          { date: current.arrival_date ?? '', time: current.arrival_time ?? '' },
          field === 'arrival_date' ? 'date' : 'time',
          String(value),
        )

        return {
          ...current,
          arrival_date: parts.date,
          arrival_time: parts.time,
          arrival_at: parts.value,
        }
      }

      return { ...current, [field]: value }
    })
    setFieldErrors((current) => ({
      ...current,
      [field]: [],
      ...(field === 'arrival_date' || field === 'arrival_time' ? { arrival_at: [] } : {}),
    }))
    setError('')
  }

  function clearDraft() {
    window.sessionStorage.removeItem(draftStorageKey)
    setForm({
      ...initialForm,
      arrival_at: initialArrivalAt,
      arrival_date: initialArrivalParts.date,
      arrival_time: initialArrivalParts.time,
    })
    setAdventureEnabled(false)
    setCreationMode('guided')
    setGuidedStep(0)
    setRecipientOptions(null)
    setFieldErrors({})
    setError('')
    setDraftRecovered(false)
    setSaveNewRecipient(false)
    setSaveNewOrigin(false)
    setSaveNewDestination(false)
    setShowSummary(true)
  }

  function createAnother() {
    clearDraft()
    window.sessionStorage.removeItem(createdDeliveryStorageKey)
    setCreated(null)
    setCopied(null)
    setCopyError(null)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function updateStep(
    index: number,
    field: 'title' | 'description' | 'arrival_at' | 'arrival_date' | 'arrival_time',
    value: string,
  ) {
    setForm((current) => {
      const steps = [...(current.steps ?? [])]
      const step = { ...steps[index], [field]: value }

      if (field === 'arrival_date' || field === 'arrival_time') {
        const parts = updateLocalDateTimeParts(
          { date: step.arrival_date ?? '', time: step.arrival_time ?? '' },
          field === 'arrival_date' ? 'date' : 'time',
          value,
        )
        step.arrival_date = parts.date
        step.arrival_time = parts.time
        step.arrival_at = parts.value
      }

      steps[index] = step
      return { ...current, steps }
    })
    setFieldErrors((current) => ({
      ...current,
      steps: [],
      ...(field === 'arrival_date' || field === 'arrival_time' || field === 'arrival_at'
        ? { [`steps.${index}.arrival_at`]: [] }
        : {}),
    }))
    setError('')
  }

  function updateStepLocation(index: number, location: CreateDeliveryStep['location']) {
    setForm((current) => {
      const steps = [...(current.steps ?? [])]
      steps[index] = { ...steps[index], location }
      return { ...current, steps }
    })
  }

  function updateEndpoint(kind: 'origin' | 'destination', location: { label: string; latitude: number; longitude: number }) {
    setForm((current) => ({ ...current, [kind]: location.label, [`${kind}_location`]: location }))
    setFieldErrors((current) => ({ ...current, [kind]: [], [`${kind}_location`]: [] }))
    setError('')
  }

  function updateDeliveryMode(mode: DeliveryMode) {
    setForm((current) => ({
      ...current,
      delivery_mode: mode,
      ...(mode === 'playful' ? { destination_source: 'specific' as const } : {}),
    }))
    if (mode === 'playful') setRecipientOptions(null)
    setFieldErrors((current) => ({ ...current, origin: [], destination: [], delivery_mode: [] }))
  }

  function updateUnlockType(type: UnlockType) {
    setForm((current) => ({
      ...current,
      unlock_type: type,
      ...(type === 'none' ? { unlock_password: '', unlock_hint: '' } : {}),
    }))
    setFieldErrors((current) => ({ ...current, unlock_type: [], unlock_password: [] }))
  }

  function updateDestinationSource(source: DestinationSource) {
    setForm((current) => ({
      ...current,
      destination_source: source,
      ...(source === 'specific' ? {} : { destination: '', destination_location: null }),
    }))
    setFieldErrors((current) => ({ ...current, destination: [], destination_source: [] }))
  }

  async function checkRecipientOptions(emailOverride?: string) {
    const email = (emailOverride ?? form.recipient_email)?.trim()
    if (!getAuthToken() || !email) {
      setRecipientOptions(null)
      return
    }
    try {
      setRecipientOptions((await fetchRecipientDeliveryOptions(email)).data)
    } catch {
      setRecipientOptions(null)
    }
  }

  function addStep() {
    setForm((current) => ({ ...current, steps: [...(current.steps ?? []), newStep()] }))
  }

  function toggleAdventure(enabled: boolean) {
    setAdventureEnabled(enabled)
    if (enabled && !(form.steps?.length)) {
      setForm((current) => ({ ...current, steps: [] }))
    }
  }

  function removeStep(index: number) {
    setForm((current) => ({ ...current, steps: (current.steps ?? []).filter((_, stepIndex) => stepIndex !== index) }))
  }

  function moveStep(index: number, direction: -1 | 1) {
    setForm((current) => {
      const steps = [...(current.steps ?? [])]
      const targetIndex = index + direction
      if (targetIndex < 0 || targetIndex >= steps.length) return current
      const [step] = steps.splice(index, 1)
      steps.splice(targetIndex, 0, step)
      return { ...current, steps }
    })
  }

  function showCreated(response: Awaited<ReturnType<typeof createDelivery>>) {
    const recipientToken = response.recipient_access_token ?? response.access_token
    setCreated({ publicId: response.data.public_id, recipientUrl: createShareUrl(window.location.origin, response.data.public_id, recipientToken), senderUrl: createShareUrl(window.location.origin, response.data.public_id, response.sender_access_token, 'sender'), recipientToken, senderToken: response.sender_access_token })
    window.scrollTo({ top: 0 })
  }

  async function sendQuick(input: CreateDeliveryInput) {
    if (submissionLock.current) return
    submissionLock.current = true
    setSubmitting(true)
    setError('')
    try {
      showCreated(await createDelivery(input))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Verifique a conexão e tente novamente.')
    } finally {
      submissionLock.current = false
      setSubmitting(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submissionLock.current) return
    submissionLock.current = true
    setError(''); setFieldErrors({})
    if (creationMode === 'guided' && (!form.recipient_name.trim() || !form.message.trim())) {
      setGuidedStep(0)
      setError('Preencha o destinatário e a mensagem antes de enviar.')
      setFieldErrors({
        ...(!form.recipient_name.trim() ? { recipient_name: ['Informe o nome do destinatário.'] } : {}),
        ...(!form.message.trim() ? { message: ['Escreva uma mensagem antes de continuar.'] } : {}),
      })
      submissionLock.current = false
      return
    }
    if (form.delivery_mode === 'playful') {
      if (!form.origin.trim() || !form.destination.trim()) { if (creationMode === 'guided') setGuidedStep(3); setError('Informe a origem e o destino lúdicos para continuar.'); submissionLock.current = false; return }
      if (form.origin.trim() === form.destination.trim()) { if (creationMode === 'guided') setGuidedStep(3); setError('Escolha nomes diferentes para a partida e o destino.'); submissionLock.current = false; return }
    } else {
      if (!form.origin_location || (form.destination_source === 'specific' && !form.destination_location)) { if (creationMode === 'guided') setGuidedStep(3); setError('Escolha a origem e o destino da entrega para continuar.'); submissionLock.current = false; return }
      if (form.destination_source === 'specific' && form.origin_location && form.destination_location && form.origin_location.latitude === form.destination_location.latitude && form.origin_location.longitude === form.destination_location.longitude) { if (creationMode === 'guided') setGuidedStep(3); setError('Escolha localidades diferentes para a partida e o destino.'); submissionLock.current = false; return }
    }
    const arrivalAt = new Date(form.arrival_at ?? '')
    if (!form.arrival_at || Number.isNaN(arrivalAt.getTime()) || arrivalAt.getTime() <= Date.now()) {
      if (creationMode === 'guided') setGuidedStep(4)
      setError('Escolha uma data e hora futuras para a chegada da entrega.')
      setFieldErrors({ arrival_at: ['A chegada deve acontecer no futuro.'] })
      submissionLock.current = false
      return
    }
    if (adventureEnabled && !form.steps?.length) { if (creationMode === 'guided') setGuidedStep(4); setError('Adicione pelo menos uma parada para criar uma aventura.'); submissionLock.current = false; return }
    setSubmitting(true)
    try {
      const {
        steps: _steps,
        legs: _legs,
        arrival_date: _arrivalDate,
        arrival_time: _arrivalTime,
        ...directForm
      } = form
      const input: CreateDeliveryInput = adventureEnabled
        ? {
            ...directForm,
            steps: form.steps?.map((formStep) => {
              const {
                id: _id,
                location,
                arrival_date: _stepArrivalDate,
                arrival_time: _stepArrivalTime,
                ...step
              } = formStep

              return {
                ...step,
                ...(form.delivery_mode === 'real' && location ? { location } : {}),
                title: step.title.trim(),
                description: step.description?.trim() || undefined,
                arrival_at: localDateTimeToIso(step.arrival_at ?? ''),
              }
            }),
          }
        : directForm
      const response = await createDelivery({
        ...input,
        origin: form.origin.trim(),
        destination: form.destination.trim(),
        ...(form.delivery_mode === 'playful' ? { origin_location: null, destination_location: null, destination_source: 'specific' as const } : {}),
        sender_name: form.sender_name?.trim() || undefined,
        ...(adventureEnabled
          ? {
              arrival_at: localDateTimeToIso(form.arrival_at ?? ''),
            }
          : {
              arrival_at: localDateTimeToIso(form.arrival_at ?? ''),
            }),
      })
      if (getAuthToken()) {
        const saveRequests: Promise<unknown>[] = []
        if (saveNewRecipient && form.recipient_name.trim()) {
          saveRequests.push(saveRecipient({ name: form.recipient_name.trim(), email: form.recipient_email?.trim() || undefined }))
        }
        if (saveNewOrigin && form.origin_location) {
          saveRequests.push(saveLocation({ name: form.origin_location.label, label: form.origin_location.label, latitude: form.origin_location.latitude, longitude: form.origin_location.longitude }))
        }
        if (saveNewDestination && form.destination_location) {
          saveRequests.push(saveLocation({ name: form.destination_location.label, label: form.destination_location.label, latitude: form.destination_location.latitude, longitude: form.destination_location.longitude }))
        }
        await Promise.allSettled(saveRequests)
      }
      showCreated(response)
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.status === 429 ? 'Muitas tentativas. Aguarde um pouco e tente criar a entrega novamente.' : caught.message)
        setFieldErrors(caught.fields ?? {})
        if (creationMode === 'guided' && caught.fields) {
          setGuidedStep(guidedStepForErrors(caught.fields))
        }
      }
      else setError('Não foi possível criar a entrega. Verifique sua conexão e tente novamente.')
    } finally { setSubmitting(false); submissionLock.current = false }
  }

  async function copyLink(url: string, role: AccessRole) {
    setCopied(null); setCopyError(null)
    if (await copyText(url, navigator.clipboard)) { setCopied(role); window.setTimeout(() => setCopied(null), 2000); return }
    setCopyError(role)
  }

  if (created) {
    return (
      <Shell eyebrow="A aventura está em andamento" onHome={onHome} onPrivacy={onPrivacy} onAccount={onAccount}>
        <DeliveryCreationSuccess
          created={created}
          copied={copied}
          copyError={copyError}
          onCopy={copyLink}
          onTrack={onTrack}
          onCreateAnother={createAnother}
        />
      </Shell>
    )
  }

  if (quick) {
    return (
      <Shell eyebrow="Carta rápida" onHome={onHome} onPrivacy={onPrivacy} onAccount={onAccount}>
        <QuickLetterForm
          form={form}
          update={updateField}
          photos={form.photos ?? []}
          onPhotosChange={(photos) => setForm((current) => ({ ...current, photos }))}
          busy={submitting}
          send={sendQuick}
          error={error}
          customize={() => {
            setQuick(false)
            setError('')
          }}
        />
      </Shell>
    )
  }

  return (
    <Shell eyebrow="Nova carta" onHome={onHome} onPrivacy={onPrivacy} onAccount={onAccount}>
      <section className={`intro create-intro ${creationMode === 'guided' ? 'guided-intro' : ''}`}>
        {draftRecovered && (
          <div className="draft-restored" role="status">
            <span>Rascunho recuperado desta sessão.</span>
            <button className="text-button" type="button" onClick={clearDraft}>Limpar formulário</button>
          </div>
        )}
        <div className="intro-copy">
          <h1>Prepare sua carta</h1>
          {creationMode === 'classic' && (
            <p className="lead">Escreva a mensagem, escolha o percurso e prepare a surpresa.</p>
          )}
        </div>
      </section>
      {!adventureEnabled && form.unlock_type === 'none' && !form.recipient_email && guidedStep === 0 && (
        <button className="button secondary" type="button" onClick={() => {
          setError('')
          setQuick(true)
          window.scrollTo({ top: 0 })
        }}>
          Carta rápida · em uma tela
        </button>
      )}
      <div className="creation-view-switch">
        <span>{creationMode === 'guided' ? 'Criação por etapas' : 'Formulário completo'}</span>
        <button
          className="text-button"
          type="button"
          onClick={() => setCreationMode(creationMode === 'guided' ? 'classic' : 'guided')}
        >
          {creationMode === 'guided' ? 'Usar formulário completo' : 'Usar criação por etapas'}
        </button>
      </div>
      <div className={`create-layout ${creationMode === 'guided' ? 'guided-layout' : ''} ${showSummary ? '' : 'summary-hidden'}`}>
        <aside className={`create-sidebar ${showSummary ? '' : 'collapsed'}`}>
          <button type="button" className="summary-toggle" aria-controls="creation-summary" onClick={() => setShowSummary((visible) => !visible)} aria-expanded={showSummary}>
            {showSummary ? 'Resumo da carta −' : 'Resumo da carta +'}
          </button>
          <div id="creation-summary" hidden={!showSummary}>
            {showSummary && <DeliverySummary form={{ ...form, steps: adventureEnabled ? form.steps : [] }} adventureEnabled={adventureEnabled} />}
          </div>
        </aside>
        <CreateDeliveryForm
          form={form}
          creationMode={creationMode}
          guidedStep={guidedStep}
          onGuidedStepChange={(step) => {
            setError('')
            setFieldErrors({})
            setGuidedStep(step)
          }}
          adventureEnabled={adventureEnabled}
          error={error}
          fieldErrors={fieldErrors}
          submitting={submitting}
          onSubmit={submit}
          onFieldChange={updateField}
          onPhotosChange={(photos) => setForm((current) => ({ ...current, photos }))}
          onEndpointChange={updateEndpoint}
          onAdventureChange={toggleAdventure}
          onDeliveryModeChange={updateDeliveryMode}
          onUnlockTypeChange={updateUnlockType}
          onStepChange={updateStep}
          onStepLocationChange={updateStepLocation}
          onAddStep={addStep}
          onRemoveStep={removeStep}
          onMoveStep={moveStep}
          savedLocations={savedLocations}
          savedRecipients={savedRecipients}
          recipientOptions={recipientOptions}
          onCheckRecipientOptions={(email) => void checkRecipientOptions(email)}
          onDestinationSourceChange={updateDestinationSource}
          canSaveNewItems={Boolean(getAuthToken())}
          saveNewRecipient={saveNewRecipient}
          onSaveNewRecipientChange={setSaveNewRecipient}
          saveNewOrigin={saveNewOrigin}
          onSaveNewOriginChange={setSaveNewOrigin}
          saveNewDestination={saveNewDestination}
          onSaveNewDestinationChange={setSaveNewDestination}
        />

      </div>
    </Shell>
  )
}
