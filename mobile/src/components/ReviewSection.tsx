import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontFamilies, radii, spacing } from '../theme'

type SectionProps = {
  title: string
  onEdit: () => void
  children: ReactNode
}

export function ReviewSection({ title, onEdit, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        <Pressable
          accessibilityLabel={`Editar ${title.toLowerCase()}`}
          accessibilityRole="button"
          onPress={onEdit}
          style={styles.edit}
        >
          <Text style={styles.editText}>Editar</Text>
        </Pressable>
      </View>
      {children}
    </View>
  )
}

export function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text selectable style={styles.value}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
    padding: spacing.lg,
  },
  heading: {
    alignItems: 'center',
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  title: {
    color: colors.ink,
    flex: 1,
    fontFamily: fontFamilies.bold,
    fontSize: 19,
  },
  edit: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  editText: {
    color: colors.primary,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  row: {
    marginTop: spacing.sm,
  },
  label: {
    color: colors.muted,
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
  },
  value: {
    color: colors.ink,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    lineHeight: 22,
  },
})
