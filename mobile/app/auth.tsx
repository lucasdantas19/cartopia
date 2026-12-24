import { colors, fontFamilies, radii, spacing } from '../src/theme'
import { useState } from 'react'
import { Link, useRouter } from 'expo-router'
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ApiError } from '../src/api'
import { useSession } from '../src/context/SessionContext'
import { isPasswordStrongEnough, passwordRequirements } from '../src/passwordRequirements'

export default function AuthScreen() {
  const router = useRouter()
  const { signIn, signUp } = useSession()
  const [registering, setRegistering] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string; password?: string }>({})
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function submit() {
    const nextErrors: typeof fieldErrors = {}
    if (registering && !name.trim()) nextErrors.name = 'Informe seu nome.'
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) nextErrors.email = 'Informe um e-mail válido.'
    if (!password) nextErrors.password = 'Informe sua senha.'
    else if (registering && (password.length > 72 || !isPasswordStrongEnough(password))) nextErrors.password = 'A senha precisa ter 8 a 72 caracteres, com letra maiúscula, minúscula e número.'
    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors)
      setError('Revise os campos indicados.')
      return
    }

    setSubmitting(true)
    setError('')
    setFieldErrors({})
    try {
      if (registering) {
        await signUp(name.trim(), email.trim(), password)
      } else {
        await signIn(email.trim(), password)
      }
      router.replace('/')
    } catch (caught) {
      if (caught instanceof ApiError && caught.errors) {
        setFieldErrors({
          name: caught.errors.name?.[0],
          email: caught.errors.email?.[0],
          password: caught.errors.password?.[0],
        })
      }
      setError(caught instanceof ApiError ? caught.message : 'Não foi possível entrar agora.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboardView}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Link href="/" style={styles.back}>← Voltar</Link>
        <Text style={styles.title}>
          {registering ? 'Criar conta no Cartopia' : 'Entrar no Cartopia'}
        </Text>
        <Text style={styles.body}>
          Você também pode acompanhar uma entrega sem criar conta.
        </Text>
        {registering ? (
          <View>
            <Text style={styles.label}>Nome</Text>
            <TextInput
              accessibilityLabel="Nome"
              autoComplete="name"
              placeholder="Como podemos chamar você?"
              value={name}
              onChangeText={(value) => {
                setName(value)
                setFieldErrors((current) => ({ ...current, name: undefined }))
              }}
              style={styles.input}
            />
            {fieldErrors.name ? <Text style={styles.fieldError}>{fieldErrors.name}</Text> : null}
          </View>
        ) : null}
        <Text style={styles.label}>E-mail</Text>
        <TextInput
          accessibilityLabel="E-mail"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="nome@exemplo.com"
          returnKeyType="next"
          value={email}
          onChangeText={(value) => {
            setEmail(value)
            setFieldErrors((current) => ({ ...current, email: undefined }))
          }}
          style={styles.input}
        />
        {fieldErrors.email ? <Text style={styles.fieldError}>{fieldErrors.email}</Text> : null}
        <Text style={styles.label}>Senha</Text>
        <View style={styles.passwordRow}>
          <TextInput
            accessibilityLabel="Senha"
            autoComplete={registering ? 'new-password' : 'current-password'}
            placeholder="Sua senha"
            returnKeyType="done"
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={(value) => {
              setPassword(value)
              setFieldErrors((current) => ({ ...current, password: undefined }))
            }}
            style={styles.passwordInput}
          />
          <Pressable accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'} accessibilityRole="button" onPress={() => setShowPassword((current) => !current)} style={styles.showPasswordButton}>
            <Text style={styles.showPasswordText}>{showPassword ? 'Ocultar' : 'Mostrar'}</Text>
          </Pressable>
        </View>
        {fieldErrors.password ? <Text style={styles.fieldError}>{fieldErrors.password}</Text> : null}
        {registering ? (
          <View accessibilityLabel="Requisitos da senha" style={styles.passwordRequirements}>
            <Text style={styles.passwordRequirementsTitle}>A senha precisa ter:</Text>
            {passwordRequirements(password).map((requirement) => (
              <Text
                key={requirement.key}
                style={[
                  styles.passwordRequirement,
                  requirement.valid ? styles.passwordRequirementValid : undefined,
                ]}
              >
                {requirement.valid ? '✓' : '○'} {requirement.label}
              </Text>
            ))}
          </View>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          disabled={submitting}
          onPress={() => void submit()}
          style={styles.button}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>
              {registering ? 'Criar conta' : 'Entrar'}
            </Text>
          )}
        </Pressable>
        <Pressable
          onPress={() => {
            setRegistering((current) => !current)
            setError('')
            setFieldErrors({})
          }}
          style={styles.switchButton}
        >
          <Text style={styles.switchText}>
            {registering ? 'Já tenho uma conta' : 'Quero criar uma conta'}
          </Text>
        </Pressable>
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
  keyboardView: {
    flex: 1,
  },
  container: {
    backgroundColor: colors.background,
    flexGrow: 1,
    padding: spacing.xl,
    paddingBottom: spacing['4xl'],
  },
  back: {
    color: colors.primary,
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
    marginBottom: spacing['2xl'],
    minHeight: 44,
    textAlignVertical: 'center',
  },
  title: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 28,
    lineHeight: 36,
    marginBottom: spacing.sm,
  },
  body: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: spacing.xl,
  },
  label: {
    color: colors.ink,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    marginBottom: 6,
    marginTop: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.ink,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    marginBottom: 4,
    minHeight: 50,
    paddingHorizontal: spacing.md,
  },
  passwordRow: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    marginBottom: 4,
    minHeight: 50,
  },
  passwordInput: {
    color: colors.ink,
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  showPasswordButton: {
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  showPasswordText: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
  },
  fieldError: {
    color: colors.notification,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginBottom: 6,
    marginTop: 3,
  },
  passwordRequirements: {
    backgroundColor: colors.sand,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
    padding: spacing.md,
  },
  passwordRequirementsTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    marginBottom: 5,
  },
  passwordRequirement: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 19,
  },
  passwordRequirementValid: {
    color: colors.green,
  },
  error: {
    color: colors.notification,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    marginBottom: spacing.md,
  },
  button: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    justifyContent: 'center',
    marginTop: spacing.md,
    minHeight: 50,
    paddingHorizontal: spacing.lg,
  },
  buttonText: {
    color: colors.surface,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  switchButton: {
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
    padding: spacing.md,
  },
  switchText: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
  },
})
