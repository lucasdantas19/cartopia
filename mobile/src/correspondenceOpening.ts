import type { DeliveryMessage } from './domain'

/** Only expose a message after the server confirms that its opening is allowed. */
export async function revealConfirmedMessage<T>(
  confirmOpening: () => Promise<T>,
  reveal: (message: T) => void,
) {
  const message = await confirmOpening()
  reveal(message)
  return message
}

export function hasPreviouslyOpenedLetter(openedAt: string | null | undefined) {
  return Boolean(openedAt)
}

let pendingOpenedLetter: { publicId: string; message: DeliveryMessage } | null = null

export function keepOpenedLetterForReturn(publicId: string, message: DeliveryMessage) {
  pendingOpenedLetter = { publicId, message }
}

export function takeOpenedLetterForReturn(publicId: string) {
  if (pendingOpenedLetter?.publicId !== publicId) return null

  const pendingMessage = pendingOpenedLetter.message
  pendingOpenedLetter = null
  return pendingMessage
}
