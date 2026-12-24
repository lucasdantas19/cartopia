import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'expo-router'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ApiError, fetchDeliverySettings, updateDeliverySettings } from '../src/api'
import { ProfileIcon, type ProfileIconName } from '../src/components/ProfileIcon'
import { Button, Card } from '../src/components/ui'
import { useSession } from '../src/context/SessionContext'
import { requestAndRegisterNotifications } from '../src/notifications'
import { colors, fontFamilies, radii, spacing } from '../src/theme'

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return [parts[0], parts.length > 1 ? parts[parts.length - 1] : '']
    .map((part) => part?.charAt(0).toLocaleUpperCase('pt-BR') ?? '')
    .join('') || 'C'
}

function ProfileRow({ icon, title, description, onPress }: {
  icon: ProfileIconName
  title: string
  description: string
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.iconTile}><ProfileIcon name={icon} /></View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDescription}>{description}</Text>
      </View>
      <ProfileIcon name="chevron" color={colors.muted} size={18} />
    </Pressable>
  )
}

export default function AccountScreen() {
  const router = useRouter()
  const { session, loading, sessionExpired, signOut, updateName } = useSession()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState('')
  const [savingName, setSavingName] = useState(false)
  const [allowContactDelivery, setAllowContactDelivery] = useState<boolean | null>(null)
  const [settingsLoading, setSettingsLoading] = useState(false)
  const [settingsError, setSettingsError] = useState('')
  const [notificationsState, setNotificationsState] = useState<'idle' | 'loading' | 'enabled' | 'denied' | 'error' | 'unsupported'>('idle')
  const [confirmExit, setConfirmExit] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [exitError, setExitError] = useState('')

  const loadSettings = useCallback(async () => {
    if (!session?.token) return
    setSettingsLoading(true)
    setSettingsError('')
    try {
      const response = await fetchDeliverySettings(session.token)
      setAllowContactDelivery(response.data.allow_contact_delivery)
    } catch {
      setSettingsError('Não foi possível carregar esta preferência.')
    } finally {
      setSettingsLoading(false)
    }
  }, [session?.token])

  useEffect(() => {
    setAllowContactDelivery(null)
    setNotificationsState('idle')
    setEditing(false)
    setConfirmExit(false)
    if (session?.token) void loadSettings()
  }, [session?.token, loadSettings])

  async function saveName() {
    const nextName = name.trim()
    if (!nextName || nextName.length > 120) {
      setNameError('Informe um nome com até 120 caracteres.')
      return
    }
    if (nextName === session?.user.name) {
      setEditing(false)
      return
    }
    setSavingName(true)
    setNameError('')
    try {
      await updateName(nextName)
      setEditing(false)
    } catch (caught) {
      setNameError(caught instanceof ApiError ? caught.message : 'Não foi possível salvar o nome. Tente novamente.')
    } finally {
      setSavingName(false)
    }
  }

  async function changeContactSetting(value: boolean) {
    if (!session || settingsLoading) return
    setSettingsLoading(true)
    setSettingsError('')
    try {
      const response = await updateDeliverySettings(value, session.token)
      setAllowContactDelivery(response.data.allow_contact_delivery)
    } catch {
      setSettingsError('Não foi possível salvar a preferência. Tente novamente.')
    } finally {
      setSettingsLoading(false)
    }
  }

  async function enableNotifications() {
    if (!session) return
    setNotificationsState('loading')
    try {
      const result = await requestAndRegisterNotifications(session.token)
      setNotificationsState(result === 'registered' ? 'enabled' : result)
    } catch {
      setNotificationsState('error')
    }
  }

  async function exit() {
    setExiting(true)
    setExitError('')
    try {
      await signOut()
      router.replace('/')
    } catch {
      setExitError('Não foi possível encerrar a sessão. Tente novamente.')
    } finally {
      setExiting(false)
    }
  }

  function goBack() {
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={styles.navigation}>
          <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={goBack} style={styles.back}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
          <Text accessibilityRole="header" style={styles.navTitle}>Perfil</Text>
          <View style={styles.navSpacer} />
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {loading ? (
            <ActivityIndicator accessibilityLabel="Carregando perfil" color={colors.primary} />
          ) : !session ? (
            <Card style={styles.guestCard}>
              <View style={styles.avatar}><ProfileIcon name="person" color={colors.surface} size={30} /></View>
              <Text style={styles.guestTitle}>{sessionExpired ? 'Sua sessão terminou' : 'Seu perfil Cartopia'}</Text>
              <Text style={styles.guestBody}>Entre para organizar seus contatos, locais e entregas.</Text>
              <Button onPress={() => router.push('/auth')} style={styles.guestAction}>
                {sessionExpired ? 'Entrar novamente' : 'Entrar ou criar conta'}
              </Button>
            </Card>
          ) : (
            <>
              <View style={styles.identity}>
                <View style={styles.identityTop}>
                  <View style={styles.avatar}><Text style={styles.avatarText}>{initials(session.user.name)}</Text></View>
                  <View style={styles.identityCopy}>
                    <Text accessibilityRole="header" style={styles.name}>{session.user.name}</Text>
                    <Text selectable style={styles.email}>{session.user.email}</Text>
                  </View>
                </View>
                {!editing ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => { setName(session.user.name); setNameError(''); setEditing(true) }}
                    style={styles.editButton}
                  >
                    <ProfileIcon name="edit" size={17} />
                    <Text style={styles.editText}>Editar nome</Text>
                  </Pressable>
                ) : (
                  <View style={styles.editForm}>
                    <Text style={styles.rowTitle}>Nome</Text>
                    <TextInput
                      accessibilityLabel="Nome do perfil"
                      autoComplete="name"
                      maxLength={120}
                      onChangeText={(value) => { setName(value); setNameError('') }}
                      style={styles.input}
                      value={name}
                    />
                    {nameError ? <Text accessibilityRole="alert" style={styles.error}>{nameError}</Text> : null}
                    <View style={styles.formActions}>
                      <Button variant="secondary" disabled={savingName} onPress={() => setEditing(false)}>Cancelar</Button>
                      <Button loading={savingName} onPress={() => void saveName()}>Salvar nome</Button>
                    </View>
                  </View>
                )}
              </View>

              <Text accessibilityRole="header" style={styles.sectionTitle}>Seus dados salvos</Text>
              <Card style={styles.group}>
                <ProfileRow icon="people" title="Destinatários" description="Pessoas para quem você envia cartas" onPress={() => router.push('/recipients')} />
                <View style={styles.divider} />
                <ProfileRow icon="pin" title="Locais" description="Endereços salvos para suas jornadas" onPress={() => router.push('/locations')} />
                <View style={styles.divider} />
                <ProfileRow icon="bookmark" title="Entregas acompanhadas" description="Links salvos na sua conta" onPress={() => router.push('/tracked')} />
              </Card>

              <Text accessibilityRole="header" style={styles.sectionTitle}>Preferências</Text>
              <Card style={styles.group}>
                <View style={styles.row}>
                  <View style={styles.iconTile}><ProfileIcon name="bell" /></View>
                  <View style={styles.rowCopy}>
                    <Text style={styles.rowTitle}>Avisos no celular</Text>
                    <Text style={styles.rowDescription}>Registrar este aparelho para avisos.</Text>
                  </View>
                </View>
                <Button
                  variant="secondary"
                  disabled={notificationsState === 'enabled'}
                  loading={notificationsState === 'loading'}
                  onPress={() => void enableNotifications()}
                  style={styles.settingButton}
                >
                  {notificationsState === 'enabled' ? 'Aparelho registrado' : 'Ativar avisos'}
                </Button>
                {notificationsState === 'denied' ? (
                  <View>
                    <Text accessibilityRole="alert" style={styles.hint}>Permissão negada. Você pode autorizar os avisos nas configurações do aparelho.</Text>
                    {Platform.OS !== 'web' ? (
                      <Button variant="tertiary" onPress={() => void Linking.openSettings().catch(() => undefined)}>Abrir configurações</Button>
                    ) : null}
                  </View>
                ) : null}
                {notificationsState === 'error' || notificationsState === 'unsupported' ? (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {notificationsState === 'unsupported' ? 'Avisos disponíveis no aplicativo instalado.' : 'Não foi possível registrar este aparelho.'}
                  </Text>
                ) : null}
                <View style={styles.divider} />
                <View style={styles.row}>
                  <View style={styles.iconTile}><ProfileIcon name="shield" /></View>
                  <View style={styles.rowCopy}>
                    <Text style={styles.rowTitle}>Entregas de contatos</Text>
                    <Text style={styles.rowDescription}>Permitir o uso de suas preferências de endereço.</Text>
                  </View>
                  {settingsLoading ? <ActivityIndicator color={colors.primary} /> : allowContactDelivery !== null ? (
                    <Switch
                      accessibilityLabel="Permitir entregas de contatos"
                      onValueChange={(value) => void changeContactSetting(value)}
                      trackColor={{ true: colors.primary }}
                      value={allowContactDelivery}
                    />
                  ) : null}
                </View>
                {settingsError ? (
                  <View>
                    <Text accessibilityRole="alert" style={styles.error}>{settingsError}</Text>
                    {allowContactDelivery === null ? (
                      <Button variant="tertiary" onPress={() => void loadSettings()}>Tentar novamente</Button>
                    ) : null}
                  </View>
                ) : null}
              </Card>

              {confirmExit ? (
                <Card style={styles.exitCard}>
                  <Text style={styles.rowTitle}>Sair desta conta?</Text>
                  <Text style={styles.rowDescription}>Você poderá entrar novamente quando quiser.</Text>
                  <View style={styles.formActions}>
                    <Button variant="secondary" disabled={exiting} onPress={() => setConfirmExit(false)}>Cancelar</Button>
                    <Button loading={exiting} onPress={() => void exit()}>Sair</Button>
                  </View>
                  {exitError ? <Text accessibilityRole="alert" style={styles.error}>{exitError}</Text> : null}
                </Card>
              ) : (
                <Pressable accessibilityRole="button" onPress={() => setConfirmExit(true)} style={styles.signOut}>
                  <ProfileIcon name="logout" color={colors.notification} />
                  <Text style={styles.signOutText}>Sair da conta</Text>
                </Pressable>
              )}
            </>
          )}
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
  flex: {
    flex: 1,
  },
  navigation: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  back: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  backText: {
    color: colors.primary,
    fontSize: 34,
    lineHeight: 38,
  },
  navTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 20,
  },
  navSpacer: {
    width: 44,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing['3xl'],
  },
  identity: {
    backgroundColor: colors.sand,
    borderColor: colors.borderDefault,
    borderRadius: radii.xl,
    borderWidth: 1,
    padding: spacing.lg,
  },
  identityTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  avatarText: {
    color: colors.surface,
    fontFamily: fontFamilies.bold,
    fontSize: 24,
  },
  identityCopy: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 22,
    lineHeight: 28,
  },
  email: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 3,
  },
  editButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 44,
    marginTop: spacing.sm,
  },
  editText: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  editForm: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.borderDefault,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.ink,
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  formActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  sectionTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 18,
    marginBottom: spacing.sm,
    marginTop: spacing.xl,
  },
  group: {
    padding: spacing.md,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 62,
    paddingVertical: spacing.xs,
  },
  iconTile: {
    alignItems: 'center',
    backgroundColor: colors.sand,
    borderRadius: radii.md,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 16,
    lineHeight: 22,
  },
  rowDescription: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  divider: {
    backgroundColor: colors.line,
    height: 1,
    marginVertical: spacing.sm,
  },
  settingButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
  hint: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.sm,
  },
  error: {
    color: colors.notification,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.xs,
  },
  signOut: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    marginTop: spacing.xl,
    minHeight: 48,
  },
  signOutText: {
    color: colors.notification,
    fontFamily: fontFamilies.bold,
    fontSize: 15,
  },
  exitCard: {
    marginTop: spacing.xl,
    padding: spacing.lg,
  },
  guestCard: {
    alignItems: 'center',
    padding: spacing['2xl'],
  },
  guestTitle: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 22,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  guestBody: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  guestAction: {
    marginTop: spacing.lg,
  },
  pressed: {
    opacity: 0.75,
  },
})
