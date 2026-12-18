export function canAdvanceFromOrigin(origin: string, destination: string) {
  const normalizedOrigin = origin.trim()
  return Boolean(normalizedOrigin && normalizedOrigin.toLocaleLowerCase() !== destination.trim().toLocaleLowerCase())
}

export function nextEndpointAfterOrigin(origin: string, destination: string) {
  return canAdvanceFromOrigin(origin, destination) ? 'destination' : null
}
