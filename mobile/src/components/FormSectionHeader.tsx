import { StyleSheet, Text, View } from 'react-native'
import { colors, fontFamilies, spacing } from '../theme'

type Props = {
  title: string
  icon?: string
  first?: boolean
  required?: boolean
}

export function FormSectionHeader({ title, icon, first = false, required = false }: Props) {
  return (
    <View style={[styles.container, first ? styles.first : undefined]}>
      {icon ? (
        <Text accessible={false} style={styles.icon}>
          {icon}
        </Text>
      ) : null}
      <Text
        accessibilityLabel={required ? `${title}, obrigatório` : title}
        accessibilityRole="header"
        style={styles.title}
      >
        {title}{required ? <Text style={styles.required}> *</Text> : null}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    minHeight: 24,
  },
  first: {
    marginTop: spacing.xs,
  },
  icon: {
    color: colors.primary,
    fontFamily: fontFamilies.semiBold,
    fontSize: 17,
    lineHeight: 22,
    marginRight: spacing.sm,
    textAlign: 'center',
    width: 22,
  },
  title: {
    color: colors.primary,
    flexShrink: 1,
    fontFamily: fontFamilies.semiBold,
    fontSize: 18,
    lineHeight: 24,
  },
  required: {
    color: colors.primary,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
})
