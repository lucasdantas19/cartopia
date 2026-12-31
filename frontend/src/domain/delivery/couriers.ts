import type { CourierCode } from './types'

export interface CourierOption {
  code: CourierCode
  label: string
  description: string
  motto: string
  cardAsset: string
  iconAsset: string
  image_url?: string | null
  animation_url?: string | null
}

export const couriers: CourierOption[] = [
  { code: 'paper-swallow', label: 'Andorinha de Papel', description: 'Leve e veloz, desliza pelo caminho.', motto: 'Encontra o vento certo.', cardAsset: '/couriers/paper-swallow-card.png', iconAsset: '/couriers/paper-swallow-icon.png' },
  { code: 'postal-cat', label: 'Gatinho Carteiro', description: 'Cuidadoso, curioso e cheio de charme.', motto: 'Nunca perde uma esquina.', cardAsset: '/couriers/postal-cat-card.png', iconAsset: '/couriers/postal-cat-icon.png' },
  { code: 'little-dragon', label: 'Dragão Mensageiro', description: 'Corajoso, caloroso e pronto para voar.', motto: 'Aquece a rota até chegar.', cardAsset: '/couriers/little-dragon-card.png', iconAsset: '/couriers/little-dragon-icon.png' },
]

export function getCourier(code: string): CourierOption {
  return couriers.find((courier) => courier.code === code) ?? couriers[0]
}

export interface CourierRecord {
  code: string
  label: string
  description: string
  motto: string
  art: string
  active: boolean
  image_url?: string | null
  animation_url?: string | null
}

export function catalogOptions(records: CourierRecord[]) {
  return records.map((record) => {
    const { cardAsset, iconAsset } = getCourier(record.art)
    return {
      ...record,
      cardAsset: record.image_url || cardAsset,
      iconAsset: record.image_url || iconAsset,
    }
  })
}

export function courierJourneyAsset(courier: CourierOption, reducedMotion = false) {
  return !reducedMotion && courier.animation_url ? courier.animation_url : courier.iconAsset
}
