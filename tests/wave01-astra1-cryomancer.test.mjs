import test from 'node:test'
import assert from 'node:assert/strict'
import data from './fixtures/wave01/astra1/cryomancer.json' with { type: 'json' }

const cases = new Map(data.cases.map(c => [c.id, c]))

test('023 data: pinned first-only recipe and complete independent cases', () => {
  assert.equal(data.source, 'ccgtnn/shtab2@bb37fb5f480d1deee69a1dd25f00d6f1eb799752')
  assert.equal(data.card, 'VB2-023')
  assert.equal(data.text, 'Когда вы впервые за ход замораживаете противника, получите 2 брони.')
  assert.deepEqual(data.recipe, { version: 3, keywords: [], auras: [], effects: [{
    when: 'freezeEnemy', steps: [{ action: 'armor', target: 'ownHero', amount: 2 }], first: true,
  }] })
  assert.equal(cases.size, data.cases.length)
  assert.deepEqual([...cases.keys()].sort(), ['copies', 'duel', 'group', 'inactive', 'invalid', 'late', 'repeat', 'sides'])
})

// Recorded VB2 observations. No event dispatch or armor calculation in these tests.
function check(id, setup, trace) {
  const { steps, id: key, ...initial } = cases.get(id)
  assert.deepEqual(initial, setup, key)
  assert.deepEqual(steps.map(({ hits, passTo, place, signals, seen, armor }) => {
    assert.equal([hits, passTo, place].filter(Boolean).length, 1)
    return [hits ?? (passTo ? 'pass ' + passTo : 'place ' + place), signals, seen, armor]
  }), trace, id)
}

test('023 data: prior freeze, multiple contacts and hero allegiance', () => {
  check('repeat', { mages: ['a1'], frozen: ['y'] }, [
    [['y'], 0, [0, 0], [0, 0]], [['z'], 1, [1, 0], [2, 0]], [['z'], 0, [1, 0], [2, 0]],
  ])
  check('group', { mages: ['a1'], frozen: ['y'] }, [
    [['y', 'z', 'w'], 2, [1, 0], [2, 0]], [['B'], 1, [1, 0], [2, 0]],
  ])
  check('sides', { mages: ['a1', 'b1'] }, [
    [['x', 'A'], 0, [0, 0], [0, 0]], [['B'], 1, [1, 0], [2, 0]],
  ])
})

test('023 data: invalid contacts preserve first, absent or inactive listeners do not', () => {
  check('invalid', { mages: ['a1'], dead: ['y'], barrier: ['z'] }, [
    [['y', 'missing', 'z'], 0, [0, 0], [0, 0]], [['w'], 1, [1, 0], [2, 0]],
  ])
  check('inactive', { mages: ['a1', 'a2'], dead: ['a1'], silenced: ['a2'] }, [
    [['y'], 1, [1, 0], [0, 0]],
  ])
  check('late', { mages: [] }, [
    [['y'], 1, [1, 0], [0, 0]], ['place a1', 0, [1, 0], [0, 0]], [['z'], 1, [1, 0], [0, 0]],
  ])
})

test('023 data: copies share the first signal and duel turns reset both flags, retaining armor', () => {
  check('copies', { mages: ['a1', 'a2', 'b1'] }, [
    [['y', 'z'], 2, [1, 0], [4, 0]], [['w'], 1, [1, 0], [4, 0]],
  ])
  check('duel', { mages: ['a1', 'b1'] }, [
    [['y'], 1, [1, 0], [2, 0]], ['pass B', 0, [0, 0], [2, 0]],
    [['x'], 1, [0, 1], [2, 2]], ['pass A', 0, [0, 0], [2, 2]], [['y'], 1, [1, 0], [4, 2]],
  ])
})
