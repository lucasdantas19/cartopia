export type LocalDateTimeParts = {
  date: string
  time: string
}

export type LocalDateTimePartLimits = {
  dateMin?: string
  dateMax?: string
  timeMin?: string
  timeMax?: string
}

export function splitLocalDateTime(value?: string): LocalDateTimeParts {
  if (!value) return { date: '', time: '' }

  const [date = '', time = ''] = value.split('T')

  return {
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '',
    time: /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time.slice(0, 5)) ? time.slice(0, 5) : '',
  }
}

export function combineLocalDateTime(date: string, time: string): string {
  const dateMatch = date.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const timeMatch = time.match(/^(\d{2}):(\d{2})$/)

  if (!dateMatch || !timeMatch) return ''

  const [, year, month, day] = dateMatch
  const [, hour, minute] = timeMatch
  const parsedDate = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))

  if (
    parsedDate.getUTCFullYear() !== Number(year) ||
    parsedDate.getUTCMonth() !== Number(month) - 1 ||
    parsedDate.getUTCDate() !== Number(day) ||
    Number(hour) > 23 ||
    Number(minute) > 59
  ) {
    return ''
  }

  return `${date}T${time}`
}

export function updateLocalDateTimeParts(
  current: LocalDateTimeParts,
  part: keyof LocalDateTimeParts,
  value: string,
): LocalDateTimeParts & { value: string } {
  const next = { ...current, [part]: value }

  return {
    ...next,
    value: combineLocalDateTime(next.date, next.time),
  }
}

export function localDateTimePartLimits(
  date: string,
  min?: string,
  max?: string,
): LocalDateTimePartLimits {
  return {
    dateMin: min?.slice(0, 10),
    dateMax: max?.slice(0, 10),
    timeMin: min?.startsWith(`${date}T`) ? min.slice(11, 16) : undefined,
    timeMax: max?.startsWith(`${date}T`) ? max.slice(11, 16) : undefined,
  }
}

export function localDateTimeToIso(value: string): string {
  const { date, time } = splitLocalDateTime(value)
  const combined = combineLocalDateTime(date, time)

  if (!combined) throw new Error('Invalid local date and time')

  return new Date(combined).toISOString()
}
