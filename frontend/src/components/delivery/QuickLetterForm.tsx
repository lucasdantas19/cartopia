import { useState, type FormEvent } from 'react'
import { useCouriers } from '../../domain/delivery/CourierCatalog'
import { quickDurations, quickLetter } from '../../domain/delivery/quickLetter'
import type { CreateDeliveryInput } from '../../domain/delivery/types'
import { ImageAttachments, type LetterPhoto } from './ImageAttachments'

interface Props {
  form: CreateDeliveryInput
  photos: LetterPhoto[]
  onPhotosChange: (photos: LetterPhoto[]) => void
  update: (field: keyof CreateDeliveryInput, value: string) => void
  send: (input: CreateDeliveryInput) => Promise<void>
  busy: boolean
  error: string
  customize: () => void
}

export function QuickLetterForm({ form, photos, onPhotosChange, update, send, busy, error, customize }: Props) {
  const [minutes, setMinutes] = useState<number>(15)
  const { active } = useCouriers()
  const courier = active.find((item) => item.code === form.courier) ?? active[0]
  function submit(event: FormEvent) {
    event.preventDefault()
    void send(quickLetter(form, minutes, courier.code))
  }

  return (
    <form className="quick-letter" onSubmit={submit}>
      <h1>Um carinho a caminho</h1>
      <label>
        Para quem?
        <input required maxLength={120} value={form.recipient_name}
          onChange={(event) => update('recipient_name', event.target.value)} />
      </label>
      <label>
        Sua mensagem
        <textarea required maxLength={10000} rows={5} value={form.message}
          onChange={(event) => update('message', event.target.value)} />
      </label>
      <ImageAttachments photos={photos} onChange={onPhotosChange} />
      <label>
        De (opcional)
        <input maxLength={120} value={form.sender_name ?? ''}
          onChange={(event) => update('sender_name', event.target.value)} />
      </label>
      <div className="quick-options">
        <img alt="" width="58" src={courier.iconAsset} />
        <label>
          Entregador
          <select value={courier.code} onChange={(event) => update('courier', event.target.value)}>
            {active.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
        </label>
        <label>
          Chegada em
          <select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
            {quickDurations.map((value, i) => (
              <option key={value} value={value}>{['1 minuto', '15 minutos', '1 hora', '24 horas'][i]}</option>
            ))}
          </select>
        </label>
      </div>
      <p>Viagem imaginária, sem senha. Depois de enviar, compartilhe o link privado com o destinatário.</p>
      {error && <p role="alert" className="error-message">{error}</p>}
      <button className="button primary" disabled={busy || !form.message.trim() || !form.recipient_name.trim()}>
        {busy ? 'Enviando…' : 'Enviar carta →'}
      </button>
      <button className="text-button" type="button" disabled={busy} onClick={customize}>
        Personalizar percurso e proteção
      </button>
    </form>
  )
}
