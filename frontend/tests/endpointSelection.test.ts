import assert from 'node:assert/strict'
import test from 'node:test'
import { endpointSelectionError, sameEndpoint } from '../src/utils/endpointSelection.ts'

const origin = { label: 'Campina Grande', latitude: -7.23, longitude: -35.88 }
const destination = { label: 'João Pessoa', latitude: -7.11, longitude: -34.86 }

test('only distinct valid places can be confirmed', () => {
  assert.equal(endpointSelectionError(origin, destination), '')
  assert.match(endpointSelectionError({ ...origin, label: 'Outro nome' }, origin), /diferentes/)
  assert.equal(sameEndpoint(origin, destination), false)
  assert.equal(sameEndpoint({ ...origin, label: 'Casa' }, origin), true)
})

test('missing, invalid or unnamed coordinates cannot be confirmed', () => {
  for (const candidate of [null, { label: 'Lugar' }, { ...origin, label: '   ' }, { ...origin, latitude: NaN }, { ...origin, longitude: 181 }]) {
    assert.match(endpointSelectionError(candidate, null), /Escolha um ponto/)
  }
  assert.match(endpointSelectionError({ ...origin, label: 'a'.repeat(161) }, null), /160/)
})
