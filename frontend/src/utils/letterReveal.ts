import type { AccessRole } from '../domain/delivery/types'

export function canInviteLetterCreation(
  role: AccessRole,
  message: string | null,
  visualState: 'closed' | 'opening' | 'opened',
): boolean {
  return role === 'recipient' && message !== null && visualState === 'opened'
}
