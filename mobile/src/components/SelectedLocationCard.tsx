import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontFamilies, radii, spacing } from '../theme'

type Props = {
  label: string
  details?: string
  endpoint: 'origem' | 'destino'
  onChange: () => void
}

export function SelectedLocationCard({ label, details, endpoint, onChange }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.confirmation} accessible={false}>
        <Text style={styles.check}>✓</Text>
      </View>
      <View style={styles.copy}>
        <Text style={styles.name}>{label}</Text>
        {details && details !== label ? <Text style={styles.details}>{details}</Text> : null}
        <Text style={styles.status}>Local confirmado</Text>
      </View>
      <Pressable
        accessibilityLabel={`Alterar ${endpoint}`}
        accessibilityRole="button"
        onPress={onChange}
        style={styles.change}
      >
        <Text style={styles.changeText}>Alterar</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    backgroundColor: colors.brandVioletTint,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
  },
  confirmation: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 16,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  check: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 15,
  },
  details: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    marginTop: 2,
  },
  status: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
    marginTop: 2,
  },
  change: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.xs,
  },
  changeText: {
    color: colors.primary,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
})
