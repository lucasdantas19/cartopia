import { useState } from 'react'
import { useCouriers } from '../../domain/delivery/CourierCatalog'
import type { AccessRole } from '../../domain/delivery/types'
import { canInviteLetterCreation } from '../../utils/letterReveal'

type VisualState = 'closed' | 'opening' | 'opened'

interface LetterRevealProps {
  courier: string
  accessRole: AccessRole
  canOpen: boolean
  opening: boolean
  message: string | null
  photos: { data: string; caption: string }[]
  recipientName: string
  senderName: string | null
  destination: string
  deliveredAt: string
  error: string
  onOpen: () => void
  onCreate: () => void
}

function EnvelopeScene({ message, photos, state, onOpened }: { message: string | null; photos: { data: string; caption: string }[]; state: VisualState; onOpened: () => void }) {
  return (
    <div className={`letter-stage ${state}`}>
      {message !== null && (
        <div className="letter-paper" onAnimationEnd={(event) => { if (event.animationName === 'paper-emerge') onOpened() }}>
          <p className="letter-label">Uma carta para você</p>
          <p className="letter-message">{message}</p>
          {photos.length > 0 && (
            <div className="letter-photo-gallery" aria-label="Fotos desta carta">
              {photos.map((photo, index) => (
                <figure className="polaroid" key={index}>
                  <img src={photo.data} alt={photo.caption || `Foto ${index + 1} da carta`} />
                  {photo.caption && <figcaption>{photo.caption}</figcaption>}
                </figure>
              ))}
            </div>
          )}
          <span className="letter-signature">Com carinho, Cartopia ✦</span>
        </div>
      )}
    <div className="envelope-body" aria-hidden="true">
      <span className="envelope-side envelope-side-left" />
      <span className="envelope-side envelope-side-right" />
      <span className="envelope-bottom" />
    </div>
      <div className="envelope-flap" aria-hidden="true">
        <span className="envelope-seal">✦</span>
      </div>
    </div>
  )
}

function initialVisualState(message: string | null): VisualState {
  if (message === null) return 'closed'

  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'opened' : 'opening'
}

export function LetterReveal({
  courier,
  accessRole,
  canOpen,
  opening,
  message,
  photos,
  recipientName,
  senderName,
  destination,
  deliveredAt,
  error,
  onOpen,
  onCreate,
}: LetterRevealProps) {
  const { lookup: getCourier } = useCouriers()
  const [visualState, setVisualState] = useState<VisualState>(() => initialVisualState(message))

  if (message !== null) {
    return (
      <article className="letter-reveal-card" aria-live="polite">
        <EnvelopeScene message={message} photos={photos} state={visualState} onOpened={() => setVisualState('opened')} />
        <section className="print-letter" aria-label="Versão para impressão">
          <header>
            <img className="print-brand" src="/brand/logo-horizontal.svg" alt="Cartopia" />
            <p>Uma carta para guardar</p>
          </header>
          <p className="print-destination">Para <strong>{recipientName}</strong></p>
          <p className="print-destination">Destino <strong>{destination}</strong></p>
          <p className="print-date">{new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(new Date(deliveredAt))}</p>
          <p className="print-message">{message}</p>
          {photos.length > 0 && (
            <div className="print-photo-gallery">
              {photos.map((photo, index) => (
                <figure className="polaroid" key={index}>
                  <img src={photo.data} alt={photo.caption || `Foto ${index + 1} da carta`} />
                  {photo.caption && <figcaption>{photo.caption}</figcaption>}
                </figure>
              ))}
            </div>
          )}
          <footer>Com carinho{senderName ? `, ${senderName}` : ''} · Cartopia</footer>
        </section>
        <button className="button secondary print-letter-action" type="button" onClick={() => window.print()}>
          Imprimir ou salvar como PDF
        </button>
        {canInviteLetterCreation(accessRole, message, visualState) && (
          <aside className="letter-create-invitation" aria-label="Criar uma carta">
            <div>
              <h2>Quer enviar uma surpresa também?</h2>
              <p>Escreva sua própria carta e escolha como ela vai chegar.</p>
            </div>
            <button className="button primary" type="button" onClick={onCreate}>
              Criar minha carta <span aria-hidden="true">→</span>
            </button>
          </aside>
        )}
      </article>
    )
  }

  if (canOpen) {
    return <section className="arrival-card" aria-live="polite">
      <img
        className="arrival-mascot"
        src={getCourier(courier).cardAsset}
        alt={getCourier(courier).label}
        onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = '/couriers/paper-swallow.svg' }}
      />
      <p className="arrival-kicker">A aventura terminou</p>
      <h2>Sua surpresa chegou!</h2>
      <p>O último carimbo foi registrado. A mensagem está pronta para ser descoberta.</p>
      <EnvelopeScene message={null} photos={[]} state="closed" onOpened={() => undefined} />
      <button className="button primary" type="button" disabled={opening} aria-busy={opening} onClick={onOpen}>
        {opening ? 'Abrindo minha carta…' : 'Abrir minha carta'}
      </button>
      {opening && <p className="letter-opening-status" role="status">Preparando a abertura da sua carta…</p>}
      {error && <p className="error-message" role="alert">{error}</p>}
    </section>
  }

  return <section className="message-card" aria-live="polite">
    <EnvelopeScene message={null} photos={[]} state="closed" onOpened={() => undefined} />
    <h2>A mensagem está viajando.</h2>
    <p>O courier ainda está percorrendo a rota. A carta será liberada quando chegar ao destino.</p>
    <button className="button primary" type="button" disabled>Aguardando chegada</button>
    {error && <p className="error-message" role="alert">{error}</p>}
  </section>
}
