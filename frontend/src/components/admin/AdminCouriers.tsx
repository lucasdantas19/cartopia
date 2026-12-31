import { useEffect, useState, type FormEvent } from 'react'
import { getCourier, type CourierRecord } from '../../domain/delivery/couriers'
import { useCouriers } from '../../domain/delivery/CourierCatalog'
import { ApiError, changeCourier } from '../../services/api'
import type { AdminPanelProps } from './AdminOverview'

const blank = { code: '', label: '', description: '', motto: '', art: 'custom', active: true }

export function AdminCouriers({ token, onUnauthorized }: AdminPanelProps) {
  const { records, setRecords, failed, active } = useCouriers()
  const [draft, setDraft] = useState<CourierRecord | null>(null)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [animationFile, setAnimationFile] = useState<File | null>(null)
  const [animationPreview, setAnimationPreview] = useState<string | null>(null)
  const [removeAnimation, setRemoveAnimation] = useState(false)

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview)
    }
  }, [imagePreview])

  useEffect(() => {
    return () => {
      if (animationPreview) URL.revokeObjectURL(animationPreview)
    }
  }, [animationPreview])

  function selectImage(file: File | null) {
    setImageFile(file)
    setImagePreview(file ? URL.createObjectURL(file) : null)
  }

  function selectAnimation(file: File | null) {
    setAnimationFile(file)
    setAnimationPreview(file ? URL.createObjectURL(file) : null)
  }

  function open(item?: CourierRecord) {
    setError('')
    setNotice('')
    setEditing(Boolean(item))
    setDraft(item ?? blank)
    selectImage(null)
    selectAnimation(null)
    setRemoveAnimation(false)
  }

  async function save(item: CourierRecord, method: 'POST' | 'PUT' | 'DELETE') {
    if (method === 'DELETE' && !window.confirm(`Remover ${item.label} das novas entregas? As cartas existentes serão preservadas.`)) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data } = await changeCourier(token, item, method, imageFile, animationFile, removeAnimation)
      setRecords(data)
      setDraft(null)
      selectImage(null)
      selectAnimation(null)
      setRemoveAnimation(false)
      setNotice(method === 'DELETE' ? 'Entregador removido das novas entregas.' : 'Entregador salvo.')
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) return onUnauthorized()
      const fields = caught instanceof ApiError ? caught.fields : null
      setError(fields ? Object.values(fields).flat().join(' ') : 'Não foi possível alterar o catálogo.')
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft) return
    if (!editing && !imageFile) {
      setError('Escolha uma imagem para o novo entregador.')
      return
    }
    void save(draft, editing ? 'PUT' : 'POST')
  }

  if (failed) return <p role="alert">Não foi possível carregar o catálogo. Recarregue a página.</p>
  if (!records.length) return <p role="status">Carregando entregadores…</p>

  return (
    <section className="admin-toolbar">
      <div className="admin-users-heading">
        <h2>Entregadores ativos ({active.length})</h2>
        {!draft && (
          <button type="button" className="button primary" disabled={busy} onClick={() => open()}>
            Adicionar entregador
          </button>
        )}
      </div>
      {draft && (
        <form className="admin-courier-form" onSubmit={submit}>
          <h3>{editing ? 'Editar entregador' : 'Novo entregador'}</h3>
          <label>
            Código permanente
            <input
              required
              disabled={editing}
              maxLength={48}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              placeholder="Ex.: gato-azul"
              value={draft.code}
              onChange={(event) => setDraft({ ...draft, code: event.target.value })}
            />
          </label>
          {([
            ['label', 'Nome', 60],
            ['description', 'Descrição', 160],
            ['motto', 'Lema', 100],
          ] as const).map(([field, label, max]) => (
            <label key={field}>
              {label}
              <input
                required
                maxLength={max}
                value={draft[field]}
                onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
              />
            </label>
          ))}
          <label className="admin-courier-image-field">
            Imagem do entregador {!editing && <small>(obrigatória)</small>}
            <input
              className="sr-only"
              type="file"
              required={!editing}
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => selectImage(event.target.files?.[0] ?? null)}
            />
            <span className="admin-courier-upload">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
              </svg>
              <strong>{imageFile ? 'Trocar imagem' : 'Escolher imagem'}</strong>
              <span>{imageFile?.name ?? 'Clique para selecionar um arquivo'}</span>
              <small>PNG, JPG ou WebP · até 5 MB</small>
            </span>
          </label>
          {(imagePreview || draft.image_url || editing) && (
            <div className="admin-courier-image-preview">
              <img
                src={imagePreview ?? draft.image_url ?? getCourier(draft.art).cardAsset}
                alt={`Prévia da imagem de ${draft.label || 'entregador'}`}
              />
              <span>Imagem do catálogo</span>
            </div>
          )}
          <label className="admin-courier-image-field">
            Animação da viagem (opcional)
            <input
              className="sr-only"
              type="file"
              accept="image/gif,image/webp"
              onChange={(event) => {
                selectAnimation(event.target.files?.[0] ?? null)
                event.target.value = ''
                setRemoveAnimation(false)
              }}
            />
            <span className="admin-courier-upload">
              <strong>{animationFile ? 'Trocar animação' : 'Escolher animação'}</strong>
              <span>{animationFile?.name ?? 'Clique para selecionar um arquivo'}</span>
              <small>GIF ou WebP animado · até 5 MB · prefira fundo transparente</small>
            </span>
          </label>
          {!removeAnimation && (animationPreview || draft.animation_url) && (
            <div className="admin-courier-image-preview">
              <img src={animationPreview ?? draft.animation_url ?? ''} alt="Prévia da animação" />
              <span>Prévia da viagem</span>
              <button
                type="button"
                className="text-button danger"
                onClick={() => {
                  selectAnimation(null)
                  setRemoveAnimation(true)
                }}
              >
                Remover animação
              </button>
            </div>
          )}
          <div className="admin-actions">
            <button className="button primary" disabled={busy}>
              {draft.active ? 'Salvar' : 'Salvar e reativar'}
            </button>
            <button className="text-button" type="button" disabled={busy} onClick={() => {
              setDraft(null)
              selectImage(null)
              selectAnimation(null)
              setRemoveAnimation(false)
              setError('')
            }}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      {error && <p className="error-message" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <div className="admin-courier-grid">
        {records.map((item) => (
          <article className="admin-delivery-card" key={item.code}>
            <img src={item.image_url || getCourier(item.art).cardAsset} alt="" />
            <h3>{item.label}</h3>
            <small>{item.code} · {item.active ? 'Ativo' : 'Removido'}</small>
            <p>{item.description}</p>
            <em>“{item.motto}”</em>
            <div className="admin-actions">
              <button type="button" className="button secondary" disabled={busy || !!draft} onClick={() => open(item)}>
                {item.active ? 'Editar' : 'Reativar'}
              </button>
              {item.active && (
                <button
                  type="button"
                  className="text-button danger"
                  disabled={busy || !!draft || active.length === 1}
                  onClick={() => void save(item, 'DELETE')}
                >
                  Remover
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
