import { useEffect, useRef, useState } from 'react'

type DemoStage = 'idle' | 'travel' | 'arrived' | 'opening' | 'open'

const demoMessage = 'Oi, meu bem! Hoje o céu ficou todo cor-de-rosa no fim da tarde e eu queria muito dividir essa vista com você. Guardei esse pedacinho bonito do dia pra te lembrar que, mesmo de longe, sempre tem um carinho meu chegando aí. 🌷'

export function LetterDemo({ onCreate }: { onCreate: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [stage, setStage] = useState<DemoStage>('idle')

  useEffect(() => {
    if (stage !== 'travel') return

    const timer = window.setTimeout(() => setStage('arrived'), 3500)
    return () => window.clearTimeout(timer)
  }, [stage])

  function openLetter() {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setStage(prefersReducedMotion ? 'open' : 'opening')
  }

  return (
    <>
      <button
        className="button secondary"
        type="button"
        onClick={() => {
          setStage('travel')
          dialog.current?.showModal()
        }}
      >
        Experimentar uma carta
      </button>
      <dialog
        ref={dialog}
        className="letter-demo"
        aria-labelledby="demo-title"
        onClose={() => setStage('idle')}
      >
        <button
          className="demo-close"
          aria-label="Fechar demonstração"
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
        <p className="eyebrow">
          {stage === 'open' ? 'Uma lembrança para guardar' : 'Acompanhando como destinatário'}
        </p>
        <h2 id="demo-title" aria-live="polite">
          {stage === 'travel'
            ? 'Uma surpresa a caminho'
            : stage === 'arrived'
              ? 'Sua surpresa chegou!'
              : stage === 'opening'
                ? 'Abrindo sua carta…'
                : stage === 'open'
                  ? 'Um carinho para você'
                  : 'Sua carta chegou!'}
        </h2>

        {stage === 'travel' ? (
          <>
            <p className="demo-recipient-note">Bia preparou uma surpresa especial para você.</p>
            <div className="demo-map" role="img" aria-label="Mapa ilustrado: uma carta viaja de Casa da Bia até Jardim das Flores">
              <svg viewBox="0 0 300 140" aria-hidden="true" preserveAspectRatio="none">
                <path className="demo-map-road" d="M-12 28 C45 48 50 5 102 26 S172 57 210 29 S270 6 316 24" />
                <path className="demo-map-road" d="M-10 112 C42 91 68 128 113 108 S184 83 218 108 S277 129 314 104" />
                <path className="demo-map-road" d="M55 -8 C68 30 31 58 57 87 S94 120 83 148" />
                <path className="demo-map-road" d="M232 -8 C207 25 254 53 229 80 S210 119 244 148" />
                <path className="demo-map-route" d="M28 92 C72 110 76 40 120 64 S186 16 245 58 C263 70 270 88 276 92" />
                <circle className="demo-map-origin" cx="28" cy="92" r="7" />
                <circle className="demo-map-destination" cx="276" cy="92" r="8" />
                <g className="demo-map-letter">
                  <animateMotion
                    dur="3.5s"
                    fill="freeze"
                    path="M 28 92 C 72 110 76 40 120 64 S 186 16 245 58 C 263 70 270 88 276 92"
                  />
                  <circle r="13" />
                  <text x="0" y="5" textAnchor="middle">✉</text>
                </g>
              </svg>
              <span className="demo-map-label origin">Casa da Bia</span>
              <span className="demo-map-label destination">Jardim das Flores</span>
            </div>
            <p className="demo-recipient-status" role="status">O entregador está levando sua carta até você.</p>
            <button className="button primary" type="button" onClick={() => setStage('arrived')}>
              Pular viagem
            </button>
          </>
        ) : null}

        {stage === 'arrived' ? (
          <>
            <p className="demo-recipient-note">O último carimbo foi registrado. Sua mensagem está pronta para ser descoberta.</p>
            <div className="letter-stage closed" aria-hidden="true">
              <div className="envelope-body">
                <span className="envelope-side envelope-side-left" />
                <span className="envelope-side envelope-side-right" />
                <span className="envelope-bottom" />
              </div>
              <div className="envelope-flap"><span className="envelope-seal">✦</span></div>
            </div>
            <button className="button primary" type="button" onClick={openLetter}>
              Abrir minha carta
            </button>
          </>
        ) : null}

        {stage === 'opening' || stage === 'open' ? (
          <>
            <div
              className={`letter-stage ${stage === 'opening' ? 'opening' : 'opened'}`}
              onAnimationEnd={(event) => {
                if (event.animationName === 'paper-emerge') setStage('open')
              }}
            >
              <div className="letter-paper">
                <p className="letter-label">Uma carta para você</p>
                <p className="letter-message">{demoMessage}</p>
                <span className="letter-signature">Com carinho, Bia ✦</span>
              </div>
              <div className="envelope-body" aria-hidden="true">
                <span className="envelope-side envelope-side-left" />
                <span className="envelope-side envelope-side-right" />
                <span className="envelope-bottom" />
              </div>
              <div className="envelope-flap" aria-hidden="true">
                <span className="envelope-seal">✦</span>
              </div>
            </div>
            {stage === 'open' ? (
              <button className="button primary" type="button" onClick={onCreate}>
                Escrever minha carta →
              </button>
            ) : null}
          </>
        ) : null}
      </dialog>
    </>
  )
}
