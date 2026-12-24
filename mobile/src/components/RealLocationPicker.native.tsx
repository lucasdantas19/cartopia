import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import MapView, { type LatLng } from 'react-native-maps'
import { mapboxAccessToken } from '../config'
import { getCurrentLocation } from '../currentLocation'
import { currentLocationErrorMessage } from '../locationFeedback'
import type { DeliveryLocation, SavedLocation } from '../domain'

type PlaceFeature = {
  id?: string
  properties?: {
    name?: string
    full_address?: string
  }
  geometry?: {
    coordinates?: [number, number]
  }
}

type Props = {
  kind: 'origin' | 'destination' | 'stop'
  initialCenter: LatLng
  initialLocation: DeliveryLocation | null
  otherLocation: DeliveryLocation | null
  savedLocations?: SavedLocation[]
  onClose: () => void
  onSelect: (location: DeliveryLocation) => void
}

function placeLabel(feature: PlaceFeature) {
  return feature.properties?.full_address || feature.properties?.name || 'Lugar encontrado'
}

export function RealLocationPicker({ kind, initialCenter, initialLocation, otherLocation, savedLocations = [], onClose, onSelect }: Props) {
  const mapRef = useRef<MapView>(null)
  const [point, setPoint] = useState<LatLng>(initialLocation ?? initialCenter)
  const [label, setLabel] = useState(initialLocation?.label ?? 'Local selecionado no mapa')
  const [address, setAddress] = useState(initialLocation?.label ?? '')
  const [nameChoice, setNameChoice] = useState<'address' | 'home' | 'work' | 'custom'>(initialLocation ? 'custom' : 'address')
  const [customName, setCustomName] = useState(initialLocation?.label ?? '')
  const [nameMenuOpen, setNameMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceFeature[]>([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const [locating, setLocating] = useState(false)

  useEffect(() => {
    setPoint(initialLocation ?? initialCenter)
    setLabel(initialLocation?.label ?? 'Local selecionado no mapa')
    setAddress(initialLocation?.label ?? '')
    setCustomName(initialLocation?.label ?? '')
    setNameChoice(initialLocation ? 'custom' : 'address')
    setNameMenuOpen(false)
    setQuery(initialLocation?.label ?? '')
    setResults([])
    setError('')
    if (initialLocation) {
      mapRef.current?.animateToRegion({
        latitude: initialLocation.latitude,
        longitude: initialLocation.longitude,
        latitudeDelta: 0.03,
        longitudeDelta: 0.03,
      }, 250)
    }
  }, [kind, initialLocation, initialCenter])

  useEffect(() => {
    if (!point || !mapboxAccessToken) return
    let active = true
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ longitude: String(point.longitude), latitude: String(point.latitude), access_token: mapboxAccessToken, language: 'pt' })
        const response = await fetch(`https://api.mapbox.com/search/geocode/v6/reverse?${params}`)
        if (!response.ok) return
        const payload = await response.json() as { features?: PlaceFeature[] }
        const identified = payload.features?.[0] ? placeLabel(payload.features[0]) : ''
        if (!active || !identified) return
        setAddress(identified)
        if (nameChoice === 'address') setLabel(identified)
      } catch {
        // The map selection remains usable when reverse geocoding is unavailable.
      }
    }, 350)
    return () => { active = false; clearTimeout(timer) }
  }, [point, nameChoice])

  function choosePoint(coordinate: LatLng) {
    setPoint(coordinate)
    setAddress('')
    setLabel('Local selecionado no mapa')
    setNameChoice('address')
    setResults([])
    setError('')
  }

  async function useCurrentLocation() {
    setLocating(true)
    setError('')
    try {
      const location = await getCurrentLocation()
      setPoint(location)
      setLabel(location.label)
      setAddress(location.label)
      setNameChoice('address')
      setQuery(location.label)
      setResults([])
      mapRef.current?.animateToRegion({ ...location, latitudeDelta: 0.03, longitudeDelta: 0.03 }, 350)
    } catch (caught) {
      const reason = caught instanceof Error && ['permission', 'unavailable'].includes(caught.message)
        ? caught.message as 'permission' | 'unavailable'
        : 'failed'
      setError(currentLocationErrorMessage(reason))
    } finally {
      setLocating(false)
    }
  }

  async function searchPlaces() {
    if (!mapboxAccessToken) return
    const search = query.trim()
    if (search.length < 3) {
      setError('Digite pelo menos 3 caracteres para pesquisar.')
      return
    }

    setSearching(true)
    setError('')
    setResults([])
    try {
      const params = new URLSearchParams({
        q: search,
        access_token: mapboxAccessToken,
        autocomplete: 'false',
        limit: '5',
        language: 'pt',
      })
      const response = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?${params}`)
      if (!response.ok) throw new Error('Place search failed')

      const payload = await response.json() as { features?: PlaceFeature[] }
      const features = (payload.features ?? []).filter((feature) => {
        const coordinates = feature.geometry?.coordinates
        return coordinates?.length === 2 && coordinates.every(Number.isFinite)
      })
      setResults(features)
      if (!features.length) setError('Nenhum lugar encontrado. Você também pode tocar no mapa.')
    } catch {
      setError('Não foi possível pesquisar agora. Tente escolher o ponto no mapa.')
    } finally {
      setSearching(false)
    }
  }

  function selectResult(feature: PlaceFeature) {
    const coordinates = feature.geometry?.coordinates
    if (!coordinates) return

    const selected = { latitude: coordinates[1], longitude: coordinates[0] }
    setPoint(selected)
    setLabel(placeLabel(feature))
    setAddress(placeLabel(feature))
    setNameChoice('address')
    setQuery(placeLabel(feature))
    setResults([])
    setError('')
    Keyboard.dismiss()
    mapRef.current?.animateToRegion({ ...selected, latitudeDelta: 0.03, longitudeDelta: 0.03 }, 350)
  }

  function confirm() {
    const name = (
      nameChoice === 'home' ? 'Minha casa'
        : nameChoice === 'work' ? 'Trabalho'
          : nameChoice === 'custom' ? customName.trim() || initialLocation?.label || label
            : label || address || 'Local selecionado no mapa'
    ).trim()
    if (name.length > 160) {
      setError('O nome deve ter até 160 caracteres.')
      return
    }
    if (otherLocation?.latitude === point.latitude && otherLocation.longitude === point.longitude) {
      setError('Escolha um ponto diferente do outro lugar da rota.')
      return
    }

    Keyboard.dismiss()
    onSelect({ label: name, latitude: point.latitude, longitude: point.longitude })
  }

  return (
    <Modal animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen" visible>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.container}
        >
          <View style={styles.mapContainer}>
            <MapView
              initialRegion={{
                latitude: initialLocation?.latitude ?? initialCenter.latitude,
                longitude: initialLocation?.longitude ?? initialCenter.longitude,
                latitudeDelta: initialLocation ? 0.03 : 0.08,
                longitudeDelta: initialLocation ? 0.03 : 0.08,
              }}
              onRegionChangeComplete={(region) => setPoint({
                latitude: region.latitude,
                longitude: region.longitude,
              })}
              ref={mapRef}
              style={styles.map}
            >
            </MapView>
            <View pointerEvents="none" style={styles.centerMarker}>
              <View style={[styles.markerDot, kind === 'destination' ? styles.destinationMarker : undefined]} />
            </View>
            <View style={styles.searchOverlay}>
              <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={onClose} style={styles.backButton}>
                <Text style={styles.backText}>‹</Text>
              </Pressable>
              {mapboxAccessToken ? (
                <View style={styles.searchBox}>
                  <TextInput
                    accessibilityLabel="Pesquisar endereço"
                    autoCorrect={false}
                    onChangeText={(value) => {
                      setQuery(value)
                      setResults([])
                    }}
                    onSubmitEditing={() => void searchPlaces()}
                    placeholder="Buscar endereço"
                    returnKeyType="search"
                    style={styles.searchInput}
                    value={query}
                  />
                  <Pressable accessibilityRole="button" disabled={searching} onPress={() => void searchPlaces()} style={styles.searchButton}>
                    {searching ? <ActivityIndicator color="#7028E4" size="small" /> : <Text style={styles.searchButtonText}>Buscar</Text>}
                  </Pressable>
                  {results.length > 0 || error ? (
                    <View style={styles.suggestions}>
                      {results.map((feature, index) => (
                        <Pressable accessibilityRole="button" key={feature.id ?? index} onPress={() => selectResult(feature)} style={styles.suggestion}>
                          <Text numberOfLines={2} style={styles.resultText}>{placeLabel(feature)}</Text>
                        </Pressable>
                      ))}
                      {!results.length && error ? <Text style={styles.inlineMessage}>{error}</Text> : null}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Usar minha localização" disabled={locating} onPress={() => void useCurrentLocation()} style={styles.locateButton}>
              {locating ? <ActivityIndicator color="#7028E4" size="small" /> : <Text style={styles.locateText}>⌖</Text>}
            </Pressable>
          </View>

          <View style={styles.footer}>
            {savedLocations.length > 0 ? (
              <ScrollView
                horizontal
                keyboardShouldPersistTaps="handled"
                showsHorizontalScrollIndicator={false}
                style={styles.savedLocations}
              >
                {savedLocations.map((location) => (
                  <Pressable
                    accessibilityRole="button"
                    key={location.id}
                    onPress={() => {
                      if (otherLocation?.latitude === location.latitude && otherLocation.longitude === location.longitude) {
                        setError('Escolha um ponto diferente do outro lugar da rota.')
                        return
                      }
                      Keyboard.dismiss()
                      onSelect({
                        label: location.label,
                        latitude: location.latitude,
                        longitude: location.longitude,
                      })
                    }}
                    style={styles.savedLocation}
                  >
                    <Text style={styles.savedLocationText}>{location.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
            <Text style={styles.stepLabel}>{kind === 'origin' ? 'LOCAL DE PARTIDA' : kind === 'destination' ? 'LOCAL DE DESTINO' : 'PARADA'}</Text>
            <Text accessibilityLabel="Endereço selecionado" numberOfLines={1} style={styles.addressText}>{address || (point ? 'Local selecionado no mapa' : 'Escolha um local')}</Text>
            <Pressable accessibilityRole="button" onPress={() => setNameMenuOpen((open) => !open)} style={styles.saveAsButton}>
              <Text style={styles.saveAsLabel}>Salvar como...</Text>
              <Text numberOfLines={1} style={styles.saveAsValue}>{nameChoice === 'home' ? 'Minha casa' : nameChoice === 'work' ? 'Trabalho' : nameChoice === 'custom' ? customName || 'Personalizado' : 'Nome do endereço'}　⌄</Text>
            </Pressable>
            {nameMenuOpen ? (
              <View style={styles.nameOptions}>
                {([
                  ['address', 'Usar nome do endereço'],
                  ['home', 'Minha casa'],
                  ['work', 'Trabalho'],
                  ['custom', 'Personalizado'],
                ] as const).map(([choice, title]) => (
                  <Pressable accessibilityRole="button" key={choice} onPress={() => {
                    setNameChoice(choice)
                    if (choice === 'address') setLabel(address || 'Local selecionado no mapa')
                    setNameMenuOpen(false)
                  }} style={styles.nameOption}>
                    <Text style={styles.resultText}>{title}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {nameChoice === 'custom' ? <TextInput accessibilityLabel="Nome personalizado do local" maxLength={160} onChangeText={setCustomName} placeholder="Digite um nome" style={styles.nameInput} value={customName} /> : null}
            {error && !results.length ? <Text accessibilityRole="alert" numberOfLines={1} style={styles.inlineMessage}>{error}</Text> : null}
            <Pressable accessibilityRole="button" onPress={confirm} style={styles.confirmButton}>
              <Text style={styles.confirmText}>Confirmar local</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: '#fffaf4',
    flex: 1,
  },
  container: {
    flex: 1,
  },
  mapContainer: {
    flex: 7,
    minHeight: 220,
    position: 'relative',
  },
  map: {
    flex: 1,
  },
  centerMarker: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    left: '50%',
    marginLeft: -18,
    marginTop: -28,
    position: 'absolute',
    top: '50%',
    width: 36,
  },
  markerDot: {
    backgroundColor: '#7028E4',
    borderColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 3,
    elevation: 4,
    height: 24,
    shadowColor: '#251638',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    width: 24,
  },
  destinationMarker: {
    backgroundColor: '#FF526D',
  },
  searchOverlay: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    left: 14,
    position: 'absolute',
    right: 14,
    top: 12,
    zIndex: 2,
  },
  backButton: {
    alignItems: 'center',
    backgroundColor: '#fffaf4',
    borderRadius: 16,
    elevation: 3,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  backText: {
    color: '#241b35',
    fontSize: 32,
    lineHeight: 36,
    marginTop: -4,
  },
  searchBox: {
    backgroundColor: '#fffaf4',
    borderRadius: 16,
    elevation: 3,
    flex: 1,
    flexDirection: 'row',
    minHeight: 48,
    position: 'relative',
  },
  searchInput: {
    color: '#241b35',
    flex: 1,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  searchButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 58,
    paddingHorizontal: 10,
  },
  searchButtonText: {
    color: '#7028E4',
    fontSize: 13,
    fontWeight: '700',
  },
  suggestions: {
    backgroundColor: '#fffaf4',
    borderRadius: 12,
    elevation: 5,
    left: 0,
    maxHeight: 220,
    position: 'absolute',
    right: 0,
    top: 54,
  },
  suggestion: {
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  resultText: {
    color: '#241b35',
    fontSize: 14,
  },
  inlineMessage: {
    color: '#b42318',
    fontSize: 12,
    padding: 10,
  },
  locateButton: {
    alignItems: 'center',
    backgroundColor: '#fffaf4',
    borderRadius: 24,
    bottom: 18,
    elevation: 3,
    height: 48,
    justifyContent: 'center',
    position: 'absolute',
    right: 16,
    width: 48,
  },
  locateText: {
    color: '#7028E4',
    fontSize: 22,
  },
  footer: {
    backgroundColor: '#fffaf4',
    flex: 3,
    justifyContent: 'center',
    minHeight: 190,
    paddingHorizontal: 20,
    paddingBottom: 12,
    paddingTop: 12,
  },
  savedLocations: {
    flexGrow: 0,
    marginBottom: 6,
  },
  savedLocation: {
    backgroundColor: '#f0eafa',
    borderRadius: 10,
    justifyContent: 'center',
    marginRight: 8,
    minHeight: 42,
    paddingHorizontal: 12,
  },
  savedLocationText: {
    color: '#7028E4',
    fontSize: 13,
    fontWeight: '700',
  },
  stepLabel: {
    color: '#8a8092',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 5,
  },
  addressText: {
    color: '#241b35',
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 22,
  },
  nameInput: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    fontSize: 15,
    minHeight: 42,
    paddingHorizontal: 12,
  },
  saveAsButton: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 38,
  },
  saveAsLabel: {
    color: '#665d70',
    fontSize: 13,
  },
  saveAsValue: {
    color: '#7028E4',
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
  },
  nameOptions: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    marginBottom: 4,
  },
  nameOption: {
    justifyContent: 'center',
    minHeight: 38,
    paddingHorizontal: 12,
  },
  confirmButton: {
    alignItems: 'center',
    backgroundColor: '#7c3aed',
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 48,
    marginTop: 6,
  },
  confirmText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
})
