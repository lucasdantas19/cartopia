import { StyleSheet, Text, View } from 'react-native'
import { colors, fontFamilies, radii, spacing } from '../theme'
import type {
  DeliveryMode,
  DeliveryStep,
  DestinationSource,
  RouteVisibility,
  UnlockType,
} from '../domain'
import { ReviewRow, ReviewSection } from './ReviewSection'

type Props = {
  recipientName: string
  recipientEmail: string
  message: string
  senderName: string
  deliveryMode: DeliveryMode
  origin: string
  destination: string
  destinationSource: DestinationSource
  courierLabel: string
  adventureEnabled: boolean
  steps: DeliveryStep[]
  duration: string
  routeVisibility: RouteVisibility
  unlockType: UnlockType
  onEditStage: (stage: number, lastStage?: number) => void
}

export function CreateDeliveryReview({
  recipientName,
  recipientEmail,
  message,
  senderName,
  deliveryMode,
  origin,
  destination,
  destinationSource,
  courierLabel,
  adventureEnabled,
  steps,
  duration,
  routeVisibility,
  unlockType,
  onEditStage,
}: Props) {
  const totalDuration = adventureEnabled
    ? steps.reduce((total, step) => total + step.duration_minutes, 30)
    : Number(duration)

  const unlockLabel = unlockType === 'none'
    ? 'Sem proteção'
    : unlockType === 'password'
      ? 'Protegida por senha'
      : 'Jogo da forca'

  const destinationLabel = destinationSource === 'recipient_default'
    ? 'Endereço protegido do destinatário'
    : destinationSource === 'contact_preference'
      ? 'Preferência protegida do destinatário'
      : destination || 'Não escolhido'

  return (
    <View>
      <Text style={styles.title}>Revise sua carta</Text>
      <Text style={styles.intro}>
        Confira os detalhes antes de enviar. Você pode editar cada etapa abaixo.
      </Text>

      <ReviewSection title="Carta" onEdit={() => onEditStage(0)}>
        <ReviewRow label="Destinatário" value={recipientName.trim() || 'Não informado'} />
        <ReviewRow label="E-mail do destinatário" value={recipientEmail.trim() || 'Não informado'} />
        <ReviewRow label="Mensagem" value={message.trim() || 'Não informada'} />
        <ReviewRow label="Assinatura" value={senderName.trim() || 'Sem assinatura'} />
      </ReviewSection>

      <ReviewSection title="Percurso" onEdit={() => onEditStage(1, 2)}>
        <ReviewRow
          label="Tipo de local"
          value={deliveryMode === 'real' ? 'Locais reais' : 'Locais lúdicos'}
        />
        <ReviewRow label="Origem" value={origin || 'Não escolhida'} />
        <ReviewRow label="Destino" value={destinationLabel} />
      </ReviewSection>

      <ReviewSection title="Entrega" onEdit={() => onEditStage(3)}>
        <ReviewRow label="Entregador" value={courierLabel} />
        <ReviewRow
          label="Modalidade"
          value={adventureEnabled ? 'Aventura com paradas' : 'Entrega direta'}
        />
        <ReviewRow label="Duração total" value={`${totalDuration} minutos`} />
        {adventureEnabled ? (
          <>
            <ReviewRow
              label="Visibilidade"
              value={routeVisibility === 'progressive' ? 'Revelação progressiva' : 'Rota completa'}
            />
            {steps.map((step, index) => (
              <View key={index} style={styles.stop}>
                <Text style={styles.stopTitle}>Parada {index + 1}</Text>
                <ReviewRow label="Título" value={step.title || 'Sem título'} />
                {step.description?.trim() ? (
                  <ReviewRow label="Descrição" value={step.description} />
                ) : null}
                {step.location ? <ReviewRow label="Local" value={step.location.label} /> : null}
                <ReviewRow
                  label="Tempo até a parada"
                  value={`${step.duration_minutes} minutos`}
                />
              </View>
            ))}
            <ReviewRow label="Trecho final" value="30 minutos" />
          </>
        ) : null}
        {Number(duration) > 0 && !adventureEnabled ? (
          <ReviewRow
            label="Chegada estimada se enviar agora"
            value={new Date(Date.now() + Number(duration) * 60000).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            })}
          />
        ) : null}
      </ReviewSection>

      <ReviewSection title="Abertura" onEdit={() => onEditStage(4)}>
        <ReviewRow label="Forma de abertura" value={unlockLabel} />
        {unlockType !== 'none' ? <ReviewRow label="Proteção" value="Definida" /> : null}
      </ReviewSection>
    </View>
  )
}

const styles = StyleSheet.create({
  title: {
    color: colors.ink,
    fontFamily: fontFamilies.bold,
    fontSize: 26,
  },
  intro: {
    color: colors.muted,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
  stop: {
    backgroundColor: colors.sand,
    borderRadius: radii.md,
    marginTop: spacing.md,
    padding: spacing.md,
  },
  stopTitle: {
    color: colors.primaryDark,
    fontFamily: fontFamilies.bold,
    fontSize: 15,
  },
})
