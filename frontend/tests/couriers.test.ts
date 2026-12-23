import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogOptions, couriers, getCourier } from '../src/domain/delivery/couriers.ts'

test('lists all supported couriers with assets', () => {
  assert.deepEqual(couriers.map((courier) => courier.code), ['paper-swallow', 'postal-cat', 'little-dragon'])
  for (const courier of couriers) {
    assert.match(courier.cardAsset, /^\/couriers\/.*-card\.png$/)
    assert.match(courier.iconAsset, /^\/couriers\/.*-icon\.png$/)
  }
})

test('falls back to the paper swallow for unknown courier codes', () => {
  assert.equal(getCourier('unknown-courier').code, 'paper-swallow')
})

test('catalog entries retain their own identity and only reuse bundled artwork', () => {
  const record = {
    code: 'gato-azul', label: 'Gato Azul', description: 'Leve', motto: 'Vamos!',
    active: false, art: 'postal-cat',
  }
  const [item, fallback] = catalogOptions([record, { ...record, art: '../invalid' }])
  assert.equal(item.code, record.code)
  assert.equal(item.label, record.label)
  assert.equal(item.iconAsset, getCourier('postal-cat').iconAsset)
  assert.equal(fallback.cardAsset, getCourier('paper-swallow').cardAsset)
})
