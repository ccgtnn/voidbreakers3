import test from 'node:test'
import assert from 'node:assert/strict'
import data from './fixtures/wave01/astra1/shard-price.json' with { type: 'json' }

const { card, recipe, boards, sequences, payments } = data

test('022 data: conditional price is independent of the chosen damage target', () => {
  assert.equal(data.source, 'ccgtnn/shtab2@bb37fb5f480d1deee69a1dd25f00d6f1eb799752')
  assert.equal(card.id, 'VB2-022')
  assert.equal(card.cost, 2)
  assert.equal(card.text, 'Нанесите 2 урона. Стоит на 1 меньше, если есть замороженный противник.')
  assert.deepEqual(recipe, { version: 2, keywords: [], effects: [{
    when: 'play', price: { delta: -1, test: { side: 'enemy', health: 'any', frozen: true } },
    steps: [{ action: 'damage', target: 'chosenCharacter', amount: 2 }],
  }] })
})

test('022 data: one hand instance, live price changes and no stacking', () => {
  assert.deepEqual(boards, {
    warm: { frozen: [] }, own: { frozen: ['ownHero', 'ally'] }, hero: { frozen: ['enemyHero'] },
    one: { frozen: ['enemyA'] }, two: { frozen: ['enemyA', 'enemyB'] },
    oneLeft: { frozen: ['enemyB'], dead: ['enemyA'] }, lastDied: { frozen: ['enemyA'], dead: ['enemyA'] },
  })
  // Recorded quotes from VB2, never inferred by running a pricing rule here.
  const traces = {
    'freeze-thaw': [['warm', 2], ['one', 1], ['warm', 2]],
    'already-frozen': [['one', 1], ['two', 1], ['oneLeft', 1]],
    'last-death': [['one', 1], ['lastDied', 2]],
    owner: [['own', 2], ['hero', 1], ['warm', 2]],
  }
  assert.deepEqual(sequences.map(s => s.id).sort(), Object.keys(traces).sort())
  for (const { id, mana, steps } of sequences) {
    assert.equal(mana, 1)
    assert.deepEqual(steps.map(s => [s.board, s.cost]), traces[id], id)
    for (const s of steps) assert.equal(s.affordable, s.cost <= mana, id)
  }
})

test('022 data: exact payment, rejection without spending, free and fixed prices', () => {
  for (const { id, mana, cost, paid, left, board } of payments) {
    assert.ok(Object.hasOwn(boards, board), id)
    assert.ok([mana, cost, left].every(n => Number.isInteger(n) && n >= 0), id)
    assert.equal(paid, cost <= mana, id)
    assert.equal(mana - left, paid ? cost : 0, id)
  }
  assert.deepEqual(payments.map(({ id, board, mana, cost, paid, left, ...mods }) => [id, board, mana, cost, mods]), [
    ['full', 'warm', 2, 2, {}], ['short', 'one', 0, 1, {}], ['other', 'one', 1, 1, {}],
    ['tax', 'two', 2, 3, { auraNet: -2 }], ['combined', 'two', 0, 0, { auraNet: 1 }],
    ['auraFloor', 'warm', 1, 1, { auraNet: 3 }], ['ice', 'one', 0, 0, { schoolDelta: -2 }],
    ['hand', 'one', 4, 3, { handDelta: 2 }], ['first', 'one', 0, 0, { firstDelta: -1 }],
    ['fixed', 'one', 4, 4, { fixed: 4, auraNet: 1, handDelta: 2, schoolDelta: -2 }],
  ])
})
