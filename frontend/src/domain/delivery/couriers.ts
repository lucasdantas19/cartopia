import type { CourierCode } from './types'

export interface CourierOption {
  code: CourierCode
  label: string
  description: string
  motto: string
  cardAsset: string
  iconAsset: string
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
}

export function catalogOptions(records: CourierRecord[]) {
  return records.map((record) => {
    const { cardAsset, iconAsset } = getCourier(record.art)
    return { ...record, cardAsset, iconAsset }
  })
}
