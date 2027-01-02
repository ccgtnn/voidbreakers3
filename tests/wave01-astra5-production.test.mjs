import test from 'node:test'
import assert from 'node:assert/strict'
import { createVillage, applyVillage, startError, slots, used, TICK_MS } from '../src/modules/village/index.ts'
import { outpost } from './fixtures/wave01/astra5/outpost.mjs'

const initial = patch => createVillage({ ...outpost(), ...patch })
const start = (s, site = 'kiln') => applyVillage(s, { type: 'start', site })
const advance = (s, ticks) => applyVillage(s, { type: 'advance', ticks })
const cancel = (s, id) => applyVillage(s, { type: 'cancel', id })
function rejected(s, result, error) {
  assert.equal(result.error, error)
  assert.equal(result.state, s)
  assert.deepEqual(result.events, [])
}

test('two manual steps, exact boundary, no automatic chaining or duplicate result', () => {
  const s = initial()
  const run = start(s)
  assert.equal(run.events[0].type, 'started')
  assert.equal(run.state.jobs[0].remaining * TICK_MS, 6000)
  assert.equal(s.stock.scrap, 6)
  assert.equal(run.state.stock.scrap, 4)
  const before = advance(run.state, 59)
  assert.deepEqual(before.events, [])
  assert.equal(before.state.jobs[0].remaining, 1)
  const done = advance(before.state, 1)
  assert.deepEqual(done.events.map(e => [e.type, e.job.id]), [['crafted', 1]])
  assert.deepEqual(done.state.stock, { scrap: 4, ingot: 1 })
  assert.equal(done.state.jobs.length, 0)
  rejected(done.state, cancel(done.state, 1), 'stale-job')
  const dock = start(done.state, 'dock').state
  assert.equal(used(dock), 6)
  const end = advance(dock, Number.MAX_SAFE_INTEGER)
  assert.deepEqual(end.state.stock, { scrap: 4, ingot: 0, panel: 1 })
  assert.equal(end.events.length, 1)
  assert.deepEqual(advance(end.state, 999), { state: end.state, events: [] })
})

test('unknown, busy and missing inputs never take stock or reset progress', () => {
  const s = initial({ stock: { scrap: 2 } })
  for (const site of ['constructor', '__proto__', 'other']) rejected(s, start(s, site), 'invalid-recipe')
  rejected(s, start(s, 'dock'), 'shortage')
  const busy = advance(start(s).state, 14).state
  rejected(busy, start(busy), 'busy')
  assert.equal(busy.jobs[0].remaining, 46)
  rejected(busy, applyVillage(busy, { type: 'collect' }), 'invalid-command')
})

test('full warehouse permits replacement, refuses growth, protects refundable inputs', () => {
  const s = initial({ capacity: 3, stock: { scrap: 2, ingot: 1 } })
  assert.equal(startError(s, 'dock'), 'full')
  rejected(s, start(s, 'dock'), 'full')
  const kiln = start(s).state
  assert.equal(slots(kiln, kiln.stock), 1)
  assert.equal(used(kiln), 3)
  rejected(kiln, start(kiln, 'dock'), 'full')
  const done = advance(kiln, 60).state
  const dock = start(done, 'dock').state
  assert.equal(used(dock), 3)
  assert.equal(used(advance(dock, 80).state), 3)
})

test('two sites reserve independently, cancel refunds once and stale id cannot stop retry', () => {
  const s = initial({ capacity: 4, stock: { scrap: 2, ingot: 1 } })
  const both = start(start(s).state, 'dock').state
  assert.equal(used(both), 4)
  const refund = cancel(advance(both, 59).state, 1)
  assert.equal(refund.events[0].type, 'cancelled')
  assert.deepEqual(refund.state.stock, { scrap: 2, ingot: 0 })
  assert.equal(used(refund.state), 4)
  rejected(refund.state, cancel(refund.state, 1), 'stale-job')
  const retry = start(refund.state).state
  rejected(retry, cancel(retry, 1), 'stale-job')
  const end = advance(retry, 60)
  assert.deepEqual(end.events.map(e => e.job.id), [2, 3])
  assert.equal(end.state.stock.panel, 1)
  assert.equal(end.state.stock.ingot, 1)
  assert.equal(used(end.state), 3)
})

test('pause discards all elapsed ticks, permits refund and requires explicit resume', () => {
  const active = advance(start(initial()).state, 19).state
  const paused = applyVillage(active, { type: 'pause' }).state
  assert.equal(advance(paused, 100000).state, paused)
  rejected(paused, start(paused, 'dock'), 'paused')
  assert.equal(cancel(paused, 1).state.stock.scrap, 6)
  const resumed = applyVillage(paused, { type: 'resume' }).state
  assert.deepEqual(resumed, active)
  assert.equal(advance(resumed, 40).events.length, 0)
  assert.equal(advance(resumed, 41).events.length, 1)
})

test('time must be nonnegative safe integer ticks', () => {
  const s = start(initial()).state
  for (const n of [-1, 0.5, Infinity, NaN, '60', Number.MAX_SAFE_INTEGER + 1]) {
    rejected(s, advance(s, n), 'invalid-time')
  }
  assert.equal(advance(s, 0).state, s)
})

test('snapshots isolate recipes, costs, volumes and initial stock from the caller', () => {
  const input = outpost()
  const s = createVillage(input)
  const active = start(s).state
  input.stock.scrap = 9
  input.materials.ingot.space = 40
  input.recipes[0].cost.scrap = 99
  input.recipes[0].output = 'panel'
  assert.deepEqual(cancel(active, 1).state, { ...s, nextId: 2 })
  assert.equal(advance(active, 60).state.stock.ingot, 1)
  assert.deepEqual(start(s).state, active)
  assert.throws(() => { active.jobs[0].remaining = 0 }, TypeError)
})

test('invalid stock, volumes and capacity are rejected before launch', () => {
  for (const capacity of [0, -1, 5, Infinity, 8.5]) assert.throws(() => initial({ capacity }), RangeError)
  for (const stock of [{ unknown: 1 }, { scrap: -1 }, { scrap: 0.2 }, { scrap: NaN }, { panel: 5 }]) {
    assert.throws(() => initial({ stock }), /invalid-stock/)
  }
  const { materials } = outpost()
  materials.panel.space = 0
  assert.throws(() => initial({ materials }), /invalid-storage/)
})

test('invalid recipe, free production and ambiguous sites fail explicitly', () => {
  const [recipe] = outpost().recipes
  for (const patch of [{ cost: {} }, { cost: { scrap: 0 } }, { cost: { scrap: -1 } },
    { cost: { scrap: 0.5 } }, { cost: { ore: 1 } }, { ticks: 0 }, { ticks: Infinity },
    { ticks: 1.5 }, { output: 'constructor' }, { site: '' }, { output: 'unknown' }]) {
    assert.throws(() => initial({ recipes: [{ ...recipe, ...patch }] }), /invalid-recipe/)
  }
  for (const recipes of [[], [null], [recipe, recipe]]) assert.throws(() => initial({ recipes }), /invalid-recipe/)
})

test('multi-input batch cannot spend partial costs or share reserved stock', () => {
  const { recipes } = outpost()
  recipes[1].cost.scrap = 1
  const poor = initial({ recipes, stock: { ingot: 1 } })
  rejected(poor, start(poor, 'dock'), 'shortage')
  const s = initial({ recipes, stock: { ingot: 1, scrap: 2 } })
  const active = start(s, 'dock').state
  rejected(active, start(active), 'shortage')
  assert.deepEqual(cancel(active, 1).state.stock, s.stock)
})

test('batching and single ticks produce identical states and ordered completion events', () => {
  const s = initial({ stock: { ingot: 1, scrap: 2 } })
  const both = start(start(s, 'dock').state).state
  const bulk = advance(both, 100)
  const events = []
  let state = both
  for (let i = 0; i < 100; i++) {
    const step = advance(state, 1)
    state = step.state
    events.push(...step.events)
  }
  assert.deepEqual(bulk, { state, events })
})

test('all small inventories conserve raw material through both settlement outcomes', () => {
  for (let scrap = 0; scrap <= 5; scrap++) for (let ingot = 0; ingot <= 3; ingot++) {
    for (const capacity of [scrap + ingot, scrap + ingot + 1]) {
      if (!capacity) continue
      for (const order of [['kiln', 'dock'], ['dock', 'kiln']]) {
        let s = initial({ capacity, stock: { scrap, ingot } })
        for (const site of order) s = start(s, site).state
        const check = state => {
          assert.ok(used(state) <= capacity)
          const value = bag => (bag.scrap ?? 0) + 2 * ((bag.ingot ?? 0) + (bag.panel ?? 0))
          assert.equal(state.jobs.reduce((n, j) => n + value(j.recipe.cost), value(state.stock)), scrap + 2 * ingot)
        }
        check(s)
        for (const job of s.jobs) {
          const refunded = cancel(s, job.id).state
          check(refunded)
          check(advance(refunded, 80).state)
        }
        check(advance(s, 80).state)
      }
    }
  }
})
