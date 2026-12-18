import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Path, Rect } from 'react-native-svg'
import { ApiError, fetchDeliveryChallenge, openDeliveryMessage, submitDeliveryChallenge } from '../../src/api'
import { Button, Card } from '../../src/components/ui'
import { HangmanLock } from '../../src/components/HangmanLock'
import { keepOpenedLetterForReturn } from '../../src/correspondenceOpening'
import type { UnlockType } from '../../src/domain'
import { colors, elevation, fontFamilies, radii, spacing } from '../../src/theme'

type Challenge = {
  type: 'password' | 'hangman'
  solved: boolean
  attempts_remaining: number
  pattern?: string
  guessed_letters?: string[]
  wrong_letters?: string[]
}

function BackGlyph() {
  return (
    <Svg
      fill="none"
      height={22}
      stroke={colors.ink}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
      width={22}
    >
      <Path d="m15 18-6-6 6-6M9 12h12" />
    </Svg>
  )
}

function LockGlyph() {
  return (
    <Svg
      fill="none"
      height={28}
      stroke={colors.primaryDark}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
      width={28}
    >
      <Rect height={10} rx={2} width={14} x={5} y={11} />
      <Path d="M8 11V8a4 4 0 0 1 8 0v3m-4 4v2" />
    </Svg>
  )
}

function formatError(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback
}

export default function UnlockScreen() {
  const { publicId, token, method, fromAccount } = useLocalSearchParams<{
    publicId?: string
    token?: string
    method?: UnlockType
    fromAccount?: string
  }>()
  const router = useRouter()
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState('')
  const requestId = useRef(0)

  const openConfirmedLetter = useCallback(async () => {
    if (typeof publicId !== 'string' || typeof token !== 'string') return

    setOpening(true)
    setError('')
    try {
      const response = await openDeliveryMessage(publicId, token, Boolean(fromAccount))
      keepOpenedLetterForReturn(publicId, response.data)
      router.back()
    } catch (caught) {
      setError(formatError(caught, 'Não foi possível abrir a carta. Tente novamente.'))
    } finally {
      setOpening(false)
    }
  }, [fromAccount, publicId, router, token])

  const loadChallenge = useCallback(async () => {
    const currentRequest = ++requestId.current
    if (typeof publicId !== 'string' || typeof token !== 'string') {
      setLoading(false)
      setError('Não foi possível identificar esta carta. Volte e tente novamente.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const response = await fetchDeliveryChallenge(publicId, token)
      if (requestId.current !== currentRequest) return

      if (response.data.type !== 'password' && response.data.type !== 'hangman') {
        setError('Esta carta não possui um desafio de desbloqueio.')
        setChallenge(null)
        return
      }

      const nextChallenge: Challenge = {
        ...response.data,
        type: response.data.type,
      }
      setChallenge(nextChallenge)
      if (nextChallenge.solved) void openConfirmedLetter()
    } catch (caught) {
      if (requestId.current === currentRequest) {
        setError(formatError(caught, 'Não foi possível carregar o desafio. Tente novamente.'))
      }
    } finally {
      if (requestId.current === currentRequest) setLoading(false)
    }
  }, [openConfirmedLetter, publicId, token])

  useEffect(() => {
    void loadChallenge()
    return () => {
      requestId.current += 1
    }
  }, [loadChallenge])

  const submitAnswer = useCallback(async () => {
    if (
      typeof publicId !== 'string'
      || typeof token !== 'string'
      || !challenge
      || !answer.trim()
      || submitting
    ) return

    if (challenge.solved) {
      await openConfirmedLetter()
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const response = await submitDeliveryChallenge(publicId, token, answer.trim())
      const nextChallenge: Challenge = {
        ...challenge,
        ...response.data,
      }
      setChallenge(nextChallenge)
      if (nextChallenge.solved) {
        await openConfirmedLetter()
      } else {
        setAnswer('')
        setError('Essa resposta não abriu a carta. Tente novamente.')
      }
    } catch (caught) {
      setError(formatError(caught, 'Não foi possível verificar a resposta. Tente novamente.'))
      try {
        const response = await fetchDeliveryChallenge(publicId, token)
        setChallenge((current) => current ? {
          ...current,
          solved: response.data.solved,
          attempts_remaining: response.data.attempts_remaining,
          pattern: response.data.pattern,
          guessed_letters: response.data.guessed_letters,
          wrong_letters: response.data.wrong_letters,
        } : current)
      } catch {
        // Mantém o último estado do desafio quando a atualização também falha.
      }
    } finally {
      setSubmitting(false)
    }
  }, [answer, challenge, openConfirmedLetter, publicId, submitting, token])

  const challengeMethod = challenge?.type ?? (method === 'hangman' ? 'hangman' : 'password')
  const attemptsRemaining = challenge?.attempts_remaining ?? 0
  const isBusy = loading || submitting || opening

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Voltar à correspondência fechada"
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <BackGlyph />
        </Pressable>
        <Text style={styles.headerTitle}>Desbloqueio</Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardArea}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.intro}>
            <View style={styles.lockBadge}>
              <LockGlyph />
            </View>
            <Text style={styles.eyebrow}>UMA SURPRESA ESPERA POR VOCÊ</Text>
            <Text style={styles.title}>
              {challengeMethod === 'hangman' ? 'Descubra a palavra' : 'Qual é a senha?'}
            </Text>
            <Text style={styles.description}>
              {challengeMethod === 'hangman'
                ? 'Acerte as letras para revelar a palavra e abrir sua carta.'
                : 'Digite a senha compartilhada com você para abrir sua carta.'}
            </Text>
          </View>

          <Card style={styles.challengeCard}>
            {loading ? (
              <View style={styles.loadingState}>
                <ActivityIndicator color={colors.primary} size="large" />
                <Text style={styles.loadingText}>Preparando o desafio…</Text>
              </View>
            ) : challenge ? (
              <>
                {challenge.type === 'hangman' ? (
                  <View style={styles.hangmanArea}>
                    {challenge.pattern ? (
                      <Text accessibilityLabel="Palavra secreta" style={styles.pattern}>
                        {challenge.pattern}
                      </Text>
                    ) : null}
                    <HangmanLock wrongCount={challenge.wrong_letters?.length ?? 0} />
                    {challenge.guessed_letters?.length ? (
                      <View style={styles.guessesArea}>
                        <Text style={styles.guessesLabel}>Letras tentadas</Text>
                        <View style={styles.guesses}>
                          {challenge.guessed_letters.map((letter) => {
                            const wrong = challenge.wrong_letters?.includes(letter) ?? false
                            return (
                              <View
                                key={letter}
                                style={[styles.guessChip, wrong && styles.wrongGuessChip]}
                              >
                                <Text style={[styles.guessText, wrong && styles.wrongGuessText]}>
                                  {letter}
                                </Text>
                              </View>
                            )
                          })}
                        </View>
                      </View>
                    ) : null}
                  </View>
                ) : (
                  <View style={styles.passwordMark}>
                    <Text style={styles.passwordMarkText}>✉</Text>
                  </View>
                )}

                <TextInput
                  accessibilityLabel={challenge.type === 'hangman' ? 'Letra da palavra' : 'Senha da carta'}
                  autoCapitalize={challenge.type === 'hangman' ? 'characters' : 'none'}
                  autoCorrect={false}
                  editable={!isBusy && !challenge.solved && attemptsRemaining > 0}
                  maxLength={challenge.type === 'hangman' ? 1 : 120}
                  onChangeText={setAnswer}
                  onSubmitEditing={() => void submitAnswer()}
                  placeholder={challenge.type === 'hangman' ? 'Digite uma letra' : 'Digite sua senha'}
                  returnKeyType="done"
                  secureTextEntry={challenge.type === 'password'}
                  style={styles.input}
                  value={answer}
                />

                <Text style={styles.attempts}>
                  {attemptsRemaining > 0
                    ? `${attemptsRemaining} tentativa(s) restante(s)`
                    : 'As tentativas acabaram. Peça ao remetente para liberar outra rodada.'}
                </Text>

                {error ? (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                  </Text>
                ) : null}

                <Button
                  disabled={isBusy || (!challenge.solved && (!answer.trim() || attemptsRemaining === 0))}
                  loading={isBusy}
                  onPress={() => void submitAnswer()}
                  style={styles.submitButton}
                >
                  {challenge.solved ? 'Abrir minha carta' : 'Desbloquear a carta'}
                </Button>
              </>
            ) : error ? (
              <View style={styles.errorState}>
                <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
                <Button onPress={() => void loadChallenge()} style={styles.retryButton}>
                  Tentar novamente
                </Button>
              </View>
            ) : null}
          </Card>

          <Button
            onPress={() => router.back()}
            style={styles.backLink}
            variant="tertiary"
          >
            Voltar à carta fechada
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  header: {
    alignItems: 'center',
    borderBottomColor: colors.line,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    height: 54,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  backButton: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
    width: 48,
  },
  headerTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.semiBold,
    fontSize: 16,
  },
  headerSpacer: {
    width: 48,
  },
  keyboardArea: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    paddingBottom: spacing['2xl'],
  },
  intro: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  lockBadge: {
    alignItems: 'center',
    backgroundColor: colors.yellowTint,
    borderRadius: radii.pill,
    height: 58,
    justifyContent: 'center',
    marginBottom: spacing.md,
    width: 58,
  },
  eyebrow: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 10,
    letterSpacing: 1,
    textAlign: 'center',
  },
  title: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 27,
    lineHeight: 34,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  description: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.xs,
    maxWidth: 320,
    textAlign: 'center',
  },
  challengeCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.xl,
    borderWidth: 1,
    padding: spacing.lg,
    ...elevation.card,
  },
  loadingState: {
    alignItems: 'center',
    minHeight: 180,
    justifyContent: 'center',
  },
  loadingText: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    marginTop: spacing.md,
  },
  hangmanArea: {
    alignItems: 'center',
    width: '100%',
  },
  pattern: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 28,
    letterSpacing: 7,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  guessesArea: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  guessesLabel: {
    color: colors.muted,
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
    marginBottom: spacing.xs,
  },
  guesses: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    justifyContent: 'center',
  },
  guessChip: {
    alignItems: 'center',
    backgroundColor: colors.greenTint,
    borderRadius: radii.sm,
    minWidth: 32,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  wrongGuessChip: {
    backgroundColor: colors.coralTint,
  },
  guessText: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  wrongGuessText: {
    color: colors.notification,
  },
  passwordMark: {
    alignItems: 'center',
    backgroundColor: colors.brandVioletTint,
    borderRadius: radii.lg,
    height: 64,
    justifyContent: 'center',
    marginBottom: spacing.md,
    width: 64,
  },
  passwordMarkText: {
    color: colors.primaryDark,
    fontSize: 30,
  },
  input: {
    backgroundColor: colors.background,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.ink,
    fontFamily: fontFamilies.semiBold,
    fontSize: 17,
    minHeight: 54,
    paddingHorizontal: spacing.md,
    textAlign: 'center',
    width: '100%',
  },
  attempts: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  error: {
    color: colors.notification,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  errorState: {
    alignItems: 'center',
    minHeight: 160,
    justifyContent: 'center',
  },
  retryButton: {
    marginTop: spacing.lg,
    minWidth: 180,
  },
  submitButton: {
    marginTop: spacing.lg,
    minHeight: 52,
    width: '100%',
  },
  backLink: {
    alignSelf: 'center',
    marginTop: spacing.md,
  },
})
