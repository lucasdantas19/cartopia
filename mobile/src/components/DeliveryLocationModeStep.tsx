import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontFamilies, radii } from '../theme'
import type { DeliveryMode } from '../domain'
import { FormSectionHeader } from './FormSectionHeader'

type Props = {
  deliveryMode: DeliveryMode
  onSelectReal: () => void
  onSelectPlayful: () => void
}

export function DeliveryLocationModeStep({
  deliveryMode,
  onSelectReal,
  onSelectPlayful,
}: Props) {
  return (
    <View style={styles.sectionCard}>
      <FormSectionHeader first icon="⌖" title="Tipo de local" />
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected: deliveryMode === 'real' }}
        onPress={onSelectReal}
        style={[
          styles.card,
          styles.realCard,
          deliveryMode === 'real' ? styles.selectedRealCard : undefined,
        ]}
      >
        <View style={styles.iconContainer}>
          <Text style={styles.realIcon}>⌖</Text>
        </View>
        <View style={styles.copy}>
          <Text style={styles.title}>Locais reais</Text>
          <Text style={styles.description}>Escolha endereços no mapa.</Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected: deliveryMode === 'playful' }}
        onPress={onSelectPlayful}
        style={[
          styles.card,
          styles.playfulCard,
          deliveryMode === 'playful' ? styles.selectedPlayfulCard : undefined,
        ]}
      >
        <View style={styles.iconContainer}>
          <Text style={styles.playfulIcon}>✦</Text>
        </View>
        <View style={styles.copy}>
          <Text style={styles.title}>Locais lúdicos</Text>
          <Text style={styles.description}>Invente os lugares da aventura.</Text>
        </View>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginBottom: 14,
    padding: 16,
  },
  card: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1.5,
    flexDirection: 'row',
    marginTop: 12,
    minHeight: 82,
    padding: 14,
  },
  realCard: {
    borderColor: colors.line,
  },
  playfulCard: {
    borderColor: colors.line,
  },
  selectedRealCard: {
    backgroundColor: colors.sand,
    borderColor: colors.primary,
    borderWidth: 2,
  },
  selectedPlayfulCard: {
    backgroundColor: colors.coralTint,
    borderColor: colors.coral,
    borderWidth: 2,
  },
  iconContainer: {
    alignItems: 'center',
    backgroundColor: colors.sand,
    borderRadius: radii.md,
    height: 44,
    justifyContent: 'center',
    marginRight: 12,
    width: 44,
  },
  realIcon: {
    color: colors.primary,
    fontSize: 26,
    fontWeight: '700',
  },
  playfulIcon: {
    color: colors.coral,
    fontSize: 22,
    fontWeight: '800',
  },
  copy: {
    flex: 1,
  },
  title: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 17,
    marginBottom: 4,
  },
  description: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 18,
  },
})
