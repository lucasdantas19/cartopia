import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, fontFamilies, radii } from '../theme'
import type { UnlockType } from '../domain'
import { FormSectionHeader } from './FormSectionHeader'

type Props = {
  unlockType: UnlockType
  password: string
  error?: string
  onUnlockTypeChange: (unlockType: UnlockType) => void
  onPasswordChange: (password: string) => void
}

const unlockOptions: { type: UnlockType; title: string; description: string }[] = [
  {
    type: 'none',
    title: 'Abrir normalmente',
    description: 'Revela a carta assim que ela chegar.',
  },
  {
    type: 'password',
    title: 'Proteger com senha',
    description: 'Compartilhe a senha com o destinatário.',
  },
  {
    type: 'hangman',
    title: 'Jogo da forca',
    description: 'O destinatário descobre uma palavra letra por letra.',
  },
]

export function DeliveryUnlockStep({
  unlockType,
  password,
  error,
  onUnlockTypeChange,
  onPasswordChange,
}: Props) {
  const passwordRequired = unlockType === 'password'

  return (
    <View style={styles.section}>
      <FormSectionHeader first icon="✉" title="Forma de abertura" />
      <Text style={styles.hint}>Você pode pedir uma senha antes de revelar a mensagem.</Text>
      <View style={styles.options}>
        {unlockOptions.map((option) => (
          <Pressable
            key={option.type}
            accessibilityRole="radio"
            accessibilityState={{ checked: unlockType === option.type }}
            onPress={() => onUnlockTypeChange(option.type)}
            style={[styles.option, unlockType === option.type && styles.optionSelected]}
          >
            <Text style={styles.optionTitle}>{option.title}</Text>
            <Text style={styles.hint}>{option.description}</Text>
          </Pressable>
        ))}
      </View>
      {unlockType !== 'none' ? (
        <>
          <FormSectionHeader
            required={passwordRequired}
            title="Condições de desbloqueio"
          />
          <TextInput
            accessibilityLabel={passwordRequired ? 'Senha da carta' : 'Palavra secreta da forca'}
            autoCapitalize={passwordRequired ? 'none' : undefined}
            maxLength={120}
            onChangeText={onPasswordChange}
            placeholder={passwordRequired ? 'Digite a senha' : 'Ex.: Nárnia'}
            secureTextEntry={passwordRequired}
            style={styles.input}
            value={password}
          />
        </>
      ) : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    marginTop: 0,
  },
  hint: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  options: {
    marginTop: 12,
  },
  option: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    marginTop: 8,
    padding: 12,
  },
  optionSelected: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  optionTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 3,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.ink,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  error: {
    color: colors.notification,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 7,
  },
})
