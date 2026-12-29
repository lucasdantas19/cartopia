import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { DeliverySummary } from './DeliverySummary'
import { SavedRecipientPicker } from './SavedRecipientPicker'
import { FieldError } from './FieldError'
import { handleCourierImageError } from './courierImage'
import { LocationPicker } from './LocationPicker'
import { EndpointLocationField } from './EndpointLocationField'
import { JourneyPreview } from './JourneyPreview'
import { useCouriers } from '../../domain/delivery/CourierCatalog'
import { ImageAttachments } from './ImageAttachments'
import { JourneyChoiceCard } from './JourneyChoiceCard'
import { DateTimeFields } from './DateTimeFields'
import type { LetterPhoto } from './ImageAttachments'
import { locations } from '../../domain/delivery/locations'
import type { CreateDeliveryInput, CreateDeliveryStep, DestinationSource } from '../../domain/delivery/types'
import type { RecipientDeliveryOptions, SavedLocation, SavedRecipient } from '../../domain/account/types'
import { toggleFormSection, type FormSectionState } from '../../utils/formSections'
import { formatJourneyMinutes, guidedCreationStages } from '../../utils/guidedCreation'
import { splitLocalDateTime } from '../../utils/localDateTimeInput'

interface CreateDeliveryFormProps {
  form: CreateDeliveryInput
  creationMode: 'classic' | 'guided'
  guidedStep: number
  onGuidedStepChange: (step: number) => void
  adventureEnabled: boolean
  error: string
  fieldErrors: Record<string, string[]>
  submitting: boolean
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onFieldChange: (field: keyof CreateDeliveryInput, value: string | number) => void
  onPhotosChange: (photos: LetterPhoto[]) => void
  onEndpointChange: (kind: 'origin' | 'destination', location: { label: string; latitude: number; longitude: number }) => void
  onAdventureChange: (enabled: boolean) => void
  onDeliveryModeChange: (mode: 'real' | 'playful') => void
  onUnlockTypeChange: (type: 'none' | 'password' | 'hangman') => void
  onStepChange: (index: number, field: 'title' | 'description' | 'arrival_at' | 'arrival_date' | 'arrival_time', value: string) => void
  onStepLocationChange: (index: number, location: CreateDeliveryStep['location']) => void
  onAddStep: () => void
  onRemoveStep: (index: number) => void
  onMoveStep: (index: number, direction: -1 | 1) => void
  savedLocations: SavedLocation[]
  savedRecipients: SavedRecipient[]
  recipientOptions: RecipientDeliveryOptions | null
  onCheckRecipientOptions: (email?: string) => void
  onDestinationSourceChange: (source: DestinationSource) => void
  canSaveNewItems: boolean
  saveNewRecipient: boolean
  onSaveNewRecipientChange: (shouldSave: boolean) => void
  saveNewOrigin: boolean
  onSaveNewOriginChange: (shouldSave: boolean) => void
  saveNewDestination: boolean
  onSaveNewDestinationChange: (shouldSave: boolean) => void
}

function toLocalDateTimeInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function CreateDeliveryForm({ form, creationMode, guidedStep, onGuidedStepChange, adventureEnabled, error, fieldErrors, submitting, onSubmit, onFieldChange, onPhotosChange, onEndpointChange, onAdventureChange, onDeliveryModeChange, onUnlockTypeChange, onStepChange, onStepLocationChange, onAddStep, onRemoveStep, onMoveStep, savedLocations, savedRecipients, recipientOptions, onCheckRecipientOptions, onDestinationSourceChange, canSaveNewItems, saveNewRecipient, onSaveNewRecipientChange, saveNewOrigin, onSaveNewOriginChange, saveNewDestination, onSaveNewDestinationChange }: CreateDeliveryFormProps) {
  const { active: couriers, records } = useCouriers()
  useEffect(() => {
    if (records.length && !couriers.some((item) => item.code === form.courier)) {
      onFieldChange('courier', couriers[0].code)
    }
  }, [couriers, records, form.courier, onFieldChange])

  const formRef = useRef<HTMLFormElement>(null)
  const [openSections, setOpenSections] = useState<FormSectionState>({ message: true, courier: false, adventure: false })
  const [openStepIds, setOpenStepIds] = useState<string[]>([])
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({})
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const [navigationError, setNavigationError] = useState('')
  const [validationAlert, setValidationAlert] = useState<{ message: string; focusTargetId?: string } | null>(null)
  const validationAlertButtonRef = useRef<HTMLButtonElement>(null)
  const [showRecipientEmail, setShowRecipientEmail] = useState(Boolean(form.recipient_email))

  useEffect(() => {
    const interval = window.setInterval(() => setCurrentTime(Date.now()), 60_000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    if (!error && !Object.values(fieldErrors).some((messages) => messages.length > 0)) return

    const firstFieldError = Object.entries(fieldErrors).find(([, messages]) => messages.length > 0)
    const fieldId = firstFieldError?.[0]
    const stepMatch = fieldId?.match(/^steps\.(\d+)\.(title|arrival_at)$/)
    const focusTargetId = stepMatch
      ? stepMatch[2] === 'title' ? `step-title-${stepMatch[1]}` : `step-arrival-${stepMatch[1]}-date`
      : fieldId === 'arrival_at'
        ? adventureEnabled ? 'adventure-arrival-date' : 'arrival-date'
      : fieldId === 'origin' ? form.delivery_mode === 'playful' ? 'playful-origin' : 'route-select-origin'
        : fieldId === 'destination' ? form.delivery_mode === 'playful' ? 'playful-destination' : 'route-select-destination'
          : fieldId === 'unlock_password'
            ? form.unlock_type === 'password' ? 'unlock-password' : 'unlock-hangman-word'
            : fieldId

    setValidationAlert({
      message: firstFieldError?.[1][0] ?? error,
      focusTargetId,
    })

    setOpenSections({ message: true, courier: true, adventure: true })
  }, [fieldErrors, error, form.delivery_mode, form.unlock_type, adventureEnabled])

  useEffect(() => {
    if (validationAlert) validationAlertButtonRef.current?.focus()
  }, [validationAlert])

  function toggleSection(section: keyof typeof openSections) {
    setOpenSections((current) => toggleFormSection(current, section))
  }

  function openSection(section: keyof typeof openSections) {
    setOpenSections((current) => ({ ...current, [section]: true }))
    window.requestAnimationFrame(() => {
      const heading = document.getElementById(`${section}-section-heading`)
      heading?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
      heading?.focus()
    })
  }

  function selectCourier(code: string) {
    onFieldChange('courier', code)
    openSection('adventure')
  }

  function touchField(field: string) {
    setTouchedFields((current) => ({ ...current, [field]: true }))
  }

  function reportNavigationError(message: string, focusTargetId?: string) {
    setNavigationError(message)
    setValidationAlert({ message, focusTargetId })
  }

  function setStepOpen(stepId: string, open: boolean) {
    setOpenStepIds((current) => open
      ? current.includes(stepId) ? current : [...current, stepId]
      : current.filter((id) => id !== stepId))
  }

  function selectSavedLocation(kind: 'origin' | 'destination', location: SavedLocation) {
    onEndpointChange(kind, { label: location.label, latitude: location.latitude, longitude: location.longitude })
    if (kind === 'origin') onSaveNewOriginChange(false)
    else onSaveNewDestinationChange(false)
  }

  function focusDestinationAfterOrigin() {
    if (form.destination_source !== 'specific' || form.destination_location) return
    window.requestAnimationFrame(() => {
      const destination = document.getElementById('route-select-destination')
      destination?.focus({ preventScroll: true })
      destination?.scrollIntoView({
        block: 'nearest',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
    })
  }

  function handleSectionKeyDown(event: KeyboardEvent<HTMLDivElement>, section: keyof typeof openSections) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggleSection(section)
    }
  }

  const selectedSavedRecipient = savedRecipients.find((recipient) => (
    recipient.name === form.recipient_name &&
    (recipient.email ?? '') === (form.recipient_email ?? '')
  ))

  function selectSavedRecipient(recipient: SavedRecipient) {
    onFieldChange('recipient_name', recipient.name)
    onFieldChange('recipient_email', recipient.email ?? '')
    onSaveNewRecipientChange(false)
    onDestinationSourceChange('specific')
    onCheckRecipientOptions(recipient.email ?? '')
  }

  const messageComplete = Boolean(form.message.trim() && form.recipient_name.trim())
  const courierComplete = couriers.some((courier) => courier.code === form.courier)
  const stepsComplete = Boolean(
    form.steps?.length &&
    form.steps.every((step, index) => {
      const arrival = new Date(step.arrival_at ?? '')
      const previousArrival = index === 0 ? currentTime : new Date(form.steps?.[index - 1]?.arrival_at ?? '').getTime()
      return step.title.trim() && !Number.isNaN(arrival.getTime()) && arrival.getTime() > previousArrival
    }),
  )
  const arrivalAt = new Date(form.arrival_at ?? '')
  const arrivalParts = splitLocalDateTime(form.arrival_at)
  const arrivalAtComplete = Boolean(
    form.arrival_at &&
    !Number.isNaN(arrivalAt.getTime()) &&
    arrivalAt.getTime() > currentTime,
  )
  const recipientError = fieldErrors.recipient_name?.[0]
    ?? (touchedFields.recipient_name && !form.recipient_name.trim() ? 'Informe o nome do destinatário.' : undefined)
  const messageError = fieldErrors.message?.[0]
    ?? (touchedFields.message && !form.message.trim() ? 'Escreva uma mensagem antes de continuar.' : undefined)
  const emailError = fieldErrors.recipient_email?.[0]
  const lastStepArrival = form.steps?.length
    ? new Date(form.steps[form.steps.length - 1].arrival_at ?? '')
    : null
  const adventureFinalDuration = arrivalAtComplete && lastStepArrival && !Number.isNaN(lastStepArrival.getTime())
    ? Math.ceil((arrivalAt.getTime() - lastStepArrival.getTime()) / 60000)
    : 0
  const adventureDuration = arrivalAtComplete
    ? Math.ceil((arrivalAt.getTime() - currentTime) / 60000)
    : 0
  const hasRoute = form.delivery_mode === 'playful'
    ? Boolean(form.origin.trim() && form.destination.trim() && form.origin.trim() !== form.destination.trim())
    : Boolean(
        form.origin_location &&
        (form.destination_source !== 'specific' || (
          form.destination_location &&
          (form.origin_location.latitude !== form.destination_location.latitude ||
            form.origin_location.longitude !== form.destination_location.longitude)
        )),
      )
  const routeComplete = Boolean(
    hasRoute &&
    arrivalAtComplete &&
    (form.unlock_type === 'none' || form.unlock_password?.trim()) &&
    (!adventureEnabled || (stepsComplete && adventureFinalDuration > 0)),
  )

  function goToGuidedStep(step: number) {
    setNavigationError('')
    onGuidedStepChange(step)
    window.requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>('.guided-heading h2')?.focus()
    })
  }

  function continueGuided() {
    setNavigationError('')
    if (guidedStep === 0) {
      setTouchedFields((current) => ({ ...current, recipient_name: true, message: true }))
      const invalidField = !form.recipient_name.trim()
        ? 'recipient_name'
        : !form.message.trim() ? 'message' : null
      const emailInput = formRef.current?.querySelector<HTMLInputElement>('#recipient_email')
      if (invalidField || (emailInput && !emailInput.validity.valid)) {
        const field = invalidField ?? 'recipient_email'
        reportNavigationError(
          field === 'recipient_name'
            ? 'Informe o nome do destinatário.'
            : field === 'message'
              ? 'Escreva uma mensagem antes de continuar.'
              : emailInput?.validationMessage || 'Confira o e-mail do destinatário.',
          field,
        )
        return
      }
    }
    if (guidedStep === 1 && !courierComplete) {
      reportNavigationError('Escolha um entregador para continuar.', 'courier')
      return
    }
    if (guidedStep === 3 && !hasRoute) {
      reportNavigationError(
        'Escolha uma origem e um destino diferentes para continuar.',
        form.delivery_mode === 'playful' ? 'playful-origin' : 'route-select-origin',
      )
      return
    }
    if (guidedStep === 4 && (!arrivalAtComplete || (adventureEnabled && (!stepsComplete || adventureFinalDuration <= 0)))) {
      const message = !arrivalAtComplete
        ? 'Escolha uma data e hora futuras para a chegada.'
        : 'Confira os horários e os títulos das paradas da aventura.'
      const firstInvalidStep = form.steps?.findIndex((step, index) => {
        const arrival = new Date(step.arrival_at ?? '')
        const previousArrival = index === 0
          ? currentTime
          : new Date(form.steps?.[index - 1]?.arrival_at ?? '').getTime()
        return !step.title.trim() || Number.isNaN(arrival.getTime()) || arrival.getTime() <= previousArrival
      }) ?? -1
      const invalidStep = firstInvalidStep >= 0 ? form.steps?.[firstInvalidStep] : null
      const invalidStepParts = splitLocalDateTime(invalidStep?.arrival_at)
      reportNavigationError(
        message,
        !arrivalAtComplete
          ? (adventureEnabled ? 'adventure-arrival-date' : 'arrival-date')
          : invalidStep && !invalidStep.title.trim()
            ? `step-title-${firstInvalidStep}`
            : invalidStep && !(invalidStep.arrival_date ?? invalidStepParts.date)
              ? `step-arrival-${firstInvalidStep}-date`
              : firstInvalidStep >= 0 ? `step-arrival-${firstInvalidStep}-time` : undefined,
      )
      return
    }
    if (guidedStep === 4 && form.unlock_type !== 'none' && !form.unlock_password?.trim()) {
      reportNavigationError(
        'Informe a senha ou palavra secreta para continuar.',
        form.unlock_type === 'password' ? 'unlock-password' : 'unlock-hangman-word',
      )
      return
    }
    goToGuidedStep(guidedStep + 1)
  }

  const senderField = (
    <section
      className={creationMode === 'guided' ? 'message-group guided-signature' : 'message-group'}
      aria-labelledby="sender-group-title"
    >
      <div className="message-group-heading">
        <div>
          <span className="message-group-kicker">Grupo 01</span>
          <h3 id="sender-group-title">De quem é a carta?</h3>
        </div>
      </div>
      <label htmlFor="sender_name">
        {creationMode === 'guided' ? 'De' : 'Seu nome'} <small>(opcional)</small>
      </label>
      <input
        id="sender_name"
        maxLength={120}
        value={form.sender_name}
        aria-invalid={fieldErrors.sender_name ? true : undefined}
        aria-describedby={fieldErrors.sender_name ? 'sender-name-error' : undefined}
        onBlur={() => touchField('sender_name')}
        onChange={(event) => onFieldChange('sender_name', event.target.value)}
        placeholder={creationMode === 'guided' ? 'Seu nome ou assinatura' : 'Como devemos assinar?'}
      />
      {fieldErrors.sender_name && (
        <FieldError id="sender-name-error" messages={fieldErrors.sender_name} />
      )}
    </section>
  )

  return (
    <form
      ref={formRef}
      className={`delivery-form ${creationMode === 'guided' ? `guided-form guided-stage-${guidedStep}` : ''}`}
      noValidate={creationMode === 'guided'}
      onSubmit={(event) => {
        if (creationMode === 'guided' && guidedStep < guidedCreationStages.length - 1) {
          event.preventDefault()
          continueGuided()
          return
        }
        onSubmit(event)
      }}
      onInvalidCapture={(event) => {
        const field = event.target as HTMLInputElement
        event.preventDefault()
        setOpenSections({ message: true, courier: true, adventure: true })
        setValidationAlert({
          message: field.validationMessage || 'Confira este campo antes de continuar.',
          focusTargetId: field.id || undefined,
        })
      }}
    >
      {creationMode === 'guided' && (
        <div className="guided-heading" key={guidedStep}>
          <div className="guided-progress-label">
            <span>UMA CARTA EM BOA COMPANHIA</span>
            <span>{guidedStep + 1} de {guidedCreationStages.length}</span>
          </div>
          <div className="guided-progress" role="progressbar" aria-label="Progresso da criação" aria-valuemin={1} aria-valuemax={guidedCreationStages.length} aria-valuenow={guidedStep + 1}>
            {guidedCreationStages.map((stage, index) => <span key={stage.title} className={index <= guidedStep ? 'complete' : ''} />)}
          </div>
          <p className="guided-kicker">{`Etapa ${guidedStep + 1}`}</p>
          <h2 tabIndex={-1}>{guidedCreationStages[guidedStep].title}</h2>
          <p>{guidedCreationStages[guidedStep].hint}</p>
        </div>
      )}
      <nav className="form-journey" aria-label="Etapas para preparar a entrega">
        <button type="button" className={`${messageComplete ? 'completed ' : ''}${!messageComplete ? 'active' : ''}`} aria-current={!messageComplete ? 'step' : undefined} aria-controls="message-section-content" onClick={() => openSection('message')}>
          <b>{messageComplete ? '✓' : '01'}</b>
          <small>Escreva</small>
        </button>
        <i aria-hidden="true" />
        <button type="button" className={`${courierComplete ? 'completed ' : ''}${messageComplete && !courierComplete ? 'active' : ''}`} aria-current={messageComplete && !courierComplete ? 'step' : undefined} aria-controls="courier-section-content" onClick={() => openSection('courier')}>
          <b>{courierComplete ? '✓' : '02'}</b>
          <small>Entregador</small>
        </button>
        <i aria-hidden="true" />
        <button type="button" className={`${routeComplete ? 'completed ' : ''}${messageComplete && courierComplete && !routeComplete ? 'active' : ''}`} aria-current={messageComplete && courierComplete && !routeComplete ? 'step' : undefined} aria-controls="adventure-section-content" onClick={() => openSection('adventure')}>
          <b>{routeComplete ? '✓' : '03'}</b>
          <small>Trace a rota</small>
        </button>
      </nav>
      <div className={`form-section form-collapsible guided-recipient ${openSections.message || (creationMode === 'guided' && guidedStep === 0) ? 'is-open' : ''}`}>
        <div id="message-section-heading" className="section-heading" role="button" tabIndex={0} aria-expanded={openSections.message} aria-controls="message-section-content" onClick={() => toggleSection('message')} onKeyDown={(event) => handleSectionKeyDown(event, 'message')}>
          <span>01</span>
          <div>
            <h2>Sua mensagem</h2>
            <p>Escreva a carta e conte-nos quem vai recebê-la.</p>
          </div>
          <b className="section-toggle-icon" aria-hidden="true">{openSections.message ? '−' : '+'}</b>
        </div>
        <div id="message-section-content" className="message-section-content">
          <div className="message-details-groups">
          {creationMode === 'classic' && senderField}
          <section
            className={creationMode === 'guided' ? 'message-group guided-recipient-field' : 'message-group'}
            aria-labelledby="recipient-group-title"
          >
            <div className="message-group-heading">
              <div>
                <span className="message-group-kicker">Grupo 02</span>
                <h3 id="recipient-group-title">Para quem vai a carta?</h3>
              </div>
              {creationMode === 'classic' && savedRecipients.length > 0 ? (
                <label className="saved-recipient-action">
                  <span>Usar destinatário salvo</span>
                  <select
                    aria-label="Usar destinatário salvo"
                    defaultValue=""
                    onChange={(event) => {
                      const recipient = savedRecipients.find(
                        (item) => String(item.id) === event.target.value,
                      )

                      if (recipient) {
                        onFieldChange('recipient_name', recipient.name)
                        onFieldChange('recipient_email', recipient.email ?? '')
                        onSaveNewRecipientChange(false)
                        onDestinationSourceChange('specific')
                        onCheckRecipientOptions(recipient.email ?? '')
                      } else {
                        onDestinationSourceChange('specific')
                        onCheckRecipientOptions('')
                      }

                      event.currentTarget.value = ''
                    }}
                  >
                    <option value="">Selecionar</option>
                    {savedRecipients.map((recipient) => (
                      <option key={recipient.id} value={recipient.id}>
                        {recipient.nickname
                          ? `${recipient.nickname} · ${recipient.name}`
                          : recipient.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
            {creationMode === 'guided' && savedRecipients.length > 0 && (
              <div className="guided-recipient-picker">
                <SavedRecipientPicker
                  recipients={savedRecipients}
                  selectedId={selectedSavedRecipient?.id}
                  onSelect={selectSavedRecipient}
                />
              </div>
            )}
            <label htmlFor="recipient_name">
              {creationMode === 'guided' ? 'Para' : 'Nome do destinatário'} <span className="required">*</span>
            </label>
            <input
              id="recipient_name"
              required
              maxLength={120}
              value={form.recipient_name}
              aria-invalid={recipientError ? true : undefined}
              aria-describedby={recipientError ? 'recipient-name-error' : undefined}
              onBlur={() => touchField('recipient_name')}
              onChange={(event) => {
                onFieldChange('recipient_name', event.target.value)
                if (selectedSavedRecipient && event.target.value !== selectedSavedRecipient.name) {
                  onFieldChange('recipient_email', '')
                  onDestinationSourceChange('specific')
                  onCheckRecipientOptions('')
                }
              }}
              placeholder="Nome de quem vai receber"
            />
            {creationMode === 'guided' && !showRecipientEmail && !emailError && (
              <button
                className="text-button recipient-email-toggle"
                type="button"
                aria-expanded={false}
                onClick={() => setShowRecipientEmail(true)}
              >
                {form.recipient_email ? 'Editar e-mail vinculado' : '+ Adicionar e-mail'}
              </button>
            )}
            {(creationMode === 'classic' || showRecipientEmail || emailError) && (
              <div className="recipient-email-details">
            <label className="recipient-email-field" htmlFor="recipient_email">
              E-mail <small>(opcional)</small>
            </label>
            <input
              id="recipient_email"
              type="email"
              maxLength={255}
              value={form.recipient_email ?? ''}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? 'recipient-email-error' : 'recipient-email-help'}
              onBlur={() => onCheckRecipientOptions()}
              onChange={(event) => {
                onFieldChange('recipient_email', event.target.value)
                onDestinationSourceChange('specific')
              }}
              placeholder="exemplo@email.com"
            />
            <p id="recipient-email-help" className="field-help">
              Opcional. Permite associar a carta à conta Cartopia do destinatário, quando disponível.
            </p>
            {emailError ? (
              <FieldError id="recipient-email-error" messages={[emailError]} />
            ) : null}
              </div>
            )}
            {canSaveNewItems && !savedRecipients.some((recipient) => recipient.name.toLowerCase() === form.recipient_name.trim().toLowerCase() && (recipient.email ?? '').toLowerCase() === (form.recipient_email ?? '').trim().toLowerCase()) && form.recipient_name.trim() && (
              <label className="save-new-option">
                <input
                  type="checkbox"
                  checked={saveNewRecipient}
                  onChange={(event) => onSaveNewRecipientChange(event.target.checked)}
                />
                <span>Salvar esta pessoa na minha conta</span>
              </label>
            )}
            {recipientError && (
              <FieldError id="recipient-name-error" messages={[recipientError]} />
            )}
            </section>
          </div>
          <div className="message-composer">
            <div className="message-composer-heading">
              <div>
                <span className="message-group-kicker">Grupo 03</span>
                <label htmlFor="message" className="message-label">
                  {creationMode === 'guided' ? 'Mensagem' : 'Escreva sua carta'} <span className="required">*</span>
                </label>
              </div>
              <span>O coração da viagem</span>
            </div>
            <textarea
              id="message"
              required
              maxLength={10000}
              value={form.message}
              aria-invalid={messageError ? true : undefined}
              aria-describedby={messageError ? 'message-error' : undefined}
              onBlur={() => touchField('message')}
              onChange={(event) => onFieldChange('message', event.target.value)}
              placeholder="Comece a escrever sua carta..."
              rows={creationMode === 'guided' ? 14 : 7}
            />
            <div className="message-composer-footer">
              <span>Escreva do seu jeito.</span>
              <small>{form.message.length.toLocaleString('pt-BR')} / 10.000</small>
            </div>
            {messageError && <FieldError id="message-error" messages={[messageError]} />}
          </div>
          <ImageAttachments photos={form.photos ?? []} onChange={onPhotosChange} />
          {creationMode === 'guided' && senderField}
        </div>
      </div>
      <div className={`form-section form-collapsible guided-courier ${openSections.courier || (creationMode === 'guided' && guidedStep === 1) ? 'is-open' : ''}`}>
        <div id="courier-section-heading" className="section-heading" role="button" tabIndex={0} aria-expanded={openSections.courier} aria-controls="courier-section-content" onClick={() => toggleSection('courier')} onKeyDown={(event) => handleSectionKeyDown(event, 'courier')}>
          <span>02</span>
          <div>
            <h2>Seu entregador</h2>
            <p>Escolha quem levará a mensagem.</p>
          </div>
          <b className="section-toggle-icon" aria-hidden="true">{openSections.courier ? '−' : '+'}</b>
        </div>
        <div id="courier-section-content" className="courier-options" aria-describedby={fieldErrors.courier ? 'courier-error' : undefined}>
          {couriers.map((courier) => (
            <label className={`courier-option ${form.courier === courier.code ? 'selected' : ''}`} key={courier.code}>
              <input type="radio" name="courier" value={courier.code} checked={form.courier === courier.code} onChange={() => selectCourier(courier.code)} />
              <img src={courier.cardAsset} alt="" aria-hidden="true" onError={handleCourierImageError} />
              <span>
                <strong>{courier.label}</strong>
                <small>{courier.description}</small>
                <small className="courier-motto">“{courier.motto}”</small>
              </span>
            </label>
          ))}
        </div>
        {fieldErrors.courier && <FieldError id="courier-error" messages={fieldErrors.courier} />}
      </div>
      <div className={`form-section form-collapsible guided-route ${openSections.adventure || (creationMode === 'guided' && guidedStep >= 2 && guidedStep <= 4) ? 'is-open' : ''}`}>
        <div id="adventure-section-heading" className="section-heading" role="button" tabIndex={0} aria-expanded={openSections.adventure} aria-controls="adventure-section-content" onClick={() => toggleSection('adventure')} onKeyDown={(event) => handleSectionKeyDown(event, 'adventure')}>
          <span>03</span>
          <div>
            <h2>Sua aventura</h2>
            <p>Escolha onde a jornada começa, termina e quanto tempo leva.</p>
          </div>
          <b className="section-toggle-icon" aria-hidden="true">{openSections.adventure ? '−' : '+'}</b>
        </div>
        <div id="adventure-section-content">
        <div className="guided-travel-mode">
          <fieldset className="journey-choice journey-mode-card-group">
            <legend>Como sua carta vai viajar?</legend>
            <div className="journey-mode-card-grid">
              <JourneyChoiceCard
                name="journey_mode"
                kind="direct"
                title="Entrega direta"
                description="A carta viaja até o destino, sem paradas intermediárias."
                selected={!adventureEnabled}
                onSelect={() => onAdventureChange(false)}
              />
              <JourneyChoiceCard
                name="journey_mode"
                kind="adventure"
                title="Criar uma aventura"
                description="Crie paradas pelo caminho e transforme a entrega em uma história."
                selected={adventureEnabled}
                onSelect={() => onAdventureChange(true)}
              />
            </div>
          </fieldset>
          {adventureEnabled && (
            <fieldset className="journey-visibility">
              <legend>Visibilidade das paradas</legend>
              <label className={`journey-choice-option ${form.route_visibility === 'full' ? 'selected' : ''}`}>
                <input type="radio" name="route_visibility" checked={form.route_visibility === 'full'} onChange={() => onFieldChange('route_visibility', 'full')} />
                <span><strong>Mostrar toda a trajetória</strong><small>O destinatário vê todas as paradas desde o início.</small></span>
              </label>
              <label className={`journey-choice-option ${form.route_visibility === 'progressive' ? 'selected' : ''}`}>
                <input type="radio" name="route_visibility" checked={form.route_visibility === 'progressive'} onChange={() => onFieldChange('route_visibility', 'progressive')} />
                <span><strong>Revelar pelo caminho</strong><small>Cada nova etapa aparece conforme a entrega avança.</small></span>
              </label>
            </fieldset>
          )}
          <fieldset className="journey-choice journey-mode-card-group">
            <legend>Por onde sua carta vai passar?</legend>
            <div className="journey-mode-card-grid">
              <JourneyChoiceCard
                name="delivery_mode"
                kind="real"
                title="Locais reais"
                description="Escolha endereços reais e acompanhe o percurso no mapa."
                selected={form.delivery_mode === 'real'}
                onSelect={() => onDeliveryModeChange('real')}
              />
              <JourneyChoiceCard
                name="delivery_mode"
                kind="playful"
                title="Locais lúdicos"
                description="Invente lugares e crie uma viagem imaginária, sem mapa."
                selected={form.delivery_mode === 'playful'}
                onSelect={() => onDeliveryModeChange('playful')}
              />
            </div>
          </fieldset>
        </div>
        <section className="route-configuration guided-route-endpoints" aria-labelledby="route-configuration-title">
          <div className="journey-group-heading">
            <h3 id="route-configuration-title">Escolha o percurso</h3>
            <p>{form.delivery_mode === 'real' ? 'Informe onde a carta começa e termina.' : 'Conte onde a viagem imaginária começa e termina.'}</p>
          </div>
          {form.delivery_mode === 'real' && recipientOptions?.available &&
          (recipientOptions.recipient_default_available || recipientOptions.contact_preference_available) && (
            <fieldset className="recipient-destination-options">
              <legend>Destino para este destinatário</legend>
              <label className={form.destination_source === 'specific' ? 'journey-choice-option selected' : 'journey-choice-option'}>
                <input type="radio" name="destination_source" checked={form.destination_source === 'specific'} onChange={() => onDestinationSourceChange('specific')} />
                <span><strong>Escolher um lugar no mapa</strong><small>Selecione o endereço de chegada da carta.</small></span>
              </label>
              {recipientOptions.recipient_default_available && (
                <label className={form.destination_source === 'recipient_default' ? 'journey-choice-option selected' : 'journey-choice-option'}>
                  <input type="radio" name="destination_source" checked={form.destination_source === 'recipient_default'} onChange={() => onDestinationSourceChange('recipient_default')} />
                  <span><strong>Endereço padrão do destinatário</strong><small>O endereço fica protegido e é resolvido pela conta.</small></span>
                </label>
              )}
              {recipientOptions.contact_preference_available && (
                <label className={form.destination_source === 'contact_preference' ? 'journey-choice-option selected' : 'journey-choice-option'}>
                  <input type="radio" name="destination_source" checked={form.destination_source === 'contact_preference'} onChange={() => onDestinationSourceChange('contact_preference')} />
                  <span><strong>Preferência salva para você</strong><small>Usar a configuração que esta pessoa deixou para seu contato.</small></span>
                </label>
              )}
            </fieldset>
          )}
          <div className={`route-fields${form.delivery_mode === 'real' ? ' route-fields-real' : ''}`}>
            {form.delivery_mode === 'playful' ? (
              <div className="endpoint-location-field">
                <label htmlFor="playful-origin">Origem</label>
                <input id="playful-origin" maxLength={160} required value={form.origin} onChange={(event) => onFieldChange('origin', event.target.value)} placeholder="Ex.: Nárnia" />
                <small>Um reino, uma lembrança ou um sentimento.</small>
              </div>
            ) : (
              <EndpointLocationField
                kind="origin"
                label="Origem"
                location={form.origin_location}
                otherLocation={form.destination_source === 'specific' ? form.destination_location : null}
                fallback={locations[0]}
                savedLocations={savedLocations}
                onSavedLocation={(location) => selectSavedLocation('origin', location)}
                onChange={(location) => onEndpointChange('origin', location)}
                canSave={canSaveNewItems}
                saveNewLocation={saveNewOrigin}
                onSaveNewLocationChange={onSaveNewOriginChange}
                onConfirmed={focusDestinationAfterOrigin}
              />
            )}
            <span className="route-arrow" aria-hidden="true">→</span>
            {form.delivery_mode === 'playful' ? (
              <div className="endpoint-location-field">
                <label htmlFor="playful-destination">Destino</label>
                <input id="playful-destination" maxLength={160} required value={form.destination} onChange={(event) => onFieldChange('destination', event.target.value)} placeholder="Ex.: O seu coração" />
                <small>Um lugar impossível ou alguém especial.</small>
              </div>
            ) : form.destination_source === 'specific' ? (
              <EndpointLocationField
                kind="destination"
                label="Destino"
                location={form.destination_location}
                otherLocation={form.origin_location}
                fallback={locations[1]}
                savedLocations={savedLocations}
                onSavedLocation={(location) => selectSavedLocation('destination', location)}
                onChange={(location) => onEndpointChange('destination', location)}
                canSave={canSaveNewItems}
                saveNewLocation={saveNewDestination}
                onSaveNewLocationChange={onSaveNewDestinationChange}
              />
            ) : (
              <div className="endpoint-location-field recipient-destination-confirmation">
                <label>Destino</label>
                <strong>{form.destination_source === 'recipient_default' ? 'Endereço padrão do destinatário' : 'Preferência salva para você'}</strong>
                <p>O local será resolvido no momento do envio e não será exibido aqui.</p>
              </div>
            )}
          </div>
        {adventureEnabled && (
          <div className="steps-editor">
            <div className="steps-editor-heading">
              <div>
                <label>Paradas da aventura</label>
                <small>Escolha os lugares e conte o que acontece em cada etapa.</small>
              </div>
              <span>
                {(form.steps ?? []).length}{' '}
                {(form.steps ?? []).length === 1 ? 'parada' : 'paradas'}
              </span>
            </div>
            {!(form.steps ?? []).length && (
              <div className="steps-empty">
                <strong>Sua aventura ainda não tem paradas.</strong>
                <p>Adicione uma história, uma pausa ou um lugar especial ao caminho.</p>
              </div>
            )}
            {(form.steps ?? []).map((step, index) => {
              const stepId = step.id ?? String(index)
              const stepIsOpen = openStepIds.includes(stepId)

              return (
                <article className={`step-editor${stepIsOpen ? ' is-open' : ' is-collapsed'}`} key={step.id ?? index}>
                  <div className="step-editor-fields">
                    <div className="step-editor-heading-row">
                      <div className="step-editor-card-heading">
                        <span className="step-editor-number" aria-hidden="true">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div>
                          <strong>Parada {index + 1}</strong>
                          <small>Etapa intermediária da jornada</small>
                        </div>
                      </div>
                      <div className="step-reorder">
                        <button
                          type="button"
                          className="step-order-button"
                          disabled={index === 0}
                          aria-label={`Mover parada ${index + 1} para cima`}
                          onClick={() => onMoveStep(index, -1)}
                        >
                          ↑ subir
                        </button>
                        <button
                          type="button"
                          className="step-order-button"
                          disabled={index === (form.steps ?? []).length - 1}
                          aria-label={`Mover parada ${index + 1} para baixo`}
                          onClick={() => onMoveStep(index, 1)}
                        >
                          ↓ descer
                        </button>
                        <button
                          type="button"
                          className="step-order-button step-remove-button"
                          aria-label={`Remover parada ${index + 1}`}
                          onClick={() => onRemoveStep(index)}
                        >
                          remover
                        </button>
                      </div>
                    </div>
                    {!stepIsOpen ? (
                      <div className="endpoint-confirmed-info step-confirmed-info">
                        <div>
                          <strong>{step.title.trim() || `Parada ${index + 1} sem detalhes`}</strong>
                          {step.description && <p>{step.description}</p>}
                          {step.location?.label && <small>{step.location.label}</small>}
                          <span>
                            {step.title.trim()
                              ? 'Informações da parada'
                              : 'Abra o card para adicionar as informações'}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="endpoint-change"
                          onClick={() => setStepOpen(stepId, true)}
                        >
                          {step.title.trim() ? 'Alterar' : 'Preencher'}
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="step-editor-input-group">
                          <label htmlFor={`step-title-${index}`}>Nome da parada</label>
                          <input
                            id={`step-title-${index}`}
                            required
                            maxLength={120}
                            value={step.title}
                            onChange={(event) => {
                              onStepChange(index, 'title', event.target.value)
                            }}
                            placeholder="Ex.: Uma pausa para um croissant"
                          />
                        </div>
                        <div className="step-editor-input-group">
                          <label htmlFor={`step-description-${index}`}>Descrição</label>
                          <textarea
                            id={`step-description-${index}`}
                            maxLength={500}
                            value={step.description ?? ''}
                            onChange={(event) => {
                              onStepChange(index, 'description', event.target.value)
                            }}
                            placeholder="Descreva esse momento da jornada (opcional)."
                            rows={2}
                          />
                        </div>
                        {form.delivery_mode === 'real' && (
                          <LocationPicker
                            center={form.origin_location
                              ? [form.origin_location.longitude, form.origin_location.latitude]
                              : locations[0].coordinates}
                            location={step.location}
                            triggerVariant="card"
                            showCloseButton
                            onChange={(location) => onStepLocationChange(index, location)}
                            onClear={() => onStepLocationChange(index, undefined)}
                          />
                        )}
                        <button
                          type="button"
                          className="button secondary step-save-button"
                          disabled={!step.title.trim()}
                          onClick={() => setStepOpen(stepId, false)}
                        >
                          Concluir parada
                        </button>
                      </>
                    )}
                  </div>
                </article>
              )
            })}
            <button type="button" className="add-step-card" onClick={onAddStep}>
              <span className="add-step-card-icon" aria-hidden="true">+</span>
              <span className="add-step-card-copy">
                <strong>Adicionar parada</strong>
                <small>Inclua outro momento na jornada</small>
              </span>
              <span className="add-step-card-arrow" aria-hidden="true">›</span>
            </button>
            {form.delivery_mode === 'real' && form.origin_location && form.destination_location ? (
              <JourneyPreview
                origin={form.origin_location}
                destination={form.destination_location}
                steps={form.steps ?? []}
                finalDurationMinutes={form.final_duration_minutes ?? 0}
              />
            ) : (
              <p className="steps-empty">
                {form.delivery_mode === 'real'
                  ? 'A prévia do mapa aparece quando origem e destino forem escolhidos diretamente.'
                  : 'Locais lúdicos não usam mapa: a história aparece pelos nomes e descrições das paradas.'}
              </p>
            )}
          </div>
        )}
        </section>
        <div className="guided-timing">
          <section className="arrival-settings" aria-labelledby="arrival-settings-title">
            <div className="arrival-settings-heading">
              <span className="arrival-clock-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 6.5v5.8l4 2.4" />
                </svg>
              </span>
              <div>
                <span className="arrival-settings-kicker">Tempo da viagem</span>
                <h3 id="arrival-settings-title">Quando a carta chega ao destino final?</h3>
                <p>Defina primeiro a chegada ao destino final e depois os horários das paradas.</p>
              </div>
            </div>
            <div className="duration-field journey-duration-field arrival-input-field">
              <DateTimeFields
                idPrefix={adventureEnabled ? 'adventure-arrival' : 'arrival'}
                dateLabel="Data da entrega"
                timeLabel="Horário da entrega"
                date={form.arrival_date ?? arrivalParts.date}
                time={form.arrival_time ?? arrivalParts.time}
                min={toLocalDateTimeInput(
                  lastStepArrival && !Number.isNaN(lastStepArrival.getTime())
                    ? lastStepArrival
                    : new Date(currentTime),
                )}
                invalid={Boolean(fieldErrors.arrival_at?.length)}
                errorId={fieldErrors.arrival_at?.length ? 'arrival-at-error' : undefined}
                onDateChange={(value) => onFieldChange('arrival_date', value)}
                onTimeChange={(value) => onFieldChange('arrival_time', value)}
              />
              <small id="arrival-at-help" className="field-help">
                {adventureEnabled
                  ? 'Este é o horário em que a carta deve chegar ao destino final, após passar pelas paradas.'
                  : 'A duração da viagem é calculada automaticamente.'}
              </small>
              {Boolean(fieldErrors.arrival_at?.length) && (
                <FieldError id="arrival-at-error" messages={fieldErrors.arrival_at} />
              )}
            </div>
            <div className="arrival-duration">
              <span>Duração estimada</span>
              <strong>{formatJourneyMinutes(adventureDuration) || 'Escolha uma chegada futura'}</strong>
            </div>
            {adventureEnabled && (form.steps ?? []).length > 0 && (
              <section className="steps-timing" aria-labelledby="steps-timing-title">
                <div className="steps-editor-heading">
                  <div>
                    <h4 id="steps-timing-title">Chegada em cada parada</h4>
                    <small>Os horários seguem a ordem das paradas e não ultrapassam a chegada ao destino final.</small>
                  </div>
                </div>
                {(form.steps ?? []).map((step, index) => {
                  const previousStepArrival = index > 0
                    ? new Date(form.steps?.[index - 1]?.arrival_at ?? '')
                    : null
                  const minimumArrival = index === 0
                    ? new Date(currentTime)
                    : previousStepArrival && !Number.isNaN(previousStepArrival.getTime())
                      ? previousStepArrival
                      : new Date(currentTime)
                  const nextStepArrival = index < (form.steps?.length ?? 0) - 1
                    ? new Date(form.steps?.[index + 1]?.arrival_at ?? '')
                    : null
                  const maximumArrival = [nextStepArrival, arrivalAtComplete ? arrivalAt : null]
                    .filter((date): date is Date => Boolean(date && !Number.isNaN(date.getTime())))
                    .sort((first, second) => first.getTime() - second.getTime())[0]
                  const stepArrivalParts = splitLocalDateTime(step.arrival_at)
                  const stepArrivalError = fieldErrors[`steps.${index}.arrival_at`]

                  return (
                    <div className="step-duration" key={step.id ?? index}>
                      <strong className="step-duration-title">
                        {`Parada ${index + 1}: ${step.title.trim() || 'sem título'}`}
                      </strong>
                      <DateTimeFields
                        idPrefix={`step-arrival-${index}`}
                        dateLabel="Data da parada"
                        timeLabel="Horário da parada"
                        date={step.arrival_date ?? stepArrivalParts.date}
                        time={step.arrival_time ?? stepArrivalParts.time}
                        min={minimumArrival ? toLocalDateTimeInput(minimumArrival) : undefined}
                        max={maximumArrival ? toLocalDateTimeInput(maximumArrival) : undefined}
                        invalid={Boolean(stepArrivalError?.length)}
                        errorId={stepArrivalError?.length ? `step-arrival-error-${index}` : undefined}
                        onDateChange={(value) => onStepChange(index, 'arrival_date', value)}
                        onTimeChange={(value) => onStepChange(index, 'arrival_time', value)}
                      />
                      {stepArrivalError?.length ? (
                        <FieldError id={`step-arrival-error-${index}`} messages={stepArrivalError} />
                      ) : null}
                    </div>
                  )
                })}
              </section>
            )}
          </section>
        </div>
        <fieldset className="journey-choice unlock-choice guided-unlock">
          <legend>Como o destinatário vai abrir a carta?</legend>
          <p className="field-help">Após a chegada, escolha como sua mensagem poderá ser revelada.</p>
          <div className="journey-mode-card-grid unlock-mode-card-grid">
            <JourneyChoiceCard
              name="unlock_type"
              kind="open"
              title="Abrir normalmente"
              description="A mensagem se revela após a chegada."
              selected={form.unlock_type === 'none'}
              onSelect={() => onUnlockTypeChange('none')}
            />
            <JourneyChoiceCard
              name="unlock_type"
              kind="password"
              title="Proteger com senha"
              description="O destinatário informa uma senha para ler a mensagem."
              selected={form.unlock_type === 'password'}
              onSelect={() => onUnlockTypeChange('password')}
            />
            <JourneyChoiceCard
              name="unlock_type"
              kind="hangman"
              title="Jogo da forca"
              description="O destinatário descobre uma palavra para revelar a mensagem."
              selected={form.unlock_type === 'hangman'}
              onSelect={() => onUnlockTypeChange('hangman')}
            />
          </div>
          {form.unlock_type === 'password' ? (
            <div className="conditional-unlock-field">
              <label htmlFor="unlock-password">Senha da carta</label>
              <input
                id="unlock-password"
                required
                maxLength={120}
                type="password"
                value={form.unlock_password ?? ''}
                onChange={(event) => onFieldChange('unlock_password', event.target.value)}
                placeholder="Digite uma senha para compartilhar"
              />
              <label htmlFor="unlock-hint">Dica para o destinatário (opcional)</label>
              <input
                id="unlock-hint"
                maxLength={160}
                value={form.unlock_hint ?? ''}
                onChange={(event) => onFieldChange('unlock_hint', event.target.value)}
                placeholder="Ex.: o nome do nosso lugar favorito"
              />
            </div>
          ) : null}
          {form.unlock_type === 'hangman' ? (
            <div className="conditional-unlock-field">
              <label htmlFor="unlock-hangman-word">Palavra secreta</label>
              <input
                id="unlock-hangman-word"
                required
                maxLength={120}
                value={form.unlock_password ?? ''}
                onChange={(event) => onFieldChange('unlock_password', event.target.value)}
                placeholder="Ex.: Nárnia"
              />
              <label htmlFor="unlock-hint">Dica para o destinatário (opcional)</label>
              <input
                id="unlock-hint"
                maxLength={160}
                value={form.unlock_hint ?? ''}
                onChange={(event) => onFieldChange('unlock_hint', event.target.value)}
                placeholder="Ex.: um mundo de fantasia"
              />
            </div>
          ) : null}
          {Boolean(fieldErrors.unlock_password?.length) && <FieldError messages={fieldErrors.unlock_password} />}
        </fieldset>
        {error && <p className="error-message" role="alert">{error}</p>}
        {fieldErrors.origin && <FieldError messages={fieldErrors.origin} />}
        {fieldErrors.destination && <FieldError messages={fieldErrors.destination} />}
        {fieldErrors.steps && <FieldError messages={fieldErrors.steps} />}
        </div>
      </div>
      {creationMode === 'guided' && guidedStep === guidedCreationStages.length - 1 && (
        <div className="guided-review">
          <article className="guided-letter-preview" aria-label="Prévia da carta">
            <div className="guided-letter-preview-topline">
              <span>✦ CARTA</span>
              <button className="text-button" type="button" onClick={() => goToGuidedStep(0)}>
                Editar carta
              </button>
            </div>
            <p className="guided-letter-salutation">Para {form.recipient_name}</p>
            <p className="guided-letter-message">{form.message}</p>
            {form.sender_name?.trim() && (
              <p className="guided-letter-signature">De <strong>{form.sender_name}</strong></p>
            )}
          </article>
          <div className="guided-review-actions">
            <button className="text-button" type="button" onClick={() => goToGuidedStep(1)}>
              Editar entregador
            </button>
            <button className="text-button" type="button" onClick={() => goToGuidedStep(2)}>
              Editar tipo de viagem
            </button>
            <button className="text-button" type="button" onClick={() => goToGuidedStep(3)}>
              Editar percurso
            </button>
            <button className="text-button" type="button" onClick={() => goToGuidedStep(4)}>
              Editar chegada e abertura
            </button>
          </div>
          <DeliverySummary
            form={{ ...form, steps: adventureEnabled ? form.steps : [] }}
            adventureEnabled={adventureEnabled}
          />
        </div>
      )}
      <div className="mobile-review">
        <DeliverySummary form={{ ...form, steps: adventureEnabled ? form.steps : [] }} adventureEnabled={adventureEnabled} />
      </div>
      <p className={creationMode === 'guided' ? 'guided-final-note' : ''}>A mensagem será revelada ao final da viagem. Depois de enviar, compartilhe o link com o destinatário.</p>
      {creationMode === 'guided' && (guidedStep < 2 || guidedStep === 5) && error && (
        <p className="error-message" role="alert">{error}</p>
      )}
      {creationMode === 'guided' && navigationError && (
        <p className="error-message" role="alert">{navigationError}</p>
      )}
      {validationAlert && (
        <div className="validation-alert-backdrop">
          <section
            className="validation-alert"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="validation-alert-title"
            aria-describedby="validation-alert-message"
          >
            <span className="validation-alert-icon" aria-hidden="true">!</span>
            <h2 id="validation-alert-title">Confira este preenchimento</h2>
            <p id="validation-alert-message">{validationAlert.message}</p>
            <button
              ref={validationAlertButtonRef}
              type="button"
              className="button primary validation-alert-action"
              onClick={() => {
                const target = validationAlert.focusTargetId === 'courier'
                  ? formRef.current?.querySelector<HTMLElement>('input[name="courier"]')
                  : document.getElementById(validationAlert.focusTargetId ?? '')
                setValidationAlert(null)
                window.requestAnimationFrame(() => target?.focus())
              }}
            >
              Corrigir agora
            </button>
          </section>
        </div>
      )}
      {creationMode === 'guided' && guidedStep < guidedCreationStages.length - 1 ? (
        <div className="guided-navigation">
          <button className="button secondary" type="button" disabled={guidedStep === 0} onClick={() => goToGuidedStep(guidedStep - 1)}>← Voltar</button>
          <button
            key="guided-continue"
            className="button primary"
            type="button"
            onClick={(event) => {
              event.preventDefault()
              continueGuided()
            }}
          >
            Continuar <span aria-hidden="true">→</span></button>
        </div>
      ) : (
        <div className={creationMode === 'guided' ? 'guided-navigation' : ''}>
          {creationMode === 'guided' && <button className="button secondary" type="button" onClick={() => goToGuidedStep(guidedStep - 1)}>← Voltar</button>}
          <button key="submit-letter" className="button primary submit-button" type="submit" disabled={submitting}>
        {submitting ? 'Selando a carta…' : 'Enviar carta ✦'}
          </button>
        </div>
      )}
    </form>
  )
}
