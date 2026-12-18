import assert from 'node:assert/strict'
import test from 'node:test'
import { nextEndpointAfterOrigin } from '../src/routeSelection.ts'

test('confirming an imaginary origin advances to destination when distinct', () => {
  assert.equal(nextEndpointAfterOrigin('Nárnia', ''), 'destination')
  assert.equal(nextEndpointAfterOrigin('  Nárnia  ', 'O seu coração'), 'destination')
})

test('imaginary origin cannot advance when blank or equal to destination', () => {
  assert.equal(nextEndpointAfterOrigin('  ', ''), null)
  assert.equal(nextEndpointAfterOrigin('Nárnia', ' nárnia '), null)
})
