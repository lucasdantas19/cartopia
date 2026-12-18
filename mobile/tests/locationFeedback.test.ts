import assert from 'node:assert/strict'
import test from 'node:test'
import { currentLocationErrorMessage } from '../src/locationFeedback.ts'

test('location error states explain the issue and preserve manual selection', () => {
  for (const state of ['permission', 'unavailable', 'failed'] as const) {
    assert.match(currentLocationErrorMessage(state), /escolh|pesquisar/i)
  }
  assert.match(currentLocationErrorMessage('permission'), /negada/i)
  assert.match(currentLocationErrorMessage('unavailable'), /não está disponível/i)
  assert.match(currentLocationErrorMessage('failed'), /Não foi possível obter/i)
})
