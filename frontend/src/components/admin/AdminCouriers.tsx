import { useState, type FormEvent } from 'react'
import { couriers, getCourier, type CourierRecord } from '../../domain/delivery/couriers'
import { useCouriers } from '../../domain/delivery/CourierCatalog'
import { ApiError, changeCourier } from '../../services/api'
import type { AdminPanelProps } from './AdminOverview'

const blank = { code: '', label: '', description: '', motto: '', art: couriers[0].code, active: true }

export function AdminCouriers({ token, onUnauthorized }: AdminPanelProps) {
  const { records, setRecords, failed, active } = useCouriers()
  const [draft, setDraft] = useState<CourierRecord | null>(null)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function open(item?: CourierRecord) {
    setError('')
    setNotice('')
    setEditing(Boolean(item))
    setDraft(item ?? blank)
  }

  async function save(item: CourierRecord, method: 'POST' | 'PUT' | 'DELETE') {
    if (method === 'DELETE' && !window.confirm(`Remover ${item.label} das novas entregas? As cartas existentes serão preservadas.`)) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data } = await changeCourier(token, item, method)
      setRecords(data)
      setDraft(null)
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
    if (draft) void save(draft, editing ? 'PUT' : 'POST')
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
          <label>
            Ilustração
            <select value={draft.art} onChange={(event) => setDraft({ ...draft, art: event.target.value })}>
              {couriers.map((art) => <option key={art.code} value={art.code}>{art.label}</option>)}
            </select>
          </label>
          <div className="admin-actions">
            <img src={getCourier(draft.art).iconAsset} width="54" alt="" />
            <button className="button primary" disabled={busy}>
              {draft.active ? 'Salvar' : 'Salvar e reativar'}
            </button>
            <button className="text-button" type="button" disabled={busy} onClick={() => {
              setDraft(null)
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
            <img src={getCourier(item.art).cardAsset} alt="" />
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
