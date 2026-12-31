import test from 'node:test'
import assert from 'node:assert/strict'
import { createVillage, applyVillage, startError } from '../src/modules/village/index.ts'
import { storageView, orderView } from '../src/modules/village/resources.ts'
import { outpost } from './fixtures/wave01/astra5/outpost.mjs'

function step(state, command) {
  const result = applyVillage(state, command)
  assert.equal(result.error, undefined)
  return result.state
}

test('available quantities and shortages follow each ingredient, including absent stock', () => {
  const setup = outpost()
  setup.recipes[1].cost = { scrap: 3, ingot: 2 }
  setup.materials.scrap.name = 'Титан'
  setup.stock = { scrap: 2 }
  const state = createVillage(setup)
  const order = orderView(state, state.recipes[1])
  assert.deepEqual(order.inputs, [
    { key: 'scrap', name: 'Титан', available: 2, required: 3 },
    { key: 'ingot', name: 'Слиток', available: 0, required: 2 },
  ])
  assert.deepEqual(order.missing, ['Титан ×1', 'Слиток ×2'])
  assert.equal(order.output, 'Обшивка')
  assert.equal(order.job, undefined)
})

test('a full store is independent of material shortage and allows an in-place replacement', () => {
  const state = createVillage({ ...outpost(), capacity: 3, stock: { scrap: 2, ingot: 1 } })
  assert.deepEqual(storageView(state), { stored: 3, reserved: 0, free: 0, total: 3 })
  assert.deepEqual(orderView(state, state.recipes[1]).missing, [])
  assert.equal(startError(state, 'dock'), 'full')
  const busy = step(state, { type: 'start', site: 'kiln' })
  assert.deepEqual(storageView(busy), { stored: 1, reserved: 2, free: 0, total: 3 })
  assert.equal(startError(busy, 'dock'), 'full')
  const done = step(busy, { type: 'advance', ticks: 60 })
  assert.deepEqual(storageView(done), { stored: 2, reserved: 0, free: 1, total: 2 })
  assert.equal(startError(done, 'dock'), undefined)
})

test('two jobs isolate refunds and outputs across pause, cancellation and completion', () => {
  let state = createVillage({ ...outpost(), stock: { scrap: 2, ingot: 1, panel: 1 } })
  state = step(state, { type: 'start', site: 'kiln' })
  state = step(state, { type: 'start', site: 'dock' })
  const [kiln, dock] = state.recipes.map(r => orderView(state, r))
  assert.deepEqual(storageView(state), { stored: 2, reserved: 4, free: 2, total: 6 })
  assert.deepEqual([kiln.ingredients, kiln.output], ['Лом ×2', 'Слиток'])
  assert.deepEqual([dock.ingredients, dock.output], ['Слиток ×1', 'Обшивка'])
  for (const order of [kiln, dock]) {
    assert.equal(order.inputs[0].available, 0)
    assert.deepEqual(order.missing, [])
    assert.equal(order.job.reserved, 2)
  }
  state = step(state, { type: 'pause' })
  assert.equal(step(state, { type: 'advance', ticks: 999 }), state)
  state = step(state, { type: 'cancel', id: kiln.job.id })
  assert.deepEqual(storageView(state), { stored: 4, reserved: 2, free: 2, total: 6 })
  assert.equal(orderView(state, state.recipes[0]).inputs[0].available, 2)
  state = step(state, { type: 'resume' })
  state = step(state, { type: 'advance', ticks: 80 })
  assert.equal(state.stock.panel, 2)
  assert.deepEqual(storageView(state), { stored: 6, reserved: 0, free: 2, total: 6 })
  assert.deepEqual(orderView(state, state.recipes[1]).missing, ['Слиток ×1'])
})

test('repeated ingredient in different sites reflects only uncommitted units', () => {
  const setup = outpost()
  setup.stock = { scrap: 3, ingot: 1 }
  setup.recipes[1].cost = { scrap: 2, ingot: 1 }
  const state = createVillage(setup)
  const busy = step(state, { type: 'start', site: 'kiln' })
  assert.deepEqual(orderView(busy, busy.recipes[1]).missing, ['Лом ×1'])
  const restored = step(busy, { type: 'cancel', id: busy.jobs[0].id })
  assert.deepEqual(orderView(restored, restored.recipes[1]).missing, [])
})
