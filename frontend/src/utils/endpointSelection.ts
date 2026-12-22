import type { DeliveryLocationValue } from '../domain/delivery/types'

type Candidate = { label: string; latitude?: number; longitude?: number }

export function sameEndpoint(
  first: Candidate | null | undefined,
  second: Candidate | null | undefined,
): boolean {
  return Boolean(
    first && second &&
    first.latitude !== undefined && first.longitude !== undefined &&
    first.latitude === second.latitude && first.longitude === second.longitude,
  )
}

export function endpointSelectionError(
  candidate: Candidate | null | undefined,
  other: DeliveryLocationValue | null,
): string {
  if (
    !candidate || !candidate.label.trim() ||
    candidate.latitude === undefined || !Number.isFinite(candidate.latitude) ||
    candidate.longitude === undefined || !Number.isFinite(candidate.longitude) ||
    Math.abs(candidate.latitude) > 90 || Math.abs(candidate.longitude) > 180
  ) {
    return 'Escolha um ponto no mapa e informe o nome do local.'
  }
  if (candidate.label.trim().length > 160) return 'O nome do local deve ter até 160 caracteres.'
  if (sameEndpoint(candidate, other)) return 'A origem e o destino precisam ser diferentes.'
  return ''
}
