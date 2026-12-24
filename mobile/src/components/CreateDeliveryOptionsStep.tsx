import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
} from 'react-native'
import { colors, fontFamilies, radii, spacing } from '../theme'
import type { DeliveryStep, RouteVisibility } from '../domain'
import type { useCouriers } from '../useCouriers'
import { FormSectionHeader } from './FormSectionHeader'

type Courier = ReturnType<typeof useCouriers>['active'][number]

type Props = {
  couriers: Courier[]
  courier: string
  duration: string
  durationError?: string
  adventureEnabled: boolean
  routeVisibility: RouteVisibility
  steps: DeliveryStep[]
  adventureError: string | null
  onCourierChange: (courier: string) => void
  onDurationChange: (duration: string) => void
  onAdventureChange: (enabled: boolean) => void
  onRouteVisibilityChange: (visibility: RouteVisibility) => void
  onStepChange: (index: number, changes: Partial<DeliveryStep>) => void
  onStepRemove: (index: number) => void
  onStepAdd: () => void
  onStepLocation: (index: number) => void
  onDurationLayout: (event: LayoutChangeEvent) => void
}

const durationPresets = [
  { value: '15', label: '15 min' },
  { value: '60', label: '1 hora' },
  { value: '1440', label: '24 horas' },
]

export function CreateDeliveryOptionsStep({
  couriers,
  courier,
  duration,
  durationError,
  adventureEnabled,
  routeVisibility,
  steps,
  adventureError,
  onCourierChange,
  onDurationChange,
  onAdventureChange,
  onRouteVisibilityChange,
  onStepChange,
  onStepRemove,
  onStepAdd,
  onStepLocation,
  onDurationLayout,
}: Props) {
  return (
    <View>
      <FormSectionHeader first title="Entregador" />
      <View style={styles.courierOptions}>
        {couriers.map((item) => (
          <Pressable
            accessibilityLabel={item.label}
            accessibilityRole="radio"
            accessibilityState={{ checked: courier === item.code }}
            key={item.code}
            onPress={() => onCourierChange(item.code)}
            style={[styles.courierOption, courier === item.code && styles.selectedCourierOption]}
          >
            <View
              style={[
                styles.courierImageRing,
                courier === item.code && styles.selectedCourierImageRing,
              ]}
            >
              <Image accessible={false} source={item.image} style={styles.courierImage} />
              {courier === item.code ? (
                <View accessibilityElementsHidden style={styles.courierCheck}>
                  <Text style={styles.courierCheckText}>✓</Text>
                </View>
              ) : null}
            </View>
            <Text
              numberOfLines={2}
              style={[styles.courierLabel, courier === item.code && styles.selectedCourierLabel]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View onLayout={onDurationLayout}>
        <FormSectionHeader icon="◷" required title="Tempo de entrega" />
        <Text style={styles.fieldHint}>
          A carta chegará ao destino após esse tempo. Escolha entre 1 minuto e 24 horas.
        </Text>
        <View style={styles.durationPresets}>
          {durationPresets.map((preset) => (
            <Pressable
              key={preset.value}
              accessibilityRole="button"
              accessibilityState={{ selected: duration === preset.value }}
              onPress={() => onDurationChange(preset.value)}
              style={styles.durationPreset}
            >
              <Text>{preset.label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.durationRow}>
          <TextInput
            accessibilityLabel="Duração da viagem em minutos"
            keyboardType="number-pad"
            maxLength={4}
            onChangeText={onDurationChange}
            style={[styles.input, styles.durationInput]}
            value={duration}
          />
          <Text style={styles.durationUnit}>minutos</Text>
        </View>
        {durationError ? <Text style={styles.fieldError}>{durationError}</Text> : null}
      </View>

      <View style={styles.adventureSection}>
        <FormSectionHeader title="Modalidade de entrega" />
        <Text style={styles.fieldHint}>
          Adicione momentos especiais ao caminho. A duração de cada parada é contada a partir da etapa anterior.
        </Text>
        <View style={styles.options}>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: !adventureEnabled }}
            onPress={() => onAdventureChange(false)}
            style={[styles.option, !adventureEnabled && styles.optionSelected]}
          >
            <Text style={styles.optionTitle}>Entrega direta</Text>
            <Text style={styles.fieldHint}>Uma viagem simples entre origem e destino.</Text>
          </Pressable>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: adventureEnabled }}
            onPress={() => onAdventureChange(true)}
            style={[styles.option, adventureEnabled && styles.optionSelected]}
          >
            <Text style={styles.optionTitle}>Criar uma aventura</Text>
            <Text style={styles.fieldHint}>Revele a rota aos poucos, com paradas e descrições.</Text>
          </Pressable>
        </View>
        {adventureEnabled ? (
          <>
            <FormSectionHeader icon="✧" title="Configurações da aventura" />
            <Text style={styles.label}>Visibilidade da rota</Text>
            <View style={styles.options}>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: routeVisibility === 'full' }}
                onPress={() => onRouteVisibilityChange('full')}
                style={[styles.option, routeVisibility === 'full' && styles.optionSelected]}
              >
                <Text style={styles.optionTitle}>Rota completa</Text>
              </Pressable>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: routeVisibility === 'progressive' }}
                onPress={() => onRouteVisibilityChange('progressive')}
                style={[styles.option, routeVisibility === 'progressive' && styles.optionSelected]}
              >
                <Text style={styles.optionTitle}>Revelação progressiva</Text>
              </Pressable>
            </View>
            <FormSectionHeader required title="Paradas" />
            {steps.map((step, index) => (
              <View key={`${index}-${step.title}`} style={styles.stepCard}>
                <Text style={styles.stepNumber}>PARADA {index + 1}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onStepLocation(index)}
                  style={styles.mapChoice}
                >
                  <View style={styles.locationChoiceText}>
                    <Text style={styles.locationChoiceName}>
                      {step.location?.label ?? 'Adicionar local da parada'}
                    </Text>
                    <Text style={styles.locationChoiceDescription}>Selecionar no mapa</Text>
                  </View>
                  <Text style={styles.mapChoiceArrow}>›</Text>
                </Pressable>
                <Text style={styles.label}>
                  Título da parada <Text style={styles.requiredField}>*</Text>
                </Text>
                <TextInput
                  accessibilityLabel={`Título da parada ${index + 1}`}
                  maxLength={120}
                  onChangeText={(title) => onStepChange(index, { title })}
                  placeholder="Título da parada"
                  style={styles.input}
                  value={step.title}
                />
                <Text style={styles.label}>
                  Descrição <Text style={styles.optional}>(opcional)</Text>
                </Text>
                <TextInput
                  accessibilityLabel={`Descrição da parada ${index + 1}`}
                  maxLength={500}
                  multiline
                  onChangeText={(description) => onStepChange(index, { description })}
                  placeholder="O que acontece neste momento?"
                  style={[styles.input, styles.stepDescription]}
                  value={step.description ?? ''}
                />
                <Text style={styles.label}>
                  Tempo até a próxima parada <Text style={styles.requiredField}>*</Text>
                </Text>
                <View style={styles.durationRow}>
                  <TextInput
                    accessibilityLabel={`Duração da parada ${index + 1} em minutos`}
                    keyboardType="number-pad"
                    maxLength={4}
                    onChangeText={(value) => {
                      const minutes = Number(value.replace(/\D/g, '')) || 0
                      onStepChange(index, { duration_minutes: minutes })
                    }}
                    style={[styles.input, styles.durationInput]}
                    value={step.duration_minutes ? String(step.duration_minutes) : ''}
                  />
                  <Text style={styles.durationUnit}>minutos</Text>
                </View>
                <Pressable
                  onPress={() => onStepRemove(index)}
                  style={styles.removeStepButton}
                >
                  <Text style={styles.removeStepText}>Remover parada</Text>
                </Pressable>
              </View>
            ))}
            <Pressable
              accessibilityRole="button"
              disabled={steps.length >= 12}
              onPress={onStepAdd}
              style={styles.addStepButton}
            >
              <Text style={styles.addStepText}>+ Adicionar parada</Text>
            </Pressable>
            {adventureError ? (
              <Text accessibilityRole="alert" style={styles.fieldError}>{adventureError}</Text>
            ) : null}
          </>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  courierOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  courierOption: {
    alignItems: 'center',
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
    flexBasis: '29%',
    flexGrow: 1,
    minWidth: 0,
    paddingHorizontal: 4,
    paddingVertical: 10,
  },
  selectedCourierOption: {
    backgroundColor: colors.sand,
    borderColor: colors.primary,
  },
  courierImageRing: {
    alignItems: 'center',
    borderColor: 'transparent',
    borderRadius: 32,
    borderWidth: 3,
    height: 64,
    justifyContent: 'center',
    position: 'relative',
    width: 64,
  },
  selectedCourierImageRing: {
    borderColor: colors.primary,
  },
  courierImage: {
    borderRadius: 29,
    height: 58,
    width: 58,
  },
  courierCheck: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderColor: colors.surface,
    borderRadius: 12,
    borderWidth: 2,
    height: 22,
    justifyContent: 'center',
    position: 'absolute',
    right: -3,
    top: -3,
    width: 22,
  },
  courierCheckText: {
    color: colors.surface,
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 16,
  },
  courierLabel: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 16,
    marginTop: 8,
    textAlign: 'center',
  },
  selectedCourierLabel: {
    color: '#4b2782',
  },
  fieldHint: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  durationPresets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  durationPreset: {
    backgroundColor: colors.sand,
    borderRadius: radii.md,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 16,
  },
  durationRow: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  durationInput: {
    flex: 1,
  },
  durationUnit: {
    color: colors.muted,
    fontSize: 15,
    marginLeft: 12,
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
  fieldError: {
    color: colors.notification,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 7,
  },
  adventureSection: {
    marginTop: 0,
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
  label: {
    color: colors.ink,
    fontFamily: fontFamilies.semiBold,
    fontSize: 13,
    marginBottom: 8,
    marginTop: 14,
  },
  stepCard: {
    backgroundColor: colors.sand,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    marginTop: 12,
    padding: 12,
  },
  stepNumber: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  mapChoice: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 76,
    marginTop: 10,
    padding: 14,
  },
  locationChoiceText: {
    flex: 1,
    paddingRight: 10,
  },
  locationChoiceName: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  locationChoiceDescription: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  mapChoiceArrow: {
    color: colors.primary,
    fontSize: 28,
  },
  requiredField: {
    color: colors.primary,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  optional: {
    color: '#8a8193',
    fontWeight: '400',
  },
  stepDescription: {
    minHeight: 76,
    marginTop: 10,
    textAlignVertical: 'top',
  },
  removeStepButton: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 40,
    marginTop: 4,
  },
  removeStepText: {
    color: '#b42318',
    fontSize: 13,
    fontWeight: '700',
  },
  addStepButton: {
    alignItems: 'center',
    borderColor: colors.primary,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 46,
  },
  addStepText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
})
