import { useRef, useState } from 'react'

export interface LetterPhoto {
  data: string
  caption: string
}

const maxPhotos = 3
const maxBytes = 550_000

async function preparePhoto(file: File): Promise<LetterPhoto> {
  const image = new Image()
  const objectUrl = URL.createObjectURL(file)
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('Não foi possível abrir esta imagem.'))
      image.src = objectUrl
    })
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Seu navegador não conseguiu preparar a imagem.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    let quality = 0.82
    let blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    while (blob && blob.size > maxBytes && quality > 0.42) {
      quality -= 0.1
      blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    }
    if (!blob || blob.size > maxBytes) throw new Error('Esta foto ficou grande demais. Tente uma imagem menor.')
    return {
      data: await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('Não foi possível preparar esta imagem.'))
        reader.readAsDataURL(blob)
      }),
      caption: '',
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function ImageAttachments({
  photos,
  onChange,
}: {
  photos: LetterPhoto[]
  onChange: (photos: LetterPhoto[]) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function add(files: FileList | null) {
    if (!files?.length) return
    setError('')
    const available = maxPhotos - photos.length
    if (files.length > available) {
      setError(`A carta aceita até ${maxPhotos} fotos.`)
      return
    }
    setBusy(true)
    try {
      const prepared = await Promise.all(Array.from(files).map(preparePhoto))
      onChange([...photos, ...prepared])
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível preparar a foto.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <section className="letter-photo-editor" aria-labelledby="letter-photo-title">
      <div className="letter-photo-heading">
        <div>
          <h3 id="letter-photo-title">Fotos da carta <span>(opcional)</span></h3>
          <p>Até três imagens, apresentadas como lembranças Polaroid.</p>
        </div>
        <button
          type="button"
          className="button secondary"
          disabled={busy || photos.length >= maxPhotos}
          onClick={() => input.current?.click()}
        >
          {busy ? 'Preparando…' : 'Adicionar foto'}
        </button>
      </div>
      <input
        ref={input}
        className="letter-photo-input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        aria-label="Escolher fotos para a carta"
        onChange={(event) => void add(event.target.files)}
      />
      <div className="letter-photo-previews">
        {photos.map((photo, index) => (
          <figure className="polaroid polaroid-preview" key={index}>
            <img src={photo.data} alt={photo.caption || `Prévia da foto ${index + 1}`} />
            <figcaption>
              <input
                aria-label={`Legenda da foto ${index + 1}`}
                maxLength={120}
                placeholder="Adicionar uma legenda"
                value={photo.caption}
                onChange={(event) => onChange(photos.map((item, itemIndex) =>
                  itemIndex === index ? { ...item, caption: event.target.value } : item))}
              />
              <button
                className="text-button danger"
                type="button"
                onClick={() => onChange(photos.filter((_, itemIndex) => itemIndex !== index))}
              >
                Remover
              </button>
            </figcaption>
          </figure>
        ))}
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
    </section>
  )
}
