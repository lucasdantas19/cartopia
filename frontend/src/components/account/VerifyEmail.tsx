import { useState, type FormEvent } from 'react'
import { ApiError, verifyEmail } from '../../services/api'

export function VerifyEmail({ email, onVerified }: { email: string; onVerified: () => void }) {
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')

  async function handle(confirm: boolean) {
    setBusy(true)
    setFeedback('')
    try {
      await verifyEmail(confirm ? code : undefined)
      if (confirm) onVerified()
      else {
        setSent(true)
        setFeedback('Confira sua caixa de entrada. O código vale por 10 minutos.')
      }
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0
      if (status === 409) onVerified()
      else if (status === 429) setFeedback('Limite de tentativas atingido. Aguarde antes de tentar novamente.')
      else if (status === 422) setFeedback('Código inválido ou expirado.')
      else setFeedback('Confirmação indisponível no momento. Você ainda pode usar o link privado da carta.')
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void handle(true)
  }

  return (
    <form className="verify-email" onSubmit={submit}>
      <strong>Confirme seu e-mail para ver as cartas recebidas</strong>
      <span>Enviaremos um código para {email}. Nunca compartilhe o código.</span>
      {sent && (
        <label>
          Código de oito dígitos
          <input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}"
            maxLength={8} value={code} onChange={(event) => setCode(event.target.value)} />
        </label>
      )}
      {sent && <button className="button primary" disabled={busy}>Confirmar código</button>}
      <button type="button" className="button secondary" disabled={busy} onClick={() => void handle(false)}>
        {sent ? 'Reenviar código' : 'Enviar código'}
      </button>
      <span role="status">{feedback}</span>
    </form>
  )
}
