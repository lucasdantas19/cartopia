import { useEffect, useRef, useState } from 'react'
import { useCouriers } from '../../domain/delivery/CourierCatalog'

export function LetterDemo({ onCreate }: { onCreate: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { active } = useCouriers()
  const [stage, setStage] = useState<'idle' | 'travel' | 'arrived' | 'open'>('idle')

  useEffect(() => {
    if (stage !== 'travel') return
    const timer = window.setTimeout(() => setStage('arrived'), 3500)
    return () => window.clearTimeout(timer)
  }, [stage])

  return (
    <>
      <button className="button secondary" type="button" onClick={() => {
        setStage('travel')
        dialog.current?.showModal()
      }}>
        Experimentar uma carta
      </button>
      <dialog
        ref={dialog}
        className="letter-demo"
        aria-labelledby="demo-title"
        onClose={() => setStage('idle')}
      >
        <button className="demo-close" aria-label="Fechar demonstração" onClick={() => dialog.current?.close()}>×</button>
        <p className="eyebrow">Demonstração · sem envio real</p>
        <h2 id="demo-title" aria-live="polite">
          {stage === 'travel' ? 'Uma surpresa a caminho' : stage === 'open' ? 'Para você' : 'Sua carta chegou!'}
        </h2>
        {stage === 'open' ? (
          <>
            <blockquote>
              Passei por uma livraria hoje e vi aquele livro que você vive me recomendando.
              Comprei dois cafés por costume. Saudades das nossas tardes.
              <footer>Com carinho, Bia</footer>
            </blockquote>
            <button className="button primary" onClick={onCreate}>Escrever minha carta →</button>
          </>
        ) : (
          <>
            <div className="demo-trip" data-flying={stage === 'travel'}>
              <img src={active[0].iconAsset} alt={active[0].label} />
            </div>
            <p>Ilha dos sonhos → Jardim das lembranças</p>
            <button
              className="button primary"
              onClick={() => setStage(stage === 'travel' ? 'arrived' : 'open')}
            >
              {stage === 'travel' ? 'Pular viagem' : 'Abrir minha carta'}
            </button>
          </>
        )}
      </dialog>
    </>
  )
}
