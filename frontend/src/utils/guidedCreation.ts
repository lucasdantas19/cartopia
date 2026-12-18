export const guidedCreationStages = [
  { title: 'Escreva sua carta', hint: 'Preencha os nomes e escreva sua mensagem na folha.' },
  { title: 'Escolha quem leva a carta', hint: 'Cada mensageiro tem seu próprio jeito de viajar.' },
  { title: 'Escolha como viajar', hint: 'Defina o tipo de entrega e os lugares da jornada.' },
  { title: 'Trace o percurso', hint: 'Escolha a origem e o destino da carta.' },
  { title: 'Defina a chegada', hint: 'Escolha quando a carta chega e prepare as paradas, se quiser.' },
  { title: 'Prepare a abertura', hint: 'Escolha como a mensagem será revelada ao destinatário.' },
  { title: 'Confira sua carta', hint: 'Revise os detalhes antes de iniciar a viagem.' },
] as const

export function restoreGuidedStep(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0

  return Math.max(0, Math.min(guidedCreationStages.length - 1, Math.floor(value)))
}

// Version 2 grouped the route, arrival and opening into a single stage.
export function restoreVersionTwoGuidedStep(value: unknown): number {
  const step = Math.min(3, restoreGuidedStep(value))
  return [0, 1, 2, 6][step]
}

// Earlier drafts used separate stages for the recipient and message.
export function restoreLegacyGuidedStep(value: unknown): number {
  const step = Math.min(3, restoreGuidedStep(value))
  return restoreVersionTwoGuidedStep(step < 2 ? 0 : step - 1)
}

export function guidedStepForErrors(fields: Record<string, string[]>): number {
  const keys = Object.keys(fields).filter((key) => fields[key]?.length)
  if (keys.some((key) => ['message', 'sender_name', 'recipient_name', 'recipient_email'].includes(key))) return 0
  if (keys.includes('courier')) return 1
  if (keys.some((key) => /^(delivery_mode|journey_mode)/.test(key))) return 2
  if (keys.some((key) => /^(origin|destination)/.test(key))) return 3
  if (keys.some((key) => /^(arrival_at|duration_minutes|steps|legs|route_visibility|final_duration_minutes)/.test(key))) return 4
  if (keys.some((key) => key.startsWith('unlock_'))) return 5
  return 6
}
