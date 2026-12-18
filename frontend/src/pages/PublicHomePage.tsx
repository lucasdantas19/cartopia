import { useState } from 'react'
import type { FormEvent } from 'react'
import { parseDeliveryLink } from '../services/accessToken'

interface PublicHomePageProps {
  onCreate: () => void
  onTrack: (publicId: string, token: string, role: 'sender' | 'recipient') => void
  onAccount: () => void
}

export function PublicHomePage({ onCreate, onTrack, onAccount }: PublicHomePageProps) {
  const [deliveryLink, setDeliveryLink] = useState('')
  const [linkError, setLinkError] = useState('')

  function openDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const access = parseDeliveryLink(deliveryLink)
    if (!access) {
      setLinkError('Confira se o link está completo. Use o link recebido de quem enviou a carta.')
      return
    }
    setLinkError('')
    onTrack(access.publicId, access.token, access.role)
  }

  return (
    <div className="public-home">
      <header className="public-home-header">
        <a className="brand" href="/" aria-label="Cartopia, início">
          <img className="brand-logo" src="/brand/logo-horizontal.svg" alt="Cartopia" />
        </a>
        <nav aria-label="Navegação principal">
          <a href="#como-funciona">Como funciona</a>
          <button className="button secondary" type="button" onClick={onAccount}>Entrar</button>
        </nav>
      </header>

      <main>
        <section className="public-hero" aria-labelledby="public-title">
          <div className="public-hero-copy">
            <p className="eyebrow">Cartas que atravessam mundos</p>
            <h1 id="public-title">Seu carinho merece <em>uma jornada.</em></h1>
            <p className="lead">
              Escreva uma mensagem, escolha quem vai levá-la e acompanhe cada etapa
              até a surpresa chegar. Sem conta, sem complicação.
            </p>
            <div className="public-hero-actions">
              <button className="button primary" type="button" onClick={onCreate}>Criar minha carta <span aria-hidden="true">→</span></button>
              <a href="#como-funciona">Descubra como funciona</a>
            </div>
            <p className="public-guest-note"><span aria-hidden="true">✦</span> Grátis para começar. A pessoa que recebe não precisa se cadastrar.</p>
          </div>
          <div className="public-hero-art" aria-label="Uma carta viajando por uma rota de aventura">
            <div className="public-art-orbit public-art-orbit-one" />
            <div className="public-art-orbit public-art-orbit-two" />
            <div className="public-art-route"><span /><i>· · · · · · ·</i><b>✦</b></div>
            <div className="public-art-envelope"><span aria-hidden="true">✦</span></div>
            <span className="public-art-sticker public-art-sticker-one" aria-hidden="true">✦</span>
            <span className="public-art-sticker public-art-sticker-two" aria-hidden="true">✧</span>
            <p>Uma surpresa está a caminho</p>
          </div>
        </section>

        <section className="public-how" id="como-funciona" aria-labelledby="how-title">
          <div className="public-section-heading">
            <p className="eyebrow">Um caminho feito de carinho</p>
            <h2 id="how-title">Do seu coração até o de alguém.</h2>
          </div>
          <ol className="public-steps">
            <li><span>01</span><h3>Escreva</h3><p>Coloque em palavras o que você quer que essa pessoa saiba.</p></li>
            <li><span>02</span><h3>Prepare a viagem</h3><p>Escolha um entregador e crie uma rota direta ou cheia de paradas.</p></li>
            <li><span>03</span><h3>Acompanhe a surpresa</h3><p>Compartilhe o link. A aventura começa sem precisar criar uma conta.</p></li>
          </ol>
        </section>

        <section className="public-track" aria-labelledby="track-title">
          <div>
            <p className="eyebrow">Já tem um link?</p>
            <h2 id="track-title">Acompanhe sua carta</h2>
            <p>Use o link completo que chegou para você abrir a jornada.</p>
          </div>
          <form onSubmit={openDelivery} noValidate>
            <label htmlFor="public-delivery-link">Link da entrega</label>
            <div className="public-track-controls">
              <input id="public-delivery-link" type="url" value={deliveryLink} onChange={(event) => { setDeliveryLink(event.target.value); setLinkError('') }} placeholder="https://…/d/…#token=…" aria-describedby={linkError ? 'public-link-error' : undefined} />
              <button className="button primary" type="submit">Abrir jornada</button>
            </div>
            {linkError && <p className="field-error" id="public-link-error" role="alert">{linkError}</p>}
          </form>
        </section>
      </main>

      <footer className="public-home-footer">
        <span>Feito para transformar carinho em caminho.</span>
        <a href="/privacidade">Privacidade</a>
      </footer>
    </div>
  )
}
