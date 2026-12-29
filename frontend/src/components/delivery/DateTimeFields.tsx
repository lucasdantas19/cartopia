import { localDateTimePartLimits } from '../../utils/localDateTimeInput'

interface DateTimeFieldsProps {
  idPrefix: string
  dateLabel: string
  timeLabel: string
  date: string
  time: string
  min?: string
  max?: string
  invalid?: boolean
  errorId?: string
  disabled?: boolean
  onDateChange: (value: string) => void
  onTimeChange: (value: string) => void
}

export function DateTimeFields({
  idPrefix,
  dateLabel,
  timeLabel,
  date,
  time,
  min,
  max,
  invalid = false,
  errorId,
  disabled = false,
  onDateChange,
  onTimeChange,
}: DateTimeFieldsProps) {
  const limits = localDateTimePartLimits(date, min, max)

  return (
    <div className={`date-time-fields${invalid ? ' has-error' : ''}`}>
      <div className="date-time-field">
        <label htmlFor={`${idPrefix}-date`}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3.5" y="5" width="17" height="16" rx="2" />
            <path d="M7.5 3v4M16.5 3v4M3.5 9.5h17" />
            <path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01" />
          </svg>
          {dateLabel}
        </label>
        <input
          id={`${idPrefix}-date`}
          type="date"
          lang="pt-BR"
          required
          disabled={disabled}
          min={limits.dateMin}
          max={limits.dateMax}
          value={date}
          aria-invalid={invalid || undefined}
          aria-describedby={errorId}
          onChange={(event) => onDateChange(event.target.value)}
        />
      </div>
      <div className="date-time-field">
        <label htmlFor={`${idPrefix}-time`}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 6.5v5.8l4 2.4" />
          </svg>
          {timeLabel}
        </label>
        <input
          id={`${idPrefix}-time`}
          type="time"
          lang="pt-BR"
          step={60}
          required
          disabled={disabled}
          min={limits.timeMin}
          max={limits.timeMax}
          value={time}
          aria-invalid={invalid || undefined}
          aria-describedby={errorId}
          onChange={(event) => onTimeChange(event.target.value)}
        />
      </div>
    </div>
  )
}
