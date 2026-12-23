import { useEffect, useState } from 'react'
import type { AdminUserSummary } from '../../domain/delivery/types'
import type { ActiveMapDelivery } from '../../domain/account/types'
import { ApiError, fetchAdminMap, fetchAdminUsers, fetchSentCount } from '../../services/api'
import { ActiveDeliveriesMap } from '../account/ActiveDeliveriesMap'
import { activeMapColors, visibleAdminRoutes } from '../account/activeMapRoutes'

export interface AdminPanelProps {
  token: string
  onUnauthorized: () => void
}

export function AdminOverview({ token, onUnauthorized, revision }: AdminPanelProps & { revision: number }) {
  const [search, setSearch] = useState('')
  const [users, setUsers] = useState<AdminUserSummary[]>([])
  const [user, setUser] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [metrics, setMetrics] = useState<{ total: number; arrived: number; opened: number } | null>(null)
  const count = metrics?.total ?? null
  const [error, setError] = useState('')
  const [searching, setSearching] = useState(true)
  const [searchError, setSearchError] = useState(false)
  const invalid = Boolean(from && to && from > to)

  useEffect(() => {
    let current = true
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetchAdminUsers(token, search)
        if (current) setUsers(response.data)
      } catch (caught) {
        if (!current) return
        if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
        else setSearchError(true)
      } finally {
        if (current) setSearching(false)
      }
    }, 300)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [token, search, onUnauthorized])

  useEffect(() => {
    let current = true
    setMetrics(null)
    setError('')
    if (invalid) return
    fetchSentCount(token, user, from, to).then(({ data }) => {
      if (current) setMetrics(data)
    }).catch((caught) => {
      if (!current) return
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError('Não foi possível contar as cartas.')
    })
    return () => { current = false }
  }, [token, user, from, to, invalid, onUnauthorized, revision])

  return (
    <section className="admin-toolbar">
      <div className="admin-count" aria-live="polite">
        <strong>{count === null ? '—' : count.toLocaleString('pt-BR')}</strong>
        <div>
          <h2>{count === 1 ? 'Carta enviada' : 'Cartas enviadas'}</h2>
          <p>Viagens iniciadas no período, incluindo as já entregues. Datas em UTC.</p>
        </div>
      </div>
      {metrics && (
        <div className="beta-metrics">
          <span>Em trânsito <strong>{metrics.total - metrics.arrived}</strong></span>
          <span>Entregues <strong>{metrics.arrived}</strong></span>
          <span>Abertas <strong>{metrics.opened}</strong></span>
          <span>Abertura das entregues <strong>{metrics.arrived ? Math.round(metrics.opened / metrics.arrived * 100) + '%' : '—'}</strong></span>
        </div>
      )}
      <div className="admin-filter-row">
        <label>
          Buscar usuário
          <input
            type="search"
            placeholder="Nome ou e-mail"
            value={search}
            onChange={(event) => {
              setUser('')
              setUsers([])
              setSearching(true)
              setSearchError(false)
              setSearch(event.target.value)
            }}
          />
        </label>
        <label>
          Remetente
          <select value={user} onChange={(event) => setUser(event.target.value)}>
            <option value="">Todos, inclusive sem conta</option>
            {users.map((item) => (
              <option key={item.id} value={item.id}>{item.name} · {item.email}</option>
            ))}
          </select>
        </label>
        <label>
          Enviadas de
          <input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label>
          Até
          <input type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} />
        </label>
      </div>
      {searchError && <p role="alert">Não foi possível consultar os usuários.</p>}
      {searching && search && <p role="status">Buscando usuários…</p>}
      {search && !user && !searchError && !searching && (
        <p role="status">{users.length ? 'Selecione o remetente para filtrar.' : 'Nenhum usuário encontrado.'}</p>
      )}
      {invalid && <p role="alert">A data final deve ser igual ou posterior à inicial.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

export function AdminMap({ token, onUnauthorized }: AdminPanelProps) {
  const [deliveries, setDeliveries] = useState<ActiveMapDelivery[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let current = true
    let timer: number
    async function refresh() {
      try {
        const { data } = await fetchAdminMap(token)
        if (!current) return
        setDeliveries(visibleAdminRoutes(data))
        setError(false)
      } catch (caught) {
        if (!current) return
        if (caught instanceof ApiError && caught.status === 401) return onUnauthorized()
        setError(true)
      }
      if (current) {
        setLoading(false)
        timer = window.setTimeout(refresh, 30_000)
      }
    }
    void refresh()
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [token, onUnauthorized])

  return (
    <section className="admin-toolbar">
      <h2>Entregas em trânsito</h2>
      <p>Até cinco viagens com coordenadas, por ordem de chegada. Posições estimadas entre origem e destino. Atualização a cada 30 segundos.</p>
      {loading && <p role="status">Carregando rotas…</p>}
      {error && <p role="alert">Não foi possível atualizar as rotas. Tentaremos novamente em 30 segundos.</p>}
      {!loading && !error && !deliveries.length && <p>Não há viagens com coordenadas disponíveis agora.</p>}
      {deliveries.length > 0 && (
        <>
          <ActiveDeliveriesMap deliveries={deliveries} selectedId={selected} onSelect={setSelected} />
          <div className="admin-routes">
            {deliveries.map((item, i) => (
              <button
                type="button"
                key={item.public_id}
                style={{ borderLeftColor: activeMapColors[i] }}
                aria-pressed={selected === item.public_id}
                onClick={() => setSelected(selected === item.public_id ? null : item.public_id)}
              >
                <strong>{item.recipient_name} · {item.progress}%</strong>
                <span>{item.origin} → {item.destination}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
