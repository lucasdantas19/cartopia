import { courierJourneyAsset, type CourierOption } from '../../domain/delivery/couriers'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AttributionControl, LngLatBounds, Map, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import type { GeoJSONSource } from 'maplibre-gl'
import { createCourierAnimation } from './map/courierAnimation'
import { useCouriers } from '../../domain/delivery/CourierCatalog'
import { getMapPadding, hasMapDimensions, shouldFitRoute } from './map/mapViewport'
import type { DeliveryLocation } from '../../domain/delivery/locations'
import type { DeliveryRouteLeg } from '../../domain/delivery/types'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(mapWorkerUrl)

const mapStyle = 'https://tiles.openfreemap.org/styles/liberty'
const routeSourceId = 'cartopia-delivery-route'
const routeLayerId = 'cartopia-delivery-route-line'

interface DeliveryMapProps {
  origin: Omit<DeliveryLocation, 'code'> & { code: string }
  destination: Omit<DeliveryLocation, 'code'> & { code: string }
  stops?: Array<Omit<DeliveryLocation, 'code'> & { code: string; arrivesAt?: string }>
  routeLegs?: DeliveryRouteLeg[]
  hiddenStepsCount?: number
  destinationRevealed?: boolean
  nextStepArrivesAt?: string | null
  courier: string
  startsAt: string
  arrivesAt: string
}

function createMarkerElement(kind: 'origin' | 'destination', label: string): HTMLDivElement {
  const element = document.createElement('div')
  element.className = `delivery-map-marker ${kind}`
  element.setAttribute('aria-label', label)
  element.setAttribute('role', 'img')
  return element
}

function createCourierElement(courierOption: CourierOption): HTMLDivElement {
  const element = document.createElement('div')
  element.className = 'delivery-map-marker courier'
  element.setAttribute('aria-label', `Entregador ${courierOption.label}`)
  element.setAttribute('role', 'img')

  const image = document.createElement('img')
  image.src = courierJourneyAsset(courierOption, window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  image.alt = ''
  image.draggable = false
  image.addEventListener('error', () => {
    const fallback = image.dataset.fallback ?? courierOption.iconAsset
    if (image.getAttribute('src') !== fallback) {
      image.src = fallback
      return
    }
    image.remove()
    element.classList.add('fallback')
    element.textContent = '✉'
  })
  element.appendChild(image)

  return element
}

export function DeliveryMap({ origin, destination, stops = [], routeLegs = [], hiddenStepsCount = 0, destinationRevealed = true, nextStepArrivesAt, courier, startsAt, arrivesAt }: DeliveryMapProps) {
  const { lookup: getCourier } = useCouriers()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<Map | null>(null)
  const markersRef = useRef<Marker[]>([])
  const courierMarkerRef = useRef<Marker | null>(null)
  const courierRef = useRef(getCourier(courier))
  const animationRef = useRef<ReturnType<typeof createCourierAnimation> | null>(null)
  const hasFittedRouteRef = useRef(false)
  const routeRef = useRef({ origin, destination, stops, routeLegs, hiddenStepsCount, destinationRevealed, startsAt, arrivesAt })
  const [mapError, setMapError] = useState(false)

  useEffect(() => {
    routeRef.current = { origin, destination, stops, routeLegs, hiddenStepsCount, destinationRevealed, startsAt, arrivesAt }
  }, [origin, destination, stops, routeLegs, hiddenStepsCount, destinationRevealed, startsAt, arrivesAt])

  useEffect(() => {
    courierRef.current = getCourier(courier)
    const marker = courierMarkerRef.current
    if (!marker) return

    const option = getCourier(courier)
    const element = marker.getElement()
    const image = element.querySelector('img')
    element.setAttribute('aria-label', `Entregador ${option.label}`)
    const src = courierJourneyAsset(option, window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    if (image) {
      image.dataset.fallback = option.iconAsset
      if (image.getAttribute('src') !== src) image.setAttribute('src', src)
    }
  }, [courier, getCourier])

  const fitRoute = useCallback((map: Map) => {
    const container = containerRef.current
    if (!container || !hasMapDimensions(container.clientWidth, container.clientHeight)) return false

    map.resize()
    const routeLocations = !routeRef.current.destinationRevealed
      ? [routeRef.current.origin, ...routeRef.current.stops]
      : [routeRef.current.origin, ...routeRef.current.stops, routeRef.current.destination]
    const coordinates = routeLocations.map((location) => location.coordinates)
    if (coordinates.length < 2) {
      map.flyTo({ center: coordinates[0], zoom: 8, duration: 0 })
      hasFittedRouteRef.current = true
      return true
    }
    const longitudes = coordinates.map(([longitude]) => longitude)
    const latitudes = coordinates.map(([, latitude]) => latitude)
    map.fitBounds(new LngLatBounds([[Math.min(...longitudes), Math.min(...latitudes)], [Math.max(...longitudes), Math.max(...latitudes)]]), {
      padding: getMapPadding(container.clientWidth, container.clientHeight),
      maxZoom: 12,
      duration: 0,
    })
    hasFittedRouteRef.current = true
    return true
  }, [])

  const drawRoute = useCallback((map: Map) => {
    const { origin: currentOrigin, destination: currentDestination, stops: currentStops, destinationRevealed: currentDestinationRevealed } = routeRef.current
    const routeLocations = [currentOrigin, ...currentStops, currentDestination]
    const visibleRouteLocations = !currentDestinationRevealed
      ? [currentOrigin, ...currentStops]
      : routeLocations
    const route = {
      type: 'Feature' as const,
      properties: {},
      geometry: {
        type: 'LineString' as const,
        coordinates: visibleRouteLocations.length > 1
          ? visibleRouteLocations.map((location) => location.coordinates)
          : [currentOrigin.coordinates, currentOrigin.coordinates],
      },
    }

    const source = map.getSource(routeSourceId)
    if (source?.type === 'geojson') {
      (source as GeoJSONSource).setData(route)
    } else {
      map.addSource(routeSourceId, { type: 'geojson', data: route })
      map.addLayer({
        id: routeLayerId,
        type: 'line',
        source: routeSourceId,
        paint: { 'line-color': '#e3b65d', 'line-width': 4, 'line-opacity': 0.9 },
      })
    }

    markersRef.current.forEach((marker) => marker.remove())
    markersRef.current = visibleRouteLocations.map((location, index) => {
      const isOrigin = index === 0
      const isDestination = currentDestinationRevealed && index === visibleRouteLocations.length - 1
      return new Marker({ element: createMarkerElement(isOrigin || !isDestination ? 'origin' : 'destination', `${isOrigin ? 'Origem' : isDestination ? 'Destino' : 'Parada'}: ${location.label}`) }).setLngLat(location.coordinates).addTo(map)
    })

    if (!courierMarkerRef.current) {
      courierMarkerRef.current = new Marker({ element: createCourierElement(courierRef.current) }).setLngLat(currentOrigin.coordinates).addTo(map)
    }

    animationRef.current?.stop()
    const animationPoints = [
      { coordinates: currentOrigin.coordinates, arrivesAt: routeRef.current.startsAt },
      ...currentStops.map((stop) => ({ coordinates: stop.coordinates, arrivesAt: stop.arrivesAt ?? routeRef.current.arrivesAt })),
      { coordinates: currentDestination.coordinates, arrivesAt: routeRef.current.arrivesAt },
    ]
    const animationLegs = animationPoints.slice(1).map((point, index) => ({
      origin: animationPoints[index].coordinates,
      destination: point.coordinates,
      startsAt: animationPoints[index].arrivesAt,
      arrivesAt: point.arrivesAt,
    })).filter((leg) => Date.parse(leg.arrivesAt) > Date.parse(leg.startsAt))

    animationRef.current = createCourierAnimation({
      marker: courierMarkerRef.current!,
      origin: currentOrigin.coordinates,
      destination: currentDestination.coordinates,
      startsAt: routeRef.current.startsAt,
      arrivesAt: routeRef.current.arrivesAt,
      legs: animationLegs.length === routeLocations.length - 1 ? animationLegs : routeRef.current.routeLegs.map((leg, index) => ({
        origin: routeLocations[index].coordinates,
        destination: routeLocations[index + 1].coordinates,
        startsAt: leg.starts_at,
        arrivesAt: leg.arrives_at,
      })),
      scheduler: {
        requestFrame: (callback) => window.requestAnimationFrame(callback),
        cancelFrame: (frame) => window.cancelAnimationFrame(frame),
        now: () => Date.now(),
        prefersReducedMotion: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      },
    })
    animationRef.current.start()

    // O acompanhamento atualiza o componente periodicamente. Não devemos
    // reposicionar o mapa a cada atualização, pois isso sobrescreve o zoom e
    // o deslocamento escolhidos pelo usuário.
    if (shouldFitRoute(hasFittedRouteRef.current)) fitRoute(map)
  }, [fitRoute])

  useEffect(() => {
    if (!containerRef.current) return

    let map: Map
    let resizeObserver: ResizeObserver | null = null

    try {
      map = new Map({
        container: containerRef.current,
        style: mapStyle,
        center: [0, 0],
        zoom: 10,
        attributionControl: false,
      })
      map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
      map.addControl(new AttributionControl({ compact: true, customAttribution: '© OpenFreeMap · © OpenStreetMap contributors' }))
      map.on('error', () => setMapError(true))
      map.once('load', () => drawRoute(map))
      mapRef.current = map

      resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
        map.resize()
        if (shouldFitRoute(hasFittedRouteRef.current) && map.isStyleLoaded()) fitRoute(map)
      })
      if (resizeObserver && containerRef.current) resizeObserver.observe(containerRef.current)

    } catch {
      window.setTimeout(() => setMapError(true), 0)
      return
    }

    return () => {
      resizeObserver?.disconnect()
      markersRef.current.forEach((marker) => marker.remove())
      markersRef.current = []
      animationRef.current?.stop()
      animationRef.current = null
      courierMarkerRef.current?.remove()
      courierMarkerRef.current = null
      map.remove()
      mapRef.current = null
    }
  }, [drawRoute, fitRoute])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (map.isStyleLoaded()) drawRoute(map)
  }, [drawRoute, origin, destination, stops, routeLegs, hiddenStepsCount, destinationRevealed])

  function recenterRoute() {
    const map = mapRef.current
    if (map) fitRoute(map)
  }

  const routeDescription = [origin.label, ...stops.map((stop) => stop.label), ...(destinationRevealed ? [destination.label] : ['destino surpresa'])].join(' → ')

  return <div className="delivery-map-wrapper">
    <div ref={containerRef} className="delivery-map" aria-label={destinationRevealed ? `Mapa da rota entre ${origin.label} e ${destination.label}` : `Mapa da rota desde ${origin.label}; destino final surpresa`} aria-describedby="delivery-map-route-description" />
    <p id="delivery-map-route-description" className="sr-only">Rota da entrega: {routeDescription}.</p>
    <button type="button" className="delivery-map-recenter" onClick={recenterRoute}>Centralizar rota</button>
    {(hiddenStepsCount > 0 || !destinationRevealed) && <p className="delivery-map-surprise" role="status">✦ {hiddenStepsCount > 0 ? 'A próxima parada será revelada quando a carta iniciar esse trecho.' : 'O destino final será revelado quando começar o último trecho.'}{nextStepArrivesAt && hiddenStepsCount > 0 ? ` Chegada prevista: ${new Date(nextStepArrivesAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}.` : ''}</p>}
    {mapError && <p className="delivery-map-fallback" role="status">O mapa não pôde ser carregado, mas o acompanhamento continua disponível.</p>}
  </div>
}
