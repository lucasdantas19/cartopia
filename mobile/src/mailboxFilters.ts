export type MailboxDatePreset =
  | 'any'
  | 'today'
  | 'last7'
  | 'last30'
  | 'thisMonth'
  | 'thisYear'
  | 'custom'

export type MailboxOpeningFilter = 'all' | 'unopened' | 'opened'

export function mailboxOpenedFilter(filter: MailboxOpeningFilter) {
  if (filter === 'all') return undefined
  return filter === 'opened'
}

export type MailboxDateFilter = {
  preset: MailboxDatePreset
  label: string
  from: string | null
  to: string | null
  fromDate: string | null
  toDate: string | null
}

export const mailboxDateOptions: Array<{ preset: MailboxDatePreset; label: string }> = [
  { preset: 'any', label: 'Qualquer data' },
  { preset: 'today', label: 'Hoje' },
  { preset: 'last7', label: 'Últimos 7 dias' },
  { preset: 'last30', label: 'Últimos 30 dias' },
  { preset: 'thisMonth', label: 'Este mês' },
  { preset: 'thisYear', label: 'Este ano' },
  { preset: 'custom', label: 'Personalizado' },
]

function localDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseLocalDate(value: string): Date | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim())
  if (!match) return null

  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  const date = new Date(year, month - 1, day)

  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) return null

  return date
}

function rangeFromDates(
  preset: MailboxDatePreset,
  label: string,
  start: Date,
  end: Date,
  now: Date,
): MailboxDateFilter {
  const startOfDay = new Date(start.getFullYear(), start.getMonth(), start.getDate())
  const endOfDay = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1)
  const inclusiveEnd = new Date(Math.min(endOfDay.getTime() - 1, now.getTime()))

  return {
    preset,
    label,
    from: startOfDay.toISOString(),
    to: inclusiveEnd.toISOString(),
    fromDate: localDateKey(startOfDay),
    toDate: localDateKey(end),
  }
}

export function makeMailboxDateFilter(
  preset: MailboxDatePreset,
  now = new Date(),
  customStart = '',
  customEnd = '',
): MailboxDateFilter | null {
  if (preset === 'any') {
    return {
      preset,
      label: 'Qualquer data',
      from: null,
      to: null,
      fromDate: null,
      toDate: null,
    }
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  if (preset === 'custom') {
    const start = parseLocalDate(customStart)
    const end = parseLocalDate(customEnd)
    if (!start || !end) return null
    if (start.getTime() > end.getTime() || end.getTime() > today.getTime()) return null

    return rangeFromDates(preset, `${customStart} – ${customEnd}`, start, end, now)
  }

  const start = new Date(today)
  if (preset === 'last7') start.setDate(start.getDate() - 6)
  if (preset === 'last30') start.setDate(start.getDate() - 29)
  if (preset === 'thisMonth') start.setDate(1)
  if (preset === 'thisYear') start.setMonth(0, 1)

  const option = mailboxDateOptions.find((item) => item.preset === preset)
  if (!option) return null
  return rangeFromDates(preset, option.label, start, today, now)
}

export function pluralizedUnreadSubtitle(count: number) {
  if (count === 0) return 'Suas cartas recebidas.'
  return `Você tem ${count} carta${count === 1 ? '' : 's'} para abrir.`
}
