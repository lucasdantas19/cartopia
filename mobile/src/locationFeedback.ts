export type CurrentLocationError = 'permission' | 'unavailable' | 'failed'

export function currentLocationErrorMessage(error: CurrentLocationError) {
  if (error === 'permission') return 'Permissão de localização negada. Você ainda pode escolher um ponto no mapa ou pesquisar um lugar.'
  if (error === 'unavailable') return 'Sua localização não está disponível agora. Escolha um ponto no mapa ou pesquise um lugar.'
  return 'Não foi possível obter sua localização. Tente novamente ou escolha um ponto manualmente.'
}
