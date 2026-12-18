import assert from 'node:assert/strict'
import test from 'node:test'
import { canAdvanceCreateWizardStage, createWizardProgress, migrateCreateWizardStage } from '../src/createWizard.ts'

test('the five main steps group location selection with route definition', () => {
  assert.deepEqual(createWizardProgress(0), {
    current: 1,
    total: 5,
    label: 'Carta',
    remaining: 4,
  })
  assert.equal(createWizardProgress(1).current, 2)
  assert.equal(createWizardProgress(2).current, 2)
  assert.deepEqual(createWizardProgress(3), {
    current: 3,
    total: 5,
    label: 'Entrega',
    remaining: 2,
  })
  assert.deepEqual(createWizardProgress(4), {
    current: 4,
    total: 5,
    label: 'Abertura',
    remaining: 1,
  })
  assert.deepEqual(createWizardProgress(5), {
    current: 5,
    total: 5,
    label: 'Revisão',
    remaining: 0,
  })
})

test('draft migration maps the previous adventure step to delivery', () => {
  assert.equal(migrateCreateWizardStage(4, 2), 3)
  assert.equal(migrateCreateWizardStage(5, 2), 5)
  assert.equal(migrateCreateWizardStage(4, 3), 4)
  assert.equal(migrateCreateWizardStage(1), 2)
})

test('advance visibility follows the active stage validation and optional fields', () => {
  assert.equal(canAdvanceCreateWizardStage(0, {}, null), true)
  assert.equal(canAdvanceCreateWizardStage(0, { recipientName: 'Obrigatório' }, null), false)
  assert.equal(canAdvanceCreateWizardStage(0, { recipientEmail: 'E-mail inválido' }, null), false)
  assert.equal(canAdvanceCreateWizardStage(1, { message: 'Preenchimento pendente' }, null), true)
  assert.equal(canAdvanceCreateWizardStage(2, { destination: 'Selecione um destino' }, null), false)
  assert.equal(canAdvanceCreateWizardStage(3, { duration: 'Informe um tempo' }, null), false)
  assert.equal(canAdvanceCreateWizardStage(3, {}, 'Adicione uma parada'), false)
  assert.equal(canAdvanceCreateWizardStage(3, {}, null), true)
  assert.equal(canAdvanceCreateWizardStage(4, { unlockPassword: 'Informe a senha' }, null), false)
  assert.equal(canAdvanceCreateWizardStage(5, {}, null), true)
  assert.equal(canAdvanceCreateWizardStage(5, { message: 'Escreva a mensagem' }, null), false)
})
