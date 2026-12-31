import test from 'node:test'
import assert from 'node:assert/strict'
import data from './fixtures/wave01/astra1/freeze-group.json' with { type: 'json' }

const { positions, examples, heroes, allies } = data
const unique = ids => assert.equal(new Set(ids).size, ids.length)
const casts = examples.filter(e => e.result === 'cast')

test('024 fixture: pinned free unit recipe and complete independent examples', () => {
  assert.equal(data.source, 'ccgtnn/shtab2@bb37fb5f480d1deee69a1dd25f00d6f1eb799752')
  assert.equal(data.card, 'VB2-024')
  assert.deepEqual(data.recipe, { version: 2, keywords: [], effects: [{ when: 'play', steps: [
    { action: 'freezeGroup', target: 'free', scope: 'units', limit: 3 },
  ] }] })
  assert.deepEqual(heroes, [1, 2])
  assert.deepEqual(allies, [3, 4])
  assert.deepEqual(casts.map(e => e.position).sort(), ['five', 'four', 'frozenOnly', 'one', 'three'])
  assert.deepEqual(new Set(examples.map(e => e.position)), new Set(Object.keys(positions)))
  unique(examples.map(e => JSON.stringify([e.position, e.result, e.explicitTarget])))
})

test('024 fixture: only eligible enemy units, in source order, including prior freezes', () => {
  for (const { enemyRow, pool, ...flags } of Object.values(positions)) {
    unique([...heroes, ...allies, ...enemyRow])
    unique(pool)
    for (const ids of Object.values(flags)) {
      unique(ids)
      assert.ok(ids.every(id => enemyRow.includes(id)))
    }
    const excluded = ['barrier', 'busy', 'spent', 'hpZero', 'shownZero'].flatMap(k => flags[k] ?? [])
    assert.deepEqual(pool, enemyRow.filter(id => !excluded.includes(id)))
  }
  assert.deepEqual(positions.blocked, { enemyRow: [11, 12, 13, 14, 15], barrier: [11], busy: [12],
    spent: [13], hpZero: [14], shownZero: [15], pool: [] })
  assert.deepEqual(positions.one, { enemyRow: [9, 6], barrier: [9], ward: [6], cloak: [6], divine: [6], pool: [6] })
  assert.deepEqual(positions.frozenOnly.frozen, [7])
  assert.deepEqual(positions.five.frozen, [17])
})

test('024 fixture: no draws or contacts for previews, explicit targets or empty pools', () => {
  const skipped = examples.filter(e => e.result !== 'cast')
  assert.deepEqual(skipped.map(e => [e.position, e.result, e.explicitTarget]), [
    ['empty', 'reject', undefined], ['blocked', 'reject', undefined], ['four', 'preview', undefined],
    ['four', 'reject', 2], ['four', 'reject', 8],
  ])
  assert.deepEqual(positions.empty.enemyRow, [])
  for (const e of skipped) {
    assert.deepEqual(e.rolls, [])
    assert.deepEqual(e.targets, [])
  }
})

test('024 fixture: distinct contacts and exact draw traces checked against VB2 sample.ts', () => {
  // Fixed observations, not a second sampler or RNG.
  const traces = {
    one: [1, [], [6]], frozenOnly: [1, [], [7]], three: [3, [], [31, 19, 8]],
    four: [4, [0.5, 0.5, 0.5], [35, 8, 9]],
    five: [5, [0.6, 0.25, 0.875], [29, 17, 63]],
  }
  for (const e of casts) {
    const { pool } = positions[e.position]
    assert.equal(e.explicitTarget, undefined)
    assert.deepEqual([pool.length, e.rolls, e.targets], traces[e.position])
    unique(e.targets)
    assert.ok(e.targets.every(id => pool.includes(id)))
    if (pool.length <= 3) assert.deepEqual(e.targets, pool)
  }
})
