import { StyleSheet, Text, View } from 'react-native'
import { colors, fontFamilies, radii, spacing } from '../theme'
import { LetterIllustration } from './LetterIllustration'
import { Button, Card } from './ui'

type Props = {
  kind: 'letter' | 'mailbox' | 'delivery' | 'map'
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
}

export function IllustratedEmptyState({ kind, title, description, actionLabel, onAction }: Props) {
  return (
    <Card style={styles.card}>
      <LetterIllustration kind={kind} size={76} />
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      {actionLabel && onAction ? (
        <Button onPress={onAction} style={styles.action}>{actionLabel}</Button>
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    marginTop: spacing.md,
    paddingHorizontal: spacing['2xl'],
    paddingVertical: spacing.xl,
  },
  title: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 19,
    lineHeight: 25,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  description: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  action: {
    marginTop: spacing.lg,
  },
})
