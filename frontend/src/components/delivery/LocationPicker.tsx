import { useEffect, useId, useRef, useState } from 'react'
import { Map, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import type { Coordinates } from '../../domain/delivery/locations'
import type { CreateDeliveryStep } from '../../domain/delivery/types'
import { resolveMapboxAccessToken } from '../../config/runtimeConfig'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(mapWorkerUrl)

const mapStyle = 'https://tiles.openfreemap.org/styles/liberty'

interface LocationPickerProps {
  center: Coordinates
  location?: CreateDeliveryStep['location']
  onChange: (location: NonNullable<CreateDeliveryStep['location']>) => void
  onClear: () => void
  openByDefault?: boolean
  clearLabel?: string
  confirmSelection?: boolean
  triggerVariant?: 'default' | 'card'
  showCloseButton?: boolean
}

interface MapboxFeature {
  id?: string
  properties?: { name?: string; full_address?: string; place_formatted?: string }
  text?: string
  place_name?: string
  geometry?: { coordinates?: [number, number] }
}

export function LocationPicker({
  center, location, onChange, onClear, openByDefault = false,
  clearLabel = 'remover localização', confirmSelection = false,
  triggerVariant = 'default', showCloseButton = false,
}: LocationPickerProps) {
  const searchId = useId()
  const [open, setOpen] = useState(openByDefault)
  const [mapError, setMapError] = useState(false)
  const [mapReady, setMapReady] = useState(false)
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<MapboxFeature[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const mountedRef = useRef(true)
  const selectionRevision = useRef(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<Map | null>(null)
  const markerRef = useRef<Marker | null>(null)
  const locationRef = useRef(location)
  const centerRef = useRef(center)
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    if (confirmSelection && (
      locationRef.current?.latitude !== location?.latitude ||
      locationRef.current?.longitude !== location?.longitude
    )) {
      selectionRevision.current += 1
    }
    locationRef.current = location
    centerRef.current = center
    onChangeRef.current = onChange
  }, [location, center, onChange, confirmSelection])

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || location?.latitude === undefined || location.longitude === undefined) return
    const coordinates: Coordinates = [location.longitude, location.latitude]
    const marker = markerRef.current
    if (!marker) {
      markerRef.current = new Marker({ color: '#d96d5e' }).setLngLat(coordinates).addTo(map)
      if (confirmSelection) map.jumpTo({ center: coordinates, zoom: 12 })
      return
    }
    const previous = marker.getLngLat()
    if (previous.lng !== coordinates[0] || previous.lat !== coordinates[1]) {
      marker.setLngLat(coordinates)
      if (confirmSelection) map.jumpTo({ center: coordinates, zoom: 12 })
    }
  }, [location, mapReady, confirmSelection])

  useEffect(() => {
    if (!open || !containerRef.current) return

    let map: Map
    try {
      map = new Map({
        container: containerRef.current,
        style: mapStyle,
        center: locationRef.current?.longitude !== undefined && locationRef.current.latitude !== undefined ? [locationRef.current.longitude, locationRef.current.latitude] : centerRef.current,
        zoom: confirmSelection ? 11 : locationRef.current ? 8 : 2,
        attributionControl: { compact: true },
      })
      map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
      map.on('error', () => setMapError(true))

      map.once('load', () => {
        map.resize()
        window.requestAnimationFrame(() => map.resize())
        setMapReady(true)
        const current = locationRef.current
        if (current?.longitude !== undefined && current.latitude !== undefined) {
          markerRef.current = new Marker({ color: '#d96d5e' }).setLngLat([current.longitude, current.latitude]).addTo(map)
        }
      })
      map.on('click', (event) => {
        const coordinates: Coordinates = [event.lngLat.lng, event.lngLat.lat]
        markerRef.current?.remove()
        markerRef.current = new Marker({ color: '#d96d5e' }).setLngLat(coordinates).addTo(map)
        selectionRevision.current += 1
        setLocationError('')
        const next = {
          label: confirmSelection ? 'Ponto escolhido no mapa' : locationRef.current?.label || 'Ponto escolhido no mapa',
          longitude: coordinates[0],
          latitude: coordinates[1],
        }
        locationRef.current = next
        onChangeRef.current(next)
      })
    } catch {
      window.setTimeout(() => setMapError(true), 0)
      return
    }
    mapRef.current = map
    return () => {
      markerRef.current?.remove()
      markerRef.current = null
      map.remove()
      mapRef.current = null
    }
  }, [open, confirmSelection])

  async function searchPlaces() {
    const query = search.trim().replaceAll(';', '')
    const token = resolveMapboxAccessToken(import.meta.env)
    if (!token) {
      setSearchError('A pesquisa de lugares não está disponível agora. Escolha o ponto diretamente no mapa.')
      return
    }
    if (query.length < 3) {
      setSearchError('Digite pelo menos 3 caracteres para pesquisar.')
      return
    }

    setSearching(true)
    setSearchError('')
    setResults([])
    try {
      const params = new URLSearchParams({ q: query, access_token: token, autocomplete: 'false', limit: '5', language: 'pt' })
      const response = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?${params}`)
      if (!response.ok) throw new Error('Mapbox search failed')
      const payload = await response.json() as { features?: MapboxFeature[] }
      setResults(payload.features ?? [])
      if (!payload.features?.length) setSearchError('Nenhum lugar encontrado.')
    } catch {
      setSearchError('Não foi possível pesquisar esse lugar agora.')
    } finally {
      setSearching(false)
    }
  }

  function selectSearchResult(feature: MapboxFeature) {
    const coordinates = feature.geometry?.coordinates
    if (!coordinates) return
    selectionRevision.current += 1
    setLocationError('')
    const label = feature.properties?.full_address || feature.properties?.name || feature.place_name || feature.text || 'Lugar escolhido'
    locationRef.current = { label, longitude: coordinates[0], latitude: coordinates[1] }
    markerRef.current?.remove()
    const map = mapRef.current
    if (map) {
      markerRef.current = new Marker({ color: '#d96d5e' }).setLngLat(coordinates).addTo(map)
      map.flyTo({ center: coordinates, zoom: 12, duration: 500 })
    }
    onChange(locationRef.current)
    setSearch(label)
    setResults([])
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationError('Seu navegador não oferece geolocalização. Escolha um ponto no mapa.')
      return
    }
    setLocating(true)
    setLocationError('')
    const revision = ++selectionRevision.current
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!mountedRef.current) return
        setLocating(false)
        if (selectionRevision.current !== revision) return
        const next = {
          label: 'Minha localização',
          latitude: coords.latitude,
          longitude: coords.longitude,
        }
        const coordinates: Coordinates = [coords.longitude, coords.latitude]
        const map = mapRef.current
        locationRef.current = next
        if (map) {
          markerRef.current?.remove()
          markerRef.current = new Marker({ color: '#d96d5e' }).setLngLat(coordinates).addTo(map)
          map.jumpTo({ center: coordinates, zoom: 15 })
        }
        onChangeRef.current(next)
      },
      (error) => {
        if (!mountedRef.current) return
        setLocating(false)
        setLocationError(error.code === 1
          ? 'Permissão de localização negada. Escolha um ponto no mapa ou pesquise um endereço.'
          : 'Não foi possível obter sua localização. Tente novamente ou marque um ponto no mapa.')
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 },
    )
  }

  if (!open) {
    return (
      <button
        type="button"
        className={`location-picker-trigger${triggerVariant === 'card' ? ' location-picker-trigger-card' : ''}`}
        onClick={() => {
          setMapError(false)
          setMapReady(false)
          setOpen(true)
        }}
      >
        {triggerVariant === 'card' ? (
          <>
            <span className="location-picker-trigger-icon" aria-hidden="true">⌖</span>
            <span className="location-picker-trigger-copy">
              <strong>
                {location?.latitude !== undefined && location.longitude !== undefined
                  ? 'Localização escolhida'
                  : 'Escolher localização no mapa'}
              </strong>
              <small>
                {location?.latitude !== undefined && location.longitude !== undefined
                  ? location.label || 'Ponto marcado no mapa'
                  : 'Pesquise um endereço ou marque um ponto'}
              </small>
            </span>
            <span className="location-picker-trigger-action" aria-hidden="true">
              {location?.latitude !== undefined && location.longitude !== undefined ? 'Alterar' : '›'}
            </span>
          </>
        ) : (
          <>＋ escolher localização no mapa</>
        )}
      </button>
    )
  }

  const searchAvailable = Boolean(resolveMapboxAccessToken(import.meta.env))
  const hasCoordinates = location?.latitude !== undefined && location.longitude !== undefined
  return (
    <div className="location-picker">
      <div className="location-search" role="search">
        <label htmlFor={searchId}>Pesquisar lugar ou endereço</label>
        <div className="location-search-row">
          <input
            id={searchId}
            value={search}
            disabled={confirmSelection && !searchAvailable}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void searchPlaces()
              }
            }}
            placeholder="Ex.: Avenida Paulista, São Paulo"
          />
          <button
            type="button"
            className="button secondary"
            onClick={() => { void searchPlaces() }}
            disabled={searching || (confirmSelection && !searchAvailable)}
          >
            {searching ? 'Buscando…' : 'Buscar'}
          </button>
        </div>
        {confirmSelection && !searchAvailable && (
          <small className="location-search-unavailable">
            A busca está indisponível. Você pode marcar um ponto no mapa ou usar sua localização.
          </small>
        )}
        {results.length > 0 && (
          <div className="location-search-results" aria-label="Resultados da busca">
            {results.map((result, index) => (
              <button
                type="button"
                key={result.id ?? index}
                onClick={() => selectSearchResult(result)}
              >
                {result.properties?.full_address || result.properties?.name || result.place_name || result.text}
              </button>
            ))}
          </div>
        )}
        {searchError && <small className="location-picker-error" role="status">{searchError}</small>}
      </div>
      {confirmSelection && (
        <div className="location-picker-map-tools">
          <button
            type="button"
            className="button secondary"
            disabled={locating}
            onClick={useCurrentLocation}
          >
            {locating ? 'Localizando…' : '⌖ Usar minha localização'}
          </button>
          <small>Toque no mapa para posicionar o marcador.</small>
        </div>
      )}
      {locationError && <small className="location-picker-error" role="status">{locationError}</small>}
      <div className="location-picker-map-shell">
        <div ref={containerRef} className="location-picker-map" aria-label="Mapa para escolher a localização" />
        {!mapReady && !mapError && <p className="location-picker-status" role="status">Carregando mapa…</p>}
        {mapError && (
          <p className="location-picker-status error" role="status">
            Não foi possível carregar o mapa. {searchAvailable ? 'Você ainda pode pesquisar um lugar acima.' : 'Tente usar sua localização.'}
          </p>
        )}
      </div>
      {(hasCoordinates || showCloseButton) && (
        <div className="location-picker-fields">
          {hasCoordinates && (
            <input
              aria-label="Nome da localização"
              maxLength={160}
              value={location.label}
              placeholder="Nome do lugar ou momento"
              onChange={(event) => onChange({
                label: event.target.value,
                latitude: location.latitude,
                longitude: location.longitude,
              })}
            />
          )}
          {location && !confirmSelection && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setOpen(false)
                onClear()
              }}
            >
              {clearLabel}
            </button>
          )}
          {showCloseButton && (
            <button
              type="button"
              className="text-button location-picker-close"
              onClick={() => setOpen(false)}
            >
              Concluir escolha
            </button>
          )}
        </div>
      )}
    </div>
  )
}
