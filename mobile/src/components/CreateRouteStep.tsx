import { Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import type { TextInputInstance } from 'react-native'
import { colors, fontFamilies, radii } from '../theme'
import type { DeliveryLocation, DeliveryMode, DestinationSource, SavedLocation } from '../domain'
import type { RecipientDeliveryOptions } from '../api'
import { FormSectionHeader } from './FormSectionHeader'
import { SelectedLocationCard } from './SelectedLocationCard'

type Props = {
  recipientOptions: RecipientDeliveryOptions | null
  destinationSource: DestinationSource
  deliveryMode: DeliveryMode
  origin: string
  destination: string
  originLocation: DeliveryLocation | null
  destinationLocation: DeliveryLocation | null
  savedLocations: SavedLocation[]
  savedOrigin?: SavedLocation
  savedDestination?: SavedLocation
  editingOrigin: boolean
  editingDestination: boolean
  showOriginCard: boolean
  showDestinationCard: boolean
  showOriginConfirmation: boolean
  originConfirmationAnimation: Animated.Value
  destinationError?: string
  originError?: string
  destinationInputRef: React.RefObject<TextInputInstance | null>
  onDestinationSourceChange: (source: DestinationSource) => void
  onOriginChange: (value: string) => void
  onDestinationChange: (value: string) => void
  onOriginLocationSelect: (location: SavedLocation) => void
  onDestinationLocationSelect: (location: SavedLocation) => void
  onConfirmOrigin: () => void
  onOriginMapOpen: () => void
  onDestinationMapOpen: () => void
  onOriginEdit: () => void
  onDestinationEdit: () => void
  onOriginKeep: () => void
  onDestinationKeep: () => void
  onOriginRemove: () => void
  onDestinationRemove: () => void
  onOriginLayout: (event: { nativeEvent: { layout: { y: number } } }) => void
  onDestinationLayout: (event: { nativeEvent: { layout: { y: number } } }) => void
}

export function CreateRouteStep({
  recipientOptions,
  destinationSource,
  deliveryMode,
  origin,
  destination,
  originLocation,
  destinationLocation,
  savedLocations,
  savedOrigin,
  savedDestination,
  editingOrigin,
  editingDestination,
  showOriginCard,
  showDestinationCard,
  showOriginConfirmation,
  originConfirmationAnimation,
  destinationError,
  originError,
  destinationInputRef,
  onDestinationSourceChange,
  onOriginChange,
  onDestinationChange,
  onOriginLocationSelect,
  onDestinationLocationSelect,
  onConfirmOrigin,
  onOriginMapOpen,
  onDestinationMapOpen,
  onOriginEdit,
  onDestinationEdit,
  onOriginKeep,
  onDestinationKeep,
  onOriginRemove,
  onDestinationRemove,
  onOriginLayout,
  onDestinationLayout,
}: Props) {
  return (
    <View>
      {recipientOptions?.available ? (
        <View style={styles.destinationOptions}>
          <FormSectionHeader first title="Preferência de destino" />
          <Pressable
            style={styles.destinationOption}
            onPress={() => onDestinationSourceChange('specific')}
          >
            <Text style={styles.destinationOptionTitle}>Escolher um lugar específico</Text>
            <Text style={styles.fieldHint}>Defina o destino desta carta agora.</Text>
          </Pressable>
          {recipientOptions.recipient_default_available ? (
            <Pressable
              style={styles.destinationOption}
              onPress={() => onDestinationSourceChange('recipient_default')}
            >
              <Text style={styles.destinationOptionTitle}>Endereço padrão do destinatário</Text>
              <Text style={styles.fieldHint}>O endereço fica protegido e é resolvido pela conta.</Text>
            </Pressable>
          ) : null}
          {recipientOptions.contact_preference_available ? (
            <Pressable
              style={styles.destinationOption}
              onPress={() => onDestinationSourceChange('contact_preference')}
            >
              <Text style={styles.destinationOptionTitle}>Preferência salva para você</Text>
              <Text style={styles.fieldHint}>Usar a configuração deixada para seu contato.</Text>
            </Pressable>
          ) : null}
          <Text style={styles.fieldHint}>
            Opção selecionada: {destinationSource === 'specific'
              ? 'lugar específico'
              : destinationSource === 'recipient_default'
                ? 'endereço padrão'
                : 'preferência salva'}
          </Text>
        </View>
      ) : null}

      <View onLayout={onOriginLayout}>
        <FormSectionHeader first icon="⌖" required title="Origem" />
        {deliveryMode === 'playful' ? (
          <>
            <TextInput
              accessibilityLabel="Origem lúdica"
              maxLength={160}
              onSubmitEditing={onConfirmOrigin}
              onChangeText={onOriginChange}
              placeholder="Ex.: Narnia"
              returnKeyType="next"
              style={styles.input}
              value={origin}
            />
            <Animated.View
              pointerEvents={showOriginConfirmation ? 'auto' : 'none'}
              style={[
                styles.originConfirmationSlot,
                {
                  height: originConfirmationAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 48],
                  }),
                  opacity: originConfirmationAnimation,
                },
              ]}
            >
              <Pressable
                accessibilityElementsHidden={!showOriginConfirmation}
                accessibilityRole="button"
                importantForAccessibility={showOriginConfirmation ? 'auto' : 'no-hide-descendants'}
                onPress={onConfirmOrigin}
                style={styles.confirmPlayfulOrigin}
              >
                <Text style={styles.confirmPlayfulOriginText}>
                  Confirmar partida e escolher destino
                </Text>
              </Pressable>
            </Animated.View>
          </>
        ) : showOriginCard && originLocation ? (
          <SelectedLocationCard
            endpoint="origem"
            label={savedOrigin?.name || originLocation.label}
            details={savedOrigin?.label || originLocation.label}
            onChange={onOriginEdit}
          />
        ) : (
          <>
            <Text style={styles.fieldHint}>Escolha no mapa de onde a carta vai partir.</Text>
            {savedLocations.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.savedLocations}
              >
                {savedLocations.map((location) => (
                  <Pressable
                    key={location.id}
                    accessibilityRole="button"
                    onPress={() => onOriginLocationSelect(location)}
                    style={styles.savedChoice}
                  >
                    <Text style={styles.savedChoiceText}>{location.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={onOriginMapOpen}
              style={styles.mapChoice}
            >
              <Text style={styles.mapChoiceIcon}>⌖</Text>
              <View style={styles.locationChoiceText}>
                <Text style={styles.locationChoiceName}>Escolher origem no mapa</Text>
                <Text style={styles.locationChoiceDescription}>
                  Pesquise um endereço ou marque um ponto.
                </Text>
              </View>
              <Text style={styles.mapChoiceArrow}>›</Text>
            </Pressable>
            {editingOrigin && originLocation ? (
              <View style={styles.locationEditActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={onOriginKeep}
                  style={styles.locationEditAction}
                >
                  <Text style={styles.locationEditText}>Manter seleção</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={onOriginRemove}
                  style={styles.locationEditAction}
                >
                  <Text style={styles.locationRemoveText}>Remover</Text>
                </Pressable>
              </View>
            ) : null}
          </>
        )}
        {originError ? <Text style={styles.fieldError}>{originError}</Text> : null}
      </View>

      <View onLayout={onDestinationLayout} style={styles.destinationSection}>
        <FormSectionHeader
          first
          icon="⌖"
          required={deliveryMode === 'playful' || destinationSource === 'specific'}
          title="Destino"
        />
        {deliveryMode === 'playful' ? (
          <TextInput
            accessibilityLabel="Destino lúdico"
            maxLength={160}
            onChangeText={onDestinationChange}
            placeholder="Ex.: O seu coração"
            ref={destinationInputRef}
            style={styles.input}
            value={destination}
          />
        ) : showDestinationCard && destinationSource === 'specific' && destinationLocation ? (
          <SelectedLocationCard
            endpoint="destino"
            label={savedDestination?.name || destinationLocation.label}
            details={savedDestination?.label || destinationLocation.label}
            onChange={onDestinationEdit}
          />
        ) : (
          <>
            <Text style={styles.fieldHint}>
              {destinationSource === 'specific'
                ? 'Escolha no mapa onde a carta vai chegar.'
                : 'O destino protegido será resolvido pela conta do destinatário.'}
            </Text>
            {destinationSource === 'specific' && savedLocations.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.savedLocations}
              >
                {savedLocations.map((location) => (
                  <Pressable
                    key={location.id}
                    accessibilityRole="button"
                    onPress={() => onDestinationLocationSelect(location)}
                    style={styles.savedChoice}
                  >
                    <Text style={styles.savedChoiceText}>{location.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
            {destinationSource === 'specific' ? (
              <Pressable
                accessibilityRole="button"
                onPress={onDestinationMapOpen}
                style={styles.mapChoice}
              >
                <Text style={styles.mapChoiceIcon}>⌖</Text>
                <View style={styles.locationChoiceText}>
                  <Text style={styles.locationChoiceName}>Escolher destino no mapa</Text>
                  <Text style={styles.locationChoiceDescription}>
                    Pesquise um endereço ou marque um ponto.
                  </Text>
                </View>
                <Text style={styles.mapChoiceArrow}>›</Text>
              </Pressable>
            ) : null}
            {editingDestination && destinationLocation && destinationSource === 'specific' ? (
              <View style={styles.locationEditActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={onDestinationKeep}
                  style={styles.locationEditAction}
                >
                  <Text style={styles.locationEditText}>Manter seleção</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={onDestinationRemove}
                  style={styles.locationEditAction}
                >
                  <Text style={styles.locationRemoveText}>Remover</Text>
                </Pressable>
              </View>
            ) : null}
          </>
        )}
        {destinationError ? <Text style={styles.fieldError}>{destinationError}</Text> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  destinationOptions: {
    marginTop: 12,
  },
  destinationOption: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    marginTop: 8,
    padding: 12,
  },
  destinationOptionTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 3,
  },
  fieldHint: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.ink,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  originConfirmationSlot: {
    overflow: 'hidden',
  },
  confirmPlayfulOrigin: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    marginTop: 8,
    minHeight: 40,
  },
  confirmPlayfulOriginText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  savedLocations: {
    marginBottom: 8,
    marginTop: 10,
  },
  savedChoice: {
    backgroundColor: '#f0eafa',
    borderColor: colors.line,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    marginRight: 8,
    minHeight: 42,
    paddingHorizontal: 12,
  },
  savedChoiceText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  mapChoice: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 76,
    marginTop: 10,
    padding: 14,
  },
  mapChoiceIcon: {
    color: colors.primary,
    fontSize: 28,
    marginRight: 12,
  },
  locationChoiceText: {
    flex: 1,
    paddingRight: 10,
  },
  locationChoiceName: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  locationChoiceDescription: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  mapChoiceArrow: {
    color: colors.primary,
    fontSize: 28,
  },
  locationEditActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  locationEditAction: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 4,
  },
  locationEditText: {
    color: colors.primary,
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
  },
  locationRemoveText: {
    color: colors.notification,
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
  },
  fieldError: {
    color: colors.notification,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 7,
  },
  destinationSection: {
    marginTop: 12,
  },
})
