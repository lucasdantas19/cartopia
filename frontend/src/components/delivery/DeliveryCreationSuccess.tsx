import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { AccessRole } from '../../domain/delivery/types'
import { whatsappShareUrl } from '../../domain/delivery/shareLinks'

interface CreatedDelivery {
  publicId: string
  recipientUrl: string
  senderUrl: string
  recipientToken: string
  senderToken: string
}

interface DeliveryCreationSuccessProps {
  created: CreatedDelivery
  copied: AccessRole | null
  copyError: AccessRole | null
  onCopy: (url: string, role: AccessRole) => void
  onTrack: (publicId: string, token: string, role?: AccessRole) => void
  onCreateAnother: () => void
}

export function DeliveryCreationSuccess({ created, copied, copyError, onCopy, onTrack, onCreateAnother }: DeliveryCreationSuccessProps) {
  const [recipientQrCodeUrl, setRecipientQrCodeUrl] = useState<string | null>(null)
  const [senderQrCodeUrl, setSenderQrCodeUrl] = useState<string | null>(null)
  const [qrCodeError, setQrCodeError] = useState(false)

  useEffect(() => {
    let active = true
    setRecipientQrCodeUrl(null)
    setSenderQrCodeUrl(null)
    setQrCodeError(false)

    const options = {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 320,
      color: {
        dark: '#24172d',
        light: '#ffffff',
      },
    } as const

    Promise.all([
      QRCode.toDataURL(created.recipientUrl, options),
      QRCode.toDataURL(created.senderUrl, options),
    ])
      .then(([recipientDataUrl, senderDataUrl]) => {
        if (!active) return
        setRecipientQrCodeUrl(recipientDataUrl)
        setSenderQrCodeUrl(senderDataUrl)
      })
      .catch(() => {
        if (active) setQrCodeError(true)
      })

    return () => {
      active = false
    }
  }, [created.recipientUrl, created.senderUrl])

  async function shareRecipientLink() {
    if (!navigator.share) {
      onCopy(created.recipientUrl, 'recipient')
      return
    }
    try {
      await navigator.share({
        title: 'Uma carta para você',
        text: 'Uma surpresa está a caminho! Acompanhe a viagem e abra sua carta quando ela chegar. 💌',
        url: created.recipientUrl,
      })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        onCopy(created.recipientUrl, 'recipient')
      }
    }
  }

  return (
    <section className="success-card">
      <header className="success-confirmation">
        <img className="success-brand-logo" src="/brand/logo-horizontal.svg" alt="Cartopia" />
        <p className="success-kicker">A aventura está em andamento</p>
        <h1>Uma carta partiu!</h1>
        <p className="lead">Sua carta já está a caminho. Compartilhe o link para que alguém especial acompanhe a surpresa.</p>
      </header>

      <section className="success-share-section" aria-labelledby="success-share-title">
        <h2 id="success-share-title">Compartilhe a surpresa</h2>
        <div className="success-share-actions">
          <button
            className="button primary success-share-action"
            type="button"
            aria-label="Compartilhar com o destinatário"
            onClick={() => void shareRecipientLink()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="18" cy="5" r="2.5" />
              <circle cx="6" cy="12" r="2.5" />
              <circle cx="18" cy="19" r="2.5" />
              <path d="m8.3 10.8 7.4-4.6M8.3 13.2l7.4 4.6" />
            </svg>
            <span>Compartilhar</span>
          </button>
          <a
            className="button secondary success-share-action success-share-whatsapp"
            href={whatsappShareUrl(created.recipientUrl)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Compartilhar pelo WhatsApp"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20.2 11.7a8.2 8.2 0 0 1-12.1 7.2l-4.2 1.1L5 16a8.2 8.2 0 1 1 15.2-4.3Z" />
              <path d="M9 8.2c.2-.4.5-.4.8-.4h.5c.2 0 .4.1.5.4l.7 1.7c.1.2.1.4-.1.6l-.6.7c-.2.2-.1.4 0 .6.5.9 1.3 1.6 2.2 2 .2.1.4.1.6-.1l.8-.9c.2-.2.4-.2.6-.1l1.6.8c.2.1.3.3.3.5 0 .5-.2 1-.6 1.3-.5.4-1.1.6-1.8.5-1.1-.2-2.4-.9-3.7-2-1-.9-1.8-2.1-2.1-3.2-.2-.8 0-1.5.3-2Z" />
            </svg>
            <span>WhatsApp</span>
          </a>
        </div>
        <div className="share-box">
          <div>
            <label htmlFor="recipient-share-link">Ou envie este link</label>
            <input id="recipient-share-link" className="share-link" readOnly value={created.recipientUrl} onFocus={(event) => event.currentTarget.select()} />
          </div>
          <button className="button secondary" type="button" onClick={() => onCopy(created.recipientUrl, 'recipient')}>
            {copied === 'recipient' ? 'Link copiado!' : 'Copiar link'}
          </button>
        </div>
        <p className="success-share-access-note">Quem tiver este link poderá acessar a entrega.</p>
        <button
          className="button secondary success-share-action success-print-trigger"
          type="button"
          disabled={!recipientQrCodeUrl}
          onClick={() => window.print()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
            <path d="M7 14h10v7H7zM17 11h.01" />
          </svg>
          <span>{recipientQrCodeUrl ? 'Imprimir cartão com QR' : 'Preparando cartão…'}</span>
        </button>
        {qrCodeError && <p className="error-message" role="status">Não foi possível preparar o QR code para impressão.</p>}
      </section>

      <section className="success-qr-section" aria-labelledby="success-qr-title">
        <h2 id="success-qr-title">Acesse por QR code</h2>
        <p className="success-qr-intro">Cada código abre uma visão diferente da carta.</p>
        <div className="success-qr-grid">
          <article className="success-qr-card">
            <h3>Para o destinatário</h3>
            <p>Abra a carta e acompanhe a viagem.</p>
            {recipientQrCodeUrl ? (
              <img src={recipientQrCodeUrl} alt="QR code de acesso do destinatário" />
            ) : (
              <span className="success-qr-loading" role="status">Preparando QR code…</span>
            )}
          </article>
          <article className="success-qr-card">
            <h3>Para você, remetente</h3>
            <p>Acompanhe a entrega e veja o andamento.</p>
            {senderQrCodeUrl ? (
              <img src={senderQrCodeUrl} alt="QR code de acompanhamento do remetente" />
            ) : (
              <span className="success-qr-loading" role="status">Preparando QR code…</span>
            )}
          </article>
        </div>
        <p className="success-qr-privacy">Os códigos dão acesso a links privados. Compartilhe cada um apenas com a pessoa correspondente.</p>
      </section>

      <article className="success-print-card" aria-label="Cartão para compartilhar a carta">
        <header>
          <img src="/brand/logo-horizontal.svg" alt="Cartopia" />
          <p>Uma surpresa está a caminho</p>
          <h1>Você recebeu uma carta!</h1>
        </header>
        {recipientQrCodeUrl && <img className="success-print-qr" src={recipientQrCodeUrl} alt="QR code para abrir e acompanhar a carta" />}
        <p className="success-print-instructions">Aponte a câmera do celular para acompanhar a viagem e abrir sua carta quando ela chegar.</p>
        <p className="success-print-order">Pedido {created.publicId}</p>
        <p className="success-print-privacy">Este QR code dá acesso à carta. Compartilhe-o apenas com o destinatário.</p>
      </article>

      <section className="success-tracking-section" aria-labelledby="success-tracking-title">
        <div className="success-tracking-heading">
          <span className="success-tracking-icon" aria-hidden="true">⌁</span>
          <div>
            <h2 id="success-tracking-title">Acompanhar minha entrega</h2>
            <p>Veja por onde sua carta está passando.</p>
          </div>
        </div>
        <button className="button secondary" type="button" onClick={() => onTrack(created.publicId, created.senderToken, 'sender')}>
          Acompanhar minha entrega
        </button>
        <details className="success-more-options">
          <summary>Outras opções de acompanhamento</summary>
          <p>Guarde este link para acompanhar a viagem e saber quando a carta for aberta.</p>
          <div className="share-box">
            <input aria-label="Seu link de acompanhamento" className="share-link" readOnly value={created.senderUrl} onFocus={(event) => event.currentTarget.select()} />
            <button className="button secondary" type="button" onClick={() => onCopy(created.senderUrl, 'sender')}>
              {copied === 'sender' ? 'Link copiado!' : 'Copiar meu link'}
            </button>
          </div>
          <button className="text-button" type="button" onClick={() => onTrack(created.publicId, created.recipientToken, 'recipient')}>
            Ver como destinatário
          </button>
        </details>
      </section>

      {copied && <p className="success-feedback" role="status" aria-live="polite">Link copiado!</p>}
      {copyError && <p className="error-message" role="alert" aria-live="assertive">Selecione o link acima e copie manualmente.</p>}
      <button className="button secondary success-create-another" type="button" onClick={onCreateAnother}>
        Criar outra carta
      </button>
    </section>
  )
}
