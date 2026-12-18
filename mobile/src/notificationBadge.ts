export function notificationBadgeText(count: number) {
  return count > 99 ? '99+' : String(Math.max(0, count))
}
