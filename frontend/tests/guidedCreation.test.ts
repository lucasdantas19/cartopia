import assert from 'node:assert/strict'
import test from 'node:test'
import {
  guidedCreationStages,
  guidedStepForErrors,
  restoreGuidedStep,
  restoreLegacyGuidedStep,
  restoreVersionTwoGuidedStep,
} from '../src/utils/guidedCreation.ts'

test('guided creation separates travel, route, arrival and opening', () => {
  assert.equal(guidedCreationStages.length, 7)
  assert.match(guidedCreationStages[0].title, /carta/i)
  assert.match(guidedCreationStages[6].title, /confira/i)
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
  assert.deepEqual([0, 1, 2, 3].map(restoreVersionTwoGuidedStep), [0, 1, 2, 6])
})

test('returns validation errors to the relevant stage', () => {
  assert.equal(guidedStepForErrors({ message: ['Obrigatória'] }), 0)
  assert.equal(guidedStepForErrors({ courier: ['Inválido'] }), 1)
  assert.equal(guidedStepForErrors({ delivery_mode: ['Inválido'] }), 2)
  assert.equal(guidedStepForErrors({ destination_location: ['Inválido'] }), 3)
  assert.equal(guidedStepForErrors({ 'steps.0.arrival_at': ['Inválido'] }), 4)
  assert.equal(guidedStepForErrors({ unlock_password: ['Obrigatória'] }), 5)
  assert.equal(guidedStepForErrors({}), 6)
  assert.equal(guidedStepForErrors({ destination: ['Inválido'], recipient_name: ['Obrigatório'] }), 0)
})
