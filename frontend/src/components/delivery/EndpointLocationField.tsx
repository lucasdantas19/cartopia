import { useId, useLayoutEffect, useRef, useState } from 'react'
import { LocationPicker } from './LocationPicker'
import type { Coordinates, DeliveryLocation } from '../../domain/delivery/locations'
import type { DeliveryLocationValue } from '../../domain/delivery/types'
import type { SavedLocation } from '../../domain/account/types'
import { endpointSelectionError, sameEndpoint } from '../../utils/endpointSelection'

interface EndpointLocationFieldProps {
  kind: 'origin' | 'destination'
  label: string
  location: DeliveryLocationValue | null
  otherLocation: DeliveryLocationValue | null
  fallback: DeliveryLocation
  onChange: (location: DeliveryLocationValue) => void
  savedLocations: SavedLocation[]
  onSavedLocation: (location: SavedLocation) => void
  canSave: boolean
  saveNewLocation: boolean
  onSaveNewLocationChange: (shouldSave: boolean) => void
  onConfirmed?: () => void
}

export function EndpointLocationField({
  kind, label, location, otherLocation, fallback, onChange, savedLocations,
  onSavedLocation, canSave, saveNewLocation, onSaveNewLocationChange, onConfirmed,
}: EndpointLocationFieldProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<DeliveryLocationValue | null>(null)
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const matchedSaved = savedLocations.find((saved) => sameEndpoint(saved, location))
  const confirmed = Boolean(location && !endpointSelectionError(location, otherLocation))
  const mapCenter = location ?? otherLocation
  const center: Coordinates = mapCenter ? [mapCenter.longitude, mapCenter.latitude] : fallback.coordinates

  useLayoutEffect(() => {
    if (!editing) return
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [editing])

  function openPicker() {
    setDraft(location)
    setError('')
    setEditing(true)
  }

  function cancelPicker() {
    setEditing(false)
    setDraft(null)
    setError('')
  }

  function selectSaved(saved: SavedLocation) {
    const selectionError = endpointSelectionError(saved, otherLocation)
    if (selectionError) {
      setError(selectionError)
      return
    }
    onSavedLocation(saved)
    cancelPicker()
    onConfirmed?.()
  }

  function confirmDraft() {
    const selectionError = endpointSelectionError(draft, otherLocation)
    if (!draft || selectionError) {
      setError(selectionError)
      return
    }
    const saved = savedLocations.find((item) => sameEndpoint(item, draft))
    if (saved && saved.label === draft.label.trim()) {
      onSavedLocation(saved)
    } else {
      onChange({ ...draft, label: draft.label.trim() })
      if (!sameEndpoint(draft, location)) onSaveNewLocationChange(false)
    }
    cancelPicker()
    onConfirmed?.()
  }

  const draftError = endpointSelectionError(draft, otherLocation)

  function savedChoices(inDialog: boolean) {
    if (savedLocations.length === 0) return null

    return (
      <div className="endpoint-saved">
        <span>Lugares salvos</span>
        <div className="endpoint-saved-choices">
          {savedLocations.map((saved) => {
            const unavailable = Boolean(endpointSelectionError(saved, otherLocation))
            return (
              <button
                key={saved.id}
                type="button"
                className="endpoint-saved-chip"
                disabled={unavailable}
                title={unavailable ? 'Este local não pode ser usado neste percurso.' : saved.label}
                onClick={() => {
                  if (inDialog) {
                    setDraft({
                      label: saved.label,
                      latitude: saved.latitude,
                      longitude: saved.longitude,
                    })
                    setError('')
                  } else {
                    selectSaved(saved)
                  }
                }}
              >
                {saved.name}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <section className={`endpoint-location-field endpoint-card endpoint-card--${kind}${confirmed ? ' is-confirmed' : ''}`}>
      <div className="endpoint-heading">
        <span className="endpoint-route-icon" aria-hidden="true">
          {kind === 'origin' ? (
            <svg viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="8" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
          )}
        </span>
        <div>
          <strong>{label}</strong>
          <small>{kind === 'origin' ? 'De onde a carta parte' : 'Onde a carta chega'}</small>
        </div>
        {confirmed && <span className="endpoint-check" aria-label="Local confirmado">✓</span>}
      </div>

      {confirmed && location ? (
        <>
          <div className="endpoint-confirmed-info">
            <div>
              <strong>{matchedSaved?.name || location.label}</strong>
              {matchedSaved && matchedSaved.name !== location.label && <small>{location.label}</small>}
              <span>Local confirmado</span>
            </div>
            <button type="button" className="endpoint-change" onClick={openPicker} aria-label={`Alterar ${label.toLowerCase()}`}>
              Alterar
            </button>
          </div>
          {canSave && !matchedSaved && (
            <label className="save-new-option">
              <input
                type="checkbox"
                checked={saveNewLocation}
                onChange={(event) => onSaveNewLocationChange(event.target.checked)}
              />
              <span>Salvar este lugar na minha conta</span>
            </label>
          )}
        </>
      ) : (
        <>
          {savedChoices(false)}
          <button
            id={`route-select-${kind}`}
            type="button"
            className="endpoint-map-choice"
            onClick={openPicker}
          >
            <span className="endpoint-map-choice-icon" aria-hidden="true">⌖</span>
            <span>
              <strong>Escolher {label.toLowerCase()} no mapa</strong>
              <small>Pesquise ou marque um ponto.</small>
            </span>
            <span aria-hidden="true">›</span>
          </button>
          {location && <p className="location-picker-error" role="status">{endpointSelectionError(location, otherLocation)}</p>}
          {error && !editing && <p className="location-picker-error" role="status">{error}</p>}
        </>
      )}

      {editing && (
        <dialog
          ref={dialogRef}
          className="endpoint-location-dialog"
          aria-labelledby={titleId}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
              event.preventDefault()
            }
          }}
          onCancel={(event) => {
            event.preventDefault()
            cancelPicker()
          }}
        >
          <header className="endpoint-dialog-heading">
            <div>
              <span>{kind === 'origin' ? 'Ponto de partida' : 'Destino da aventura'}</span>
              <h2 id={titleId}>{kind === 'origin' ? 'Escolha a origem' : 'Escolha o destino'}</h2>
              <p>Marque um ponto e confirme o local da entrega.</p>
            </div>
            <button type="button" className="endpoint-dialog-close" aria-label="Fechar seletor" onClick={cancelPicker}>×</button>
          </header>
          <div className="endpoint-dialog-content">
            {savedChoices(true)}
            <LocationPicker
              center={center}
              location={draft ?? undefined}
              onChange={(value) => {
                if (value.latitude === undefined || value.longitude === undefined) return
                setDraft({ label: value.label, latitude: value.latitude, longitude: value.longitude })
                setError('')
              }}
              onClear={() => setDraft(null)}
              openByDefault
              confirmSelection
            />
            {draft && (
              <div className="endpoint-draft-preview" aria-live="polite">
                <span>Local selecionado</span>
                <strong>{draft.label || 'Informe o nome do local'}</strong>
                <small>{draft.latitude.toFixed(5)}, {draft.longitude.toFixed(5)}</small>
              </div>
            )}
            {(error || (draft && draftError)) && (
              <p className="location-picker-error" role="status">{error || draftError}</p>
            )}
          </div>
          <footer className="endpoint-dialog-actions">
            <button type="button" className="button secondary" onClick={cancelPicker}>Cancelar</button>
            <button type="button" className="button primary" disabled={Boolean(draftError)} onClick={confirmDraft}>Confirmar local</button>
          </footer>
        </dialog>
      )}
    </section>
  )
}
