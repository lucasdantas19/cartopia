import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatJourneyMinutes,
  guidedCreationStages,
  guidedStepForErrors,
  restoreGuidedStep,
  restoreLegacyGuidedStep,
  restoreVersionTwoGuidedStep,
  restoreVersionThreeGuidedStep,
} from '../src/utils/guidedCreation.ts'

test('guided creation separates the route and combines arrival with opening', () => {
  assert.equal(guidedCreationStages.length, 6)
  assert.match(guidedCreationStages[0].title, /carta/i)
  assert.match(guidedCreationStages[5].title, /confira/i)
})

test('restores a valid guided stage and bounds outdated values', () => {
  assert.equal(restoreGuidedStep(2), 2)
  assert.equal(restoreGuidedStep(99), guidedCreationStages.length - 1)
  assert.equal(restoreGuidedStep(-4), 0)
  assert.equal(restoreGuidedStep(2.8), 2)
  assert.equal(restoreGuidedStep('3'), 0)
})

test('restores older drafts into corresponding stages', () => {
  assert.deepEqual([0, 1, 2, 3].map(restoreLegacyGuidedStep), [0, 0, 1, 2])
  assert.deepEqual([0, 1, 2, 3].map(restoreVersionTwoGuidedStep), [0, 1, 2, 5])
})

test('returns validation errors to the relevant stage', () => {
  assert.equal(guidedStepForErrors({ message: ['Obrigatória'] }), 0)
  assert.equal(guidedStepForErrors({ courier: ['Inválido'] }), 1)
  assert.equal(guidedStepForErrors({ delivery_mode: ['Inválido'] }), 2)
  assert.equal(guidedStepForErrors({ destination_location: ['Inválido'] }), 3)
  assert.equal(guidedStepForErrors({ 'steps.0.arrival_at': ['Inválido'] }), 4)
  assert.equal(guidedStepForErrors({ unlock_password: ['Obrigatória'] }), 4)
  assert.equal(guidedStepForErrors({}), 5)
  assert.equal(guidedStepForErrors({ destination: ['Inválido'], recipient_name: ['Obrigatório'] }), 0)
})

test('restores seven-stage drafts without losing arrival or opening', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(restoreVersionThreeGuidedStep), [0, 1, 2, 3, 4, 4, 5])
  assert.equal(restoreVersionThreeGuidedStep('5'), 0)
  assert.equal(restoreVersionThreeGuidedStep(99), 5)
})

test('formats estimated travel time without introducing duration limits', () => {
  assert.equal(formatJourneyMinutes(0), '')
  assert.equal(formatJourneyMinutes(Number.NaN), '')
  assert.equal(formatJourneyMinutes(60), '1 hora')
  assert.equal(formatJourneyMinutes(90), '1 hora e 30 minutos')
  assert.equal(formatJourneyMinutes(1501), '1 dia e 1 hora e 1 minuto')
})
