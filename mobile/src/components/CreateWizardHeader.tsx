import { useEffect, useRef } from 'react'
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontFamilies, spacing } from '../theme'

type Props = {
  current: number
  total: number
  label: string
  remaining: number
  onBack: () => void
  backLabel?: string
}

export function CreateWizardHeader({ current, total, label, remaining, onBack, backLabel = 'Voltar' }: Props) {
  const progress = useRef(new Animated.Value(1)).current

  useEffect(() => {
    progress.setValue(0)
    Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      useNativeDriver: false,
    }).start()
  }, [current, total, progress])

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          hitSlop={8}
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backIcon}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>Nova carta</Text>
        <Text accessibilityLabel={`Etapa ${current} de ${total}`} style={styles.counter}>
          {current} de {total}
        </Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={`Etapa ${current} de ${total}: ${label}`}
        accessibilityValue={{ min: 1, max: total, now: current }}
        style={styles.progressTrack}
      >
        {Array.from({ length: total }, (_, index) => {
          const step = index + 1
          return (
            <View
              key={step}
              style={[styles.segment, index > 0 ? styles.segmentGap : undefined]}
            >
              <View
                style={[
                  styles.segmentBase,
                  step < current ? styles.completed : undefined,
                  step === current ? styles.current : undefined,
                ]}
              />
              {step === current ? (
                <Animated.View
                  style={[
                    styles.currentFill,
                    {
                      width: progress.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0%', '100%'],
                      }),
                    },
                  ]}
                />
              ) : null}
            </View>
          )
        })}
      </View>
      <View style={styles.labelRow}>
        <Text style={styles.stepLabel}>{label}</Text>
        <Text style={styles.remaining}>
          {remaining === 0 ? 'Última etapa' : `${remaining} ${remaining === 1 ? 'etapa restante' : 'etapas restantes'}`}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xl,
    paddingTop: 2,
    paddingBottom: spacing.sm,
  },
  topRow: {
    alignItems: 'center',
    flexDirection: 'row',
    height: 38,
    justifyContent: 'space-between',
  },
  backButton: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
    width: 52,
  },
  backIcon: {
    color: colors.primary,
    fontFamily: fontFamilies.regular,
    fontSize: 34,
    lineHeight: 38,
  },
  title: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 16,
  },
  counter: {
    color: colors.muted,
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
    textAlign: 'right',
    width: 52,
  },
  progressTrack: {
    flexDirection: 'row',
    height: 5,
    marginTop: 5,
  },
  segment: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  segmentGap: {
    marginLeft: 4,
  },
  segmentBase: {
    backgroundColor: colors.line,
    borderRadius: 4,
    height: 5,
    width: '100%',
  },
  completed: {
    backgroundColor: colors.primary,
  },
  current: {
    backgroundColor: colors.brandVioletTint,
  },
  currentFill: {
    backgroundColor: colors.primary,
    borderRadius: 4,
    height: 5,
    left: 0,
    position: 'absolute',
    top: 0,
  },
  labelRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 5,
  },
  stepLabel: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 13,
  },
  remaining: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 11,
  },
})
