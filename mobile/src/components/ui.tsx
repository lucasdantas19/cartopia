import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewProps,
  type ViewStyle,
} from 'react-native'
import { colors, elevation, fontFamilies, radii, spacing } from '../theme'

type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  children: string
  variant?: 'primary' | 'secondary' | 'tertiary'
  loading?: boolean
  style?: StyleProp<ViewStyle>
}

export function Button({ children, loading = false, variant = 'primary', style, disabled, ...props }: ButtonProps) {
  const isDisabled = disabled || loading

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        styles[`button_${variant}`],
        pressed && !isDisabled && styles.buttonPressed,
        isDisabled && styles.buttonDisabled,
        style,
      ]}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.surface : colors.primary} />
      ) : (
        <Text style={[styles.buttonLabel, styles[`buttonLabel_${variant}`]]}>
          {children}
        </Text>
      )}
    </Pressable>
  )
}

export function Card({ style, ...props }: ViewProps) {
  return <View {...props} style={[styles.card, style]} />
}

type BadgeProps = {
  count: number
  accessibilityLabel: string
}

type StatusBadgeProps = {
  label: string
  tone?: 'neutral' | 'success' | 'warning' | 'info'
}

export function CountBadge({ count, accessibilityLabel }: BadgeProps) {
  if (count <= 0) return null

  return (
    <View accessibilityLabel={accessibilityLabel} accessibilityRole="text" style={styles.badge}>
      <Text style={styles.badgeLabel}>{count > 99 ? '99+' : count}</Text>
    </View>
  )
}

export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  return (
    <View style={[styles.statusBadge, styles[`statusBadge_${tone}`]]}>
      <Text style={[styles.statusBadgeLabel, styles[`statusBadgeLabel_${tone}`]]}>{label}</Text>
    </View>
  )
}

type FieldProps = TextInputProps & {
  label: string
  error?: string
}

export function FormField({ label, error, style, ...props }: FieldProps) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={[styles.field, error ? styles.fieldError : undefined, style]}
        {...props}
      />
      {error ? <Text accessibilityRole="alert" style={styles.fieldErrorText}>{error}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: radii.md,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  button_primary: {
    backgroundColor: colors.primary,
  },
  button_secondary: {
    backgroundColor: colors.sand,
  },
  button_tertiary: {
    backgroundColor: 'transparent',
  },
  buttonPressed: {
    opacity: 0.82,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonLabel: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
  },
  buttonLabel_primary: {
    color: colors.surface,
  },
  buttonLabel_secondary: {
    color: colors.primaryDark,
  },
  buttonLabel_tertiary: {
    color: colors.primaryDark,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    ...elevation.card,
  },
  badge: {
    alignItems: 'center',
    backgroundColor: colors.notification,
    borderColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 24,
    minWidth: 24,
    paddingHorizontal: spacing.sm,
  },
  badgeLabel: {
    color: colors.surface,
    fontFamily: fontFamilies.bold,
    fontSize: 11,
    lineHeight: 16,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  statusBadge_neutral: {
    backgroundColor: colors.sand,
  },
  statusBadge_success: {
    backgroundColor: colors.greenTint,
  },
  statusBadge_warning: {
    backgroundColor: colors.yellowTint,
  },
  statusBadge_info: {
    backgroundColor: colors.cyanTint,
  },
  statusBadgeLabel: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 10,
    lineHeight: 14,
  },
  statusBadgeLabel_neutral: {
    color: colors.muted,
  },
  statusBadgeLabel_success: {
    color: colors.green,
  },
  statusBadgeLabel_warning: {
    color: colors.yellow,
  },
  statusBadgeLabel_info: {
    color: colors.cyan,
  },
  fieldGroup: {
    gap: spacing.sm,
  },
  fieldLabel: {
    color: colors.ink,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
  },
  field: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.ink,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  fieldError: {
    borderColor: colors.notification,
  },
  fieldErrorText: {
    color: colors.notification,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
})
