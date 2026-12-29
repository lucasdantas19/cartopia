import assert from 'node:assert/strict'
import test from 'node:test'
import {
  combineLocalDateTime,
  localDateTimePartLimits,
  localDateTimeToIso,
  splitLocalDateTime,
  updateLocalDateTimeParts,
} from '../src/utils/localDateTimeInput.ts'

test('keeps date and time independent while combining a complete local value', () => {
  const dateUpdate = updateLocalDateTimeParts(
    { date: '', time: '16:30' },
    'date',
    '2026-12-29',
  )
  const timeUpdate = updateLocalDateTimeParts(
    { date: dateUpdate.date, time: dateUpdate.time },
    'time',
    '18:45',
  )

  assert.deepEqual(dateUpdate, {
    date: '2026-12-29',
    time: '16:30',
    value: '2026-12-29T16:30',
  })
  assert.deepEqual(timeUpdate, {
    date: '2026-12-29',
    time: '18:45',
    value: '2026-12-29T18:45',
  })
})

test('splits existing local values for restored form drafts', () => {
  assert.deepEqual(splitLocalDateTime('2026-12-29T16:30'), {
    date: '2026-12-29',
    time: '16:30',
  })
  assert.deepEqual(splitLocalDateTime(''), { date: '', time: '' })
})

test('rejects incomplete and invalid date or time values', () => {
  assert.equal(combineLocalDateTime('', '16:30'), '')
  assert.equal(combineLocalDateTime('2026-02-30', '16:30'), '')
  assert.equal(combineLocalDateTime('2026-12-29', '24:00'), '')
  assert.equal(combineLocalDateTime('2026-12-29', '16:60'), '')
})

test('applies date bounds and same-day time bounds from journey constraints', () => {
  assert.deepEqual(localDateTimePartLimits(
    '2026-12-29',
    '2026-12-29T16:30',
    '2026-12-29T18:00',
  ), {
    dateMin: '2026-12-29',
    dateMax: '2026-12-29',
    timeMin: '16:30',
    timeMax: '18:00',
  })
  assert.deepEqual(localDateTimePartLimits('2026-12-30', '2026-12-29T16:30'), {
    dateMin: '2026-12-29',
    dateMax: undefined,
    timeMin: undefined,
    timeMax: undefined,
  })
})

test('converts the combined local value to the same ISO instant as the existing payload flow', () => {
  const localValue = '2026-12-29T16:30'

  assert.equal(localDateTimeToIso(localValue), new Date(localValue).toISOString())
  assert.equal(
    new Date(localDateTimeToIso(localValue)).getTime(),
    new Date(localValue).getTime(),
  )
})
