import test from 'node:test'
import assert from 'node:assert/strict'
import source from './fixtures/wave01/astra1/if-frozen-source.json' with { type: 'json' }
import data from './fixtures/wave01/astra1/if-frozen.json' with { type: 'json' }

// Static specification checks only. No game commands or simulated effect resolution.
const frost = 'VB2-021'
const spear = 'VB2-043'
const [ice, lance] = source.cards
const cases = new Map(data.examples.map(row => [row.id, row]))
const reject = { action: 'reject' }

test('ifFrozen data: pinned VB2 cards and both complete play recipes', () => {
  assert.equal(source.source, 'ccgtnn/shtab2@bb37fb5f480d1deee69a1dd25f00d6f1eb799752')
  assert.deepEqual(source.cards.map(x => x.card.id), [frost, spear])
  const common = { faction: 'Коллегия стихий', type: 'Заклинание', stats: null, needs: [] }
  assert.deepEqual(ice.card, { ...common, id: frost, name: 'Иней', cost: 1, rarity: 'Обычная', archetype: 'Лёд',
    text: 'Заморозьте существо. Если оно уже заморожено, нанесите ему 4 урона.' })
  assert.deepEqual(lance.card, { ...common, id: spear, name: 'Ледяное копьё', cost: 5, rarity: 'Редкая', archetype: 'Общие',
    text: 'Нанесите 4 урона. Если цель заморожена, нанесите 7.' })
  assert.deepEqual(ice.recipe, { version: 2, keywords: [], effects: [{ when: 'play', steps: [{
    if: 'chosenFrozen',
    then: [{ action: 'damage', target: 'chosenUnit', amount: 4 }],
    else: [{ action: 'freeze', target: 'chosenUnit' }],
  }] }] })
  assert.deepEqual(lance.recipe, { version: 2, keywords: [], effects: [{ when: 'play', steps: [{
    if: 'matches', target: 'chosenCharacter', test: { side: 'either', health: 'any', frozen: true },
    then: [{ action: 'damage', target: 'chosenCharacter', amount: 7 }],
    else: [{ action: 'damage', target: 'chosenCharacter', amount: 4 }],
  }] }] })
})

const characters = [
  // case, initial position, side, prior status, source branch
  ['enemy-plain', 'coldAlly', 1, false, 'else'],
  ['enemy-frozen', 'coldEnemy', 1, true, 'then'],
  ['ally-plain', 'coldEnemy', 0, false, 'else'],
  ['ally-frozen', 'coldAlly', 0, true, 'then'],
]
const invalid = {
  missing: null,
  row: { kind: 'row', side: 1, row: 1 },
  'empty-slot': { kind: 'unit', side: 1, slot: 5, uid: 23 },
  'stale-uid': { kind: 'unit', side: 1, slot: 6, uid: 20 },
}
const heroCase = id => id.replace('-', '-hero-')

test('ifFrozen data: complete unique positions, targets and expectations for both cards', () => {
  assert.equal(data.caster, 0)
  assert.ok(data.mana >= Math.max(ice.card.cost, lance.card.cost))
  assert.deepEqual(Object.keys(data.positions).sort(), ['coldAlly', 'coldEnemy'])
  for (const { units, heroes } of Object.values(data.positions)) {
    assert.deepEqual(units.map(u => [u.side, u.slot, u.uid]), [[0, 1, 11], [1, 6, 22]])
    assert.deepEqual(heroes.map(h => h.side), [0, 1])
    for (const actor of [...units, ...heroes]) assert.ok(Number.isInteger(actor.health) && actor.health > 7)
  }
  const required = [...characters.flatMap(([id]) => [id, heroCase(id)]), ...Object.keys(invalid)]
  assert.equal(cases.size, data.examples.length, 'duplicate case ID')
  assert.deepEqual([...cases.keys()].sort(), required.sort())
  for (const row of data.examples) {
    assert.deepEqual(Object.keys(row).sort(), [frost, spear, 'id', 'position', 'target'])
    for (const other of data.examples) {
      if (other.id !== row.id && other.position === row.position) {
        assert.notDeepEqual(other.target, row.target, 'duplicate target in ' + row.position)
      }
    }
  }
})

test('ifFrozen data: each unit example references exactly one original branch', () => {
  for (const [id, position, side, frozen, branch] of characters) {
    const row = cases.get(id)
    const unit = data.positions[position].units[side]
    assert.equal(row.position, position, id)
    assert.equal(unit.frozen, frozen, id)
    assert.deepEqual(row.target, { kind: 'unit', side, slot: unit.slot, uid: unit.uid }, id)
    for (const { card, recipe } of source.cards) {
      assert.deepEqual([row[card.id]], recipe.effects[0].steps[0][branch], id + ' ' + card.id)
    }
  }
})

test('ifFrozen data: heroes excluded for 021, VB2 evidence kept separate from pending VB3 policy for 043', () => {
  for (const [id, position, side, frozen, branch] of characters) {
    const row = cases.get(heroCase(id))
    assert.equal(row.position, position, row.id)
    assert.equal(data.positions[position].heroes[side].frozen, frozen, row.id)
    assert.deepEqual(row.target, { kind: 'hero', side }, row.id)
    assert.deepEqual(row[frost], reject)
    assert.deepEqual(row[spear], { action: 'pending', vb2: lance.recipe.effects[0].steps[0][branch][0] })
  }
})

test('ifFrozen data: no branch assigned to missing, row, vacant or obsolete targets', () => {
  for (const [id, target] of Object.entries(invalid)) {
    assert.deepEqual(cases.get(id), { id, position: 'coldEnemy', target, [frost]: reject, [spear]: reject })
  }
})
