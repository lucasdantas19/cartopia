import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
} from 'react-native'
import { colors, fontFamilies, radii } from '../theme'
import type { SavedRecipient } from '../domain'
import type { CreateDeliveryErrors } from '../createDeliveryForm'
import { FormSectionHeader } from './FormSectionHeader'

type Props = {
  recipientName: string
  recipientEmail: string
  message: string
  senderName: string
  savedRecipients: SavedRecipient[]
  recipientEmailError?: string
  fieldErrors: CreateDeliveryErrors
  onRecipientNameChange: (value: string) => void
  onRecipientEmailChange: (value: string) => void
  onMessageChange: (value: string) => void
  onSenderNameChange: (value: string) => void
  onRecipientSelect: (recipient: SavedRecipient) => void
  onRecipientEmailBlur: () => void
  onRecipientSectionLayout: (event: LayoutChangeEvent) => void
  onRecipientNameLayout: (event: LayoutChangeEvent) => void
  onRecipientEmailLayout: (event: LayoutChangeEvent) => void
  onMessageSectionLayout: (event: LayoutChangeEvent) => void
  onMessageLayout: (event: LayoutChangeEvent) => void
  onSenderNameLayout: (event: LayoutChangeEvent) => void
}

export function CreateLetterStep({
  recipientName,
  recipientEmail,
  message,
  senderName,
  savedRecipients,
  recipientEmailError,
  fieldErrors,
  onRecipientNameChange,
  onRecipientEmailChange,
  onMessageChange,
  onSenderNameChange,
  onRecipientSelect,
  onRecipientEmailBlur,
  onRecipientSectionLayout,
  onRecipientNameLayout,
  onRecipientEmailLayout,
  onMessageSectionLayout,
  onMessageLayout,
  onSenderNameLayout,
}: Props) {
  return (
    <View>
      <View onLayout={onRecipientSectionLayout} style={styles.sectionCard}>
        <FormSectionHeader first icon="♡" title="Destinatário" />
        <View onLayout={onRecipientNameLayout}>
          <Text style={styles.label}>
            Nome do destinatário <Text style={styles.requiredField}>*</Text>
          </Text>
          <TextInput
            accessibilityLabel="Nome do destinatário, obrigatório"
            maxLength={120}
            onChangeText={onRecipientNameChange}
            placeholder="Quem vai receber?"
            style={styles.input}
            value={recipientName}
          />
          {fieldErrors.recipientName ? (
            <Text style={styles.fieldError}>{fieldErrors.recipientName}</Text>
          ) : null}
          {savedRecipients.length > 0 ? (
            <View style={styles.savedChoices}>
              <Text style={styles.fieldHint}>Usar destinatário salvo</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {savedRecipients.map((recipient) => (
                  <Pressable
                    key={recipient.id}
                    accessibilityRole="button"
                    onPress={() => onRecipientSelect(recipient)}
                    style={styles.savedChoice}
                  >
                    <Text style={styles.savedChoiceText}>
                      {recipient.nickname || recipient.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
        <View onLayout={onRecipientEmailLayout}>
          <Text style={styles.label}>
            E-mail do destinatário <Text style={styles.optional}>(opcional)</Text>
          </Text>
          <Text style={styles.fieldHint}>
            Ajuda a associar a entrega à conta da pessoa. Você ainda precisará enviar o link após criar.
          </Text>
          <TextInput
            accessibilityLabel="E-mail do destinatário, opcional"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            maxLength={255}
            onBlur={onRecipientEmailBlur}
            onChangeText={onRecipientEmailChange}
            placeholder="nome@exemplo.com"
            style={styles.input}
            value={recipientEmail}
          />
          {recipientEmailError ? (
            <Text style={styles.fieldError}>{recipientEmailError}</Text>
          ) : null}
        </View>
      </View>

      <View onLayout={onMessageSectionLayout} style={styles.sectionCard}>
        <FormSectionHeader first icon="✉" required title="Mensagem" />
        <View onLayout={onMessageLayout}>
          <TextInput
            accessibilityLabel="Mensagem da entrega, obrigatória"
            multiline
            maxLength={10000}
            numberOfLines={6}
            onChangeText={onMessageChange}
            placeholder="Era uma vez uma mensagem..."
            style={[styles.input, styles.messageInput]}
            textAlignVertical="top"
            value={message}
          />
          {fieldErrors.message ? (
            <Text style={styles.fieldError}>{fieldErrors.message}</Text>
          ) : null}
          <Text style={styles.characterCount}>{message.length}/10.000 caracteres</Text>
        </View>
        <View onLayout={onSenderNameLayout} style={styles.signatureField}>
          <Text style={styles.label}>
            Assinatura <Text style={styles.optional}>(opcional)</Text>
          </Text>
          <TextInput
            accessibilityLabel="Sua assinatura, opcional"
            autoComplete="name"
            maxLength={120}
            onChangeText={onSenderNameChange}
            placeholder="Como deseja assinar sua carta?"
            style={styles.input}
            value={senderName}
          />
          {fieldErrors.senderName ? (
            <Text style={styles.fieldError}>{fieldErrors.senderName}</Text>
          ) : null}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginBottom: 14,
    padding: 16,
  },
  label: {
    color: colors.ink,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    marginBottom: 8,
    marginTop: 14,
  },
  optional: {
    color: '#8a8193',
    fontWeight: '400',
  },
  requiredField: {
    color: colors.primary,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  fieldHint: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  savedChoices: {
    marginTop: 10,
  },
  savedChoice: {
    backgroundColor: '#f0eafa',
    borderColor: colors.line,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    marginRight: 8,
    minHeight: 42,
    paddingHorizontal: 12,
  },
  savedChoiceText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  fieldError: {
    color: colors.notification,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 7,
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
  messageInput: {
    minHeight: 130,
  },
  characterCount: {
    color: '#8a8193',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'right',
  },
  signatureField: {
    borderTopColor: colors.line,
    borderTopWidth: 1,
    marginTop: 12,
  },
})
