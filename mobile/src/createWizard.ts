import type { CreateDeliveryErrors } from './createDeliveryForm'

export type CreateWizardStage = 0 | 1 | 2 | 3 | 4 | 5

export function createWizardProgress(stage: CreateWizardStage) {
  const total = 5
  const current = stage === 0
    ? 1
    : stage <= 2
      ? 2
      : stage === 3
        ? 3
        : stage === 4
          ? 4
          : 5
  const labels = ['Carta', 'Percurso', 'Entrega', 'Abertura', 'Revisão']
  const label = labels[current - 1]

  return { current, total, label, remaining: total - current }
}

export function migrateCreateWizardStage(stage: number, flowVersion?: number): CreateWizardStage {
  if (flowVersion === 2) {
    if (stage === 4) return 3
    return Math.max(0, Math.min(5, stage)) as CreateWizardStage
  }

  if (flowVersion === 3) {
    return Math.max(0, Math.min(5, stage)) as CreateWizardStage
  }

  if (stage === 0) return 0
  if (stage === 1) return 2
  return 5
}

export function canAdvanceCreateWizardStage(
  stage: CreateWizardStage,
  errors: CreateDeliveryErrors,
  adventureError: string | null,
) {
  const requiredFields: Partial<Record<CreateWizardStage, (keyof CreateDeliveryErrors)[]>> = {
    0: ['recipientName', 'recipientEmail', 'message', 'senderName'],
    1: [],
    2: ['origin', 'destination'],
    3: ['duration'],
    4: ['unlockPassword'],
  }
  const invalidRequiredField = (requiredFields[stage] ?? []).some((field) => Boolean(errors[field]))
  const invalidReview = stage === 5 && Object.values(errors).some(Boolean)
  const invalidAdventure = (stage === 3 || stage === 5) && Boolean(adventureError)

  return !invalidRequiredField && !invalidReview && !invalidAdventure
}
