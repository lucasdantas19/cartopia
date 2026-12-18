import { useRef, useState } from 'react'
import type { SavedRecipient } from '../../domain/account/types'

interface SavedRecipientPickerProps {
  recipients: SavedRecipient[]
  selectedId?: number
  onSelect: (recipient: SavedRecipient) => void
}

export function SavedRecipientPicker({ recipients, selectedId, onSelect }: SavedRecipientPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const toggleRef = useRef<HTMLButtonElement>(null)
  const normalizedQuery = query.trim().toLocaleLowerCase('pt-BR')
  const filtered = recipients.filter((recipient) => (
    [recipient.name, recipient.nickname, recipient.email]
      .some((value) => value?.toLocaleLowerCase('pt-BR').includes(normalizedQuery))
  ))

  function closePicker() {
    setOpen(false)
    setQuery('')
    toggleRef.current?.focus()
  }

  return (
    <div
      className="saved-recipient-picker"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false)
          setQuery('')
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          closePicker()
        }
      }}
    >
      <button
        ref={toggleRef}
        className="saved-recipient-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="saved-recipient-list"
        onClick={() => {
          if (open) closePicker()
          else setOpen(true)
        }}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
          <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M5 20v-2a7 7 0 0 1 14 0v2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        Pessoas salvas
      </button>
      <div id="saved-recipient-list" className="saved-recipient-list" hidden={!open}>
        {open && (
          <>
          {recipients.length > 5 && (
            <label className="saved-recipient-search">
              Buscar pessoa
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Nome ou e-mail"
                autoFocus
              />
            </label>
          )}
          {filtered.length ? filtered.map((recipient) => (
            <button
              key={recipient.id}
              className="saved-recipient-item"
              type="button"
              aria-pressed={recipient.id === selectedId}
              onClick={() => {
                onSelect(recipient)
                setOpen(false)
                setQuery('')
                window.requestAnimationFrame(() => document.getElementById('recipient_name')?.focus())
              }}
            >
              <span className="saved-recipient-initial" aria-hidden="true">
                {recipient.name.trim().charAt(0).toLocaleUpperCase('pt-BR')}
              </span>
              <span className="saved-recipient-copy">
                <strong>{recipient.name}</strong>
                {(recipient.nickname || recipient.email) && (
                  <small>{[recipient.nickname, recipient.email].filter(Boolean).join(' · ')}</small>
                )}
              </span>
              {recipient.id === selectedId && <span aria-hidden="true">✓</span>}
            </button>
          )) : <p className="saved-recipient-empty">Nenhuma pessoa encontrada.</p>}
          </>
        )}
      </div>
    </div>
  )
}
