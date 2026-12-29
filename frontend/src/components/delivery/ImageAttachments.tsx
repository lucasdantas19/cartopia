import { useEffect, useRef, useState } from 'react'

export interface LetterPhoto {
  data: string
  caption: string
}

const maxPhotos = 3
const maxBytes = 550_000

async function preparePhoto(file: File, zoom: number, positionX: number, positionY: number): Promise<LetterPhoto> {
  const image = new Image()
  const objectUrl = URL.createObjectURL(file)
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('Não foi possível abrir esta imagem.'))
      image.src = objectUrl
    })
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 900
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Seu navegador não conseguiu preparar a imagem.')
    const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight) * zoom
    const width = image.naturalWidth * scale
    const height = image.naturalHeight * scale
    const offsetX = (width - canvas.width) * positionX / 100
    const offsetY = (height - canvas.height) * positionY / 100
    context.drawImage(image, -offsetX, -offsetY, width, height)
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
  const dragStart = useRef<{ x: number; y: number; positionX: number; positionY: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [sourceUrl, setSourceUrl] = useState('')
  const [zoom, setZoom] = useState(1)
  const [positionX, setPositionX] = useState(50)
  const [positionY, setPositionY] = useState(50)

  useEffect(() => () => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl)
  }, [sourceUrl])

  function add(files: FileList | null) {
    if (!files?.length) return
    setError('')
    if (files.length > 1) {
      setError('Adicione uma foto por vez para ajustar o enquadramento de cada imagem.')
      return
    }
    const file = files[0]
    if (!file) return
    setSelectedFile(file)
    setSourceUrl(URL.createObjectURL(file))
    setZoom(1)
    setPositionX(50)
    setPositionY(50)
    if (input.current) input.current.value = ''
  }

  async function saveCrop() {
    if (!selectedFile) return
    setError('')
    setBusy(true)
    try {
      const prepared = await preparePhoto(selectedFile, zoom, positionX, positionY)
      onChange([...photos, prepared])
      setSelectedFile(null)
      setSourceUrl('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível preparar a foto.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="letter-photo-editor" aria-labelledby="letter-photo-title">
      <div className="letter-photo-heading">
        <div>
          <h3 id="letter-photo-title">Fotos da carta <span>(opcional)</span></h3>
          <p>Até três imagens, apresentadas como lembranças Polaroid.</p>
        </div>
      </div>
      <input
        ref={input}
        className="letter-photo-input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Escolher fotos para a carta"
        onChange={(event) => void add(event.target.files)}
      />
      {selectedFile && (
        <div className="letter-photo-cropper">
          <div
            className="letter-photo-crop-frame"
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId)
              dragStart.current = { x: event.clientX, y: event.clientY, positionX, positionY }
            }}
            onPointerMove={(event) => {
              const start = dragStart.current
              if (!start) return
              const bounds = event.currentTarget.getBoundingClientRect()
              const nextX = start.positionX - (event.clientX - start.x) / bounds.width * 100
              const nextY = start.positionY - (event.clientY - start.y) / bounds.height * 100
              setPositionX(Math.max(0, Math.min(100, nextX)))
              setPositionY(Math.max(0, Math.min(100, nextY)))
            }}
            onPointerUp={() => {
              dragStart.current = null
            }}
            onPointerCancel={() => {
              dragStart.current = null
            }}
          >
            <img
              src={sourceUrl}
              alt="Enquadramento da foto selecionada"
              style={{
                objectPosition: `${positionX}% ${positionY}%`,
                transform: `scale(${zoom})`,
              }}
            />
          </div>
          <p className="letter-photo-crop-hint">Arraste a foto para escolher o enquadramento.</p>
          <label className="letter-photo-zoom-control">
            <span>
              <strong>Aproximar</strong>
              <output>{zoom.toFixed(2)}×</output>
            </span>
            <input
              type="range"
              min="1"
              max="2.5"
              step="0.05"
              value={zoom}
              aria-label="Zoom do enquadramento"
              onChange={(event) => setZoom(Number(event.target.value))}
            />
          </label>
          <details className="letter-photo-crop-controls">
            <summary>Controles precisos</summary>
            <label>
              <span>Horizontal <output>{Math.round(positionX)}%</output></span>
              <input
                type="range"
                min="0"
                max="100"
                value={positionX}
                onChange={(event) => setPositionX(Number(event.target.value))}
              />
            </label>
            <label>
              <span>Vertical <output>{Math.round(positionY)}%</output></span>
              <input
                type="range"
                min="0"
                max="100"
                value={positionY}
                onChange={(event) => setPositionY(Number(event.target.value))}
              />
            </label>
            <button
              className="button secondary letter-photo-center"
              type="button"
              onClick={() => {
                setZoom(1)
                setPositionX(50)
                setPositionY(50)
              }}
            >
              Centralizar foto
            </button>
          </details>
          <div className="letter-photo-crop-actions">
            <button
              className="button secondary"
              type="button"
              onClick={() => {
                setSelectedFile(null)
                setSourceUrl('')
              }}
            >
              Cancelar
            </button>
            <button
              className="button primary"
              type="button"
              disabled={busy}
              onClick={() => void saveCrop()}
            >
              {busy ? 'Preparando…' : 'Usar este enquadramento'}
            </button>
          </div>
        </div>
      )}
      <div className="letter-photo-previews">
        {!selectedFile && photos.length < maxPhotos && (
          <button
            type="button"
            className="letter-photo-add"
            disabled={busy}
            onClick={() => input.current?.click()}
            aria-label="Adicionar foto à carta"
          >
            <span className="letter-photo-add-picture" aria-hidden="true">
              <span className="letter-photo-add-icon">
                <svg viewBox="0 0 32 32" fill="none">
                  <path d="M5 10.5h5l2-3h8l2 3h5v15H5z" />
                  <circle cx="16" cy="17.5" r="5" />
                  <path d="M23.5 14h.01" />
                </svg>
              </span>
            </span>
            <span className="letter-photo-add-caption">{busy ? 'Preparando…' : 'Adicionar foto'}</span>
          </button>
        )}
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
