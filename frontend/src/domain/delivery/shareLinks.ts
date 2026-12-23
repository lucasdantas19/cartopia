export function whatsappShareUrl(recipientUrl: string): string {
  const message = `Uma surpresa está a caminho! Acompanhe a viagem e abra sua carta quando ela chegar. 💌\n${recipientUrl}`

  return `https://wa.me/?text=${encodeURIComponent(message)}`
}
