import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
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
  initialCenter: { latitude: number; longitude: number }
  initialLocation: DeliveryLocation | null
  otherLocation: DeliveryLocation | null
  savedLocations?: SavedLocation[]
  onClose: () => void
  onSelect: (location: DeliveryLocation) => void
}

function placeLabel(feature: PlaceFeature) {
  return feature.properties?.full_address || feature.properties?.name || 'Lugar encontrado'
}

export function RealLocationPicker({ kind, initialLocation, otherLocation, savedLocations = [], onClose, onSelect }: Props) {
  const [query, setQuery] = useState(initialLocation?.label ?? '')
  const [results, setResults] = useState<PlaceFeature[]>([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const [locating, setLocating] = useState(false)
  const [manualLabel, setManualLabel] = useState(initialLocation?.label ?? '')
  const [address, setAddress] = useState(initialLocation?.label ?? '')
  const [nameChoice, setNameChoice] = useState<'address' | 'home' | 'work' | 'custom'>(initialLocation ? 'custom' : 'address')
  const [customName, setCustomName] = useState(initialLocation?.label ?? '')
  const [nameMenuOpen, setNameMenuOpen] = useState(false)
  const [manualLatitude, setManualLatitude] = useState(initialLocation ? String(initialLocation.latitude) : '')
  const [manualLongitude, setManualLongitude] = useState(initialLocation ? String(initialLocation.longitude) : '')

  useEffect(() => {
    setQuery(initialLocation?.label ?? '')
    setManualLabel(initialLocation?.label ?? '')
    setAddress(initialLocation?.label ?? '')
    setCustomName(initialLocation?.label ?? '')
    setNameChoice(initialLocation ? 'custom' : 'address')
    setNameMenuOpen(false)
    setManualLatitude(initialLocation ? String(initialLocation.latitude) : '')
    setManualLongitude(initialLocation ? String(initialLocation.longitude) : '')
    setResults([])
    setError('')
  }, [kind, initialLocation])

  async function useCurrentLocation() {
    setLocating(true)
    setError('')
    try {
      const location = await getCurrentLocation()
      if (otherLocation?.latitude === location.latitude && otherLocation.longitude === location.longitude) {
        setError('Sua localização coincide com o outro ponto da rota. Escolha um ponto diferente.')
        return
      }
      onSelect(location)
    } catch (caught) {
      const reason = caught instanceof Error && ['permission', 'unavailable'].includes(caught.message)
        ? caught.message as 'permission' | 'unavailable'
        : 'failed'
      setError(currentLocationErrorMessage(reason))
    } finally {
      setLocating(false)
    }
  }

  function selectManualCoordinates() {
    const latitude = Number(manualLatitude)
    const longitude = Number(manualLongitude)
    if (!manualLabel.trim() || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      setError('Informe um nome e coordenadas válidas para selecionar o local.')
      return
    }
    if (otherLocation?.latitude === latitude && otherLocation.longitude === longitude) {
      setError('Escolha um ponto diferente do outro lugar da rota.')
      return
    }
    onSelect({ label: selectedName(), latitude, longitude })
  }

  function selectedName() {
    return (nameChoice === 'home' ? 'Minha casa' : nameChoice === 'work' ? 'Trabalho' : nameChoice === 'custom' ? customName : address || manualLabel || 'Local selecionado').trim()
  }

  async function searchPlaces() {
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
      if (!features.length) setError('Nenhum lugar encontrado. Tente outra busca.')
    } catch {
      setError('Não foi possível pesquisar agora. Tente novamente.')
    } finally {
      setSearching(false)
    }
  }

  function selectResult(feature: PlaceFeature) {
    const coordinates = feature.geometry?.coordinates
    if (!coordinates) return

    const location = {
      label: placeLabel(feature),
      latitude: coordinates[1],
      longitude: coordinates[0],
    }
    if (otherLocation?.latitude === location.latitude && otherLocation.longitude === location.longitude) {
      setError('Escolha um ponto diferente do outro lugar da rota.')
      return
    }
    if (otherLocation?.latitude === location.latitude && otherLocation.longitude === location.longitude) {
      setError('Escolha um ponto diferente do outro lugar da rota.')
      return
    }

    setAddress(location.label)
    setManualLabel(location.label)
    onSelect({ ...location, label: nameChoice === 'custom' ? customName : nameChoice === 'home' ? 'Minha casa' : nameChoice === 'work' ? 'Trabalho' : location.label })
  }

  return (
    <Modal animationType="slide" onRequestClose={onClose} visible>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>Cancelar</Text>
          </Pressable>
          <Text style={styles.title}>
            {kind === 'origin' ? 'Escolher origem' : kind === 'destination' ? 'Escolher destino' : 'Escolher parada'}
          </Text>
        </View>

        <Text style={styles.instruction}>Pesquise um endereço ou lugar real para a rota.</Text>

        <Text style={styles.savedTitle}>Endereço identificado</Text>
        <Text style={styles.resultText}>{address || 'Pesquise um endereço ou marque um ponto'}</Text>
        <Pressable accessibilityRole="button" onPress={() => setNameMenuOpen((open) => !open)} style={styles.saveAsButton}>
          <Text style={styles.saveAsLabel}>Salvar como</Text>
          <Text style={styles.resultText}>{nameChoice === 'home' ? 'Minha casa' : nameChoice === 'work' ? 'Trabalho' : nameChoice === 'custom' ? 'Personalizado' : 'Nome do endereço'}　⌄</Text>
        </Pressable>
        {nameMenuOpen ? (['Usar nome do endereço', 'Minha casa', 'Trabalho', 'Personalizado'] as const).map((title, index) => (
          <Pressable accessibilityRole="button" key={title} onPress={() => {
            setNameChoice((['address', 'home', 'work', 'custom'] as const)[index])
            setNameMenuOpen(false)
          }} style={styles.nameOption}><Text style={styles.resultText}>{title}</Text></Pressable>
        )) : null}
        {nameChoice === 'custom' ? <TextInput accessibilityLabel="Nome personalizado do local" onChangeText={setCustomName} placeholder="Digite um nome" style={styles.searchInput} value={customName} /> : null}

        <Pressable accessibilityRole="button" disabled={locating} onPress={() => void useCurrentLocation()} style={styles.currentLocationButton}>
          {locating ? <ActivityIndicator color="#7028E4" /> : <Text style={styles.currentLocationText}>⌖  Usar minha localização</Text>}
        </Pressable>

        {mapboxAccessToken ? (
          <View style={styles.searchArea}>
            <TextInput
              accessibilityLabel="Pesquisar lugar ou endereço"
              autoCorrect={false}
              onChangeText={setQuery}
              onSubmitEditing={() => void searchPlaces()}
              placeholder="Ex.: Parque da Jaqueira"
              returnKeyType="search"
              style={styles.searchInput}
              value={query}
            />
            <Pressable
              accessibilityRole="button"
              disabled={searching}
              onPress={() => void searchPlaces()}
              style={styles.searchButton}
            >
              {searching ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.searchButtonText}>Buscar</Text>
              )}
            </Pressable>
          </View>
        ) : (
          <Text style={styles.error}>
            Configure EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN para buscar lugares no navegador.
          </Text>
        )}

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        {savedLocations.length > 0 ? (
          <View style={styles.savedLocations}>
            <Text style={styles.savedTitle}>Locais salvos</Text>
            {savedLocations.map((location) => (
              <Pressable
                accessibilityRole="button"
                key={location.id}
                onPress={() => {
                  const selected = {
                    label: location.label,
                    latitude: location.latitude,
                    longitude: location.longitude,
                  }
                  if (otherLocation?.latitude === selected.latitude && otherLocation.longitude === selected.longitude) {
                    setError('Escolha um ponto diferente do outro lugar da rota.')
                    return
                  }
                  onSelect(selected)
                }}
                style={styles.savedLocation}
              >
                <Text style={styles.resultText}>{location.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={styles.manualCoordinates}>
          <Text style={styles.savedTitle}>Ou informe um ponto manualmente</Text>
          <TextInput accessibilityLabel="Nome do local manual" onChangeText={setManualLabel} placeholder="Nome do lugar" style={styles.searchInput} value={manualLabel} />
          <View style={styles.coordinateRow}>
            <TextInput accessibilityLabel="Latitude" keyboardType="decimal-pad" onChangeText={setManualLatitude} placeholder="Latitude" style={styles.coordinateInput} value={manualLatitude} />
            <TextInput accessibilityLabel="Longitude" keyboardType="decimal-pad" onChangeText={setManualLongitude} placeholder="Longitude" style={styles.coordinateInput} value={manualLongitude} />
          </View>
          <Pressable accessibilityRole="button" onPress={selectManualCoordinates} style={styles.manualButton}>
            <Text style={styles.manualButtonText}>Selecionar este ponto</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.results} keyboardShouldPersistTaps="always">
          {results.map((feature, index) => (
            <Pressable
              accessibilityRole="button"
              key={feature.id ?? index}
              onPress={() => selectResult(feature)}
              style={styles.result}
            >
              <Text style={styles.resultText}>{placeLabel(feature)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fffaf4',
    flex: 1,
    padding: 18,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  closeButton: {
    minHeight: 48,
    justifyContent: 'center',
    paddingRight: 16,
  },
  closeText: {
    color: '#7c3aed',
    fontSize: 16,
    fontWeight: '700',
  },
  title: {
    color: '#241b35',
    fontSize: 22,
    fontWeight: '800',
  },
  instruction: {
    color: '#665d70',
    fontSize: 14,
    lineHeight: 21,
    marginVertical: 12,
  },
  searchArea: {
    flexDirection: 'row',
    gap: 8,
  },
  saveAsButton: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  saveAsLabel: {
    color: '#665d70',
    fontSize: 13,
  },
  nameOption: {
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 12,
  },
  searchInput: {
    backgroundColor: '#ffffff',
    borderColor: '#e5dcef',
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  searchButton: {
    alignItems: 'center',
    backgroundColor: '#7c3aed',
    borderRadius: 10,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
  },
  searchButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  currentLocationButton: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    minHeight: 42,
  },
  currentLocationText: {
    color: '#7028E4',
    fontSize: 14,
    fontWeight: '700',
  },
  error: {
    color: '#b42318',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 12,
  },
  results: {
    gap: 8,
    paddingTop: 16,
  },
  savedLocations: {
    gap: 8,
    paddingTop: 14,
  },
  savedTitle: {
    color: '#6D607D',
    fontSize: 13,
    fontWeight: '700',
  },
  manualCoordinates: {
    gap: 8,
    paddingTop: 14,
  },
  coordinateRow: {
    flexDirection: 'row',
    gap: 8,
  },
  coordinateInput: {
    backgroundColor: '#ffffff',
    borderColor: '#e5dcef',
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  manualButton: {
    alignItems: 'center',
    backgroundColor: '#7c3aed',
    borderRadius: 10,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 12,
  },
  manualButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  savedLocation: {
    backgroundColor: '#ffffff',
    borderColor: '#e8dff3',
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 12,
  },
  result: {
    backgroundColor: '#ffffff',
    borderColor: '#e5dcef',
    borderRadius: 10,
    borderWidth: 1,
    minHeight: 48,
    justifyContent: 'center',
    padding: 12,
  },
  resultText: {
    color: '#241b35',
    fontSize: 14,
  },
})
