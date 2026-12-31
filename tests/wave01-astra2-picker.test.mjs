import test from 'node:test'
import assert from 'node:assert/strict'
import { starterCatalog as catalog } from '../src/modules/cards/index.ts'
import { checkDeck } from '../src/modules/decks/composition.ts'
import { pickCards } from '../src/modules/decks/picker.ts'

const a = 'VB2-002', b = 'VB2-004', c = 'VB2-006'
const context = { catalog, format: { size: 4, maxCopies: 2 }, owned: { [a]: 3, [b]: 1, [c]: 1 } }
const pick = (filter, cards, query = '', ctx = context) =>
  pickCards(ctx, checkDeck(ctx, cards), query, filter)
const ids = rows => rows.map(row => row.card.id)

test('owned includes capped and exhausted cards, addable obeys the same deck check as +', () => {
  const cards = [a,a,b]
  const rows = pick('owned', cards)
  assert.deepEqual(ids(rows), [a,b,c])
  assert.deepEqual(rows.map(r => [r.copies, r.count]), [[3,2],[1,1],[1,0]])
  assert.deepEqual(ids(pick('addable', cards)), [c])
  assert.deepEqual(pick('addable', [...cards,c]), [])
  assert.deepEqual(ids(pick('owned', cards, '  КРОВАВЫЙ ')), [a])
  assert.deepEqual(pick('addable', cards, 'Кровавый'), [])
  assert.deepEqual(ids(pick('addable', cards, 'трех пиратов')), [c])
})

test('no inventory means read-only, empty or invalid inventory grants no copies', () => {
  const browse = pick('owned', [a], a, { ...context, owned: undefined })
  assert.equal(browse[0].copies, undefined)
  assert.equal(browse[0].count, 1)
  assert.match(browse[0].issue, /Только обзор/)
  for (const owned of [{}, Object.create(context.owned), { [a]: -1, [b]: 0.5, [c]: 0 }]) {
    const ctx = { ...context, owned }
    assert.deepEqual(pick('owned', [], '', ctx), [])
    assert.deepEqual(pick('addable', [], '', ctx), [])
    assert.deepEqual(ids(pick('all', [], a, ctx)), [a])
  }
})

test('a different inventory and format update availability without leaking tokens', () => {
  const ctx = { ...context, owned: { [a]: 4, 'VB2-TOKEN-HOUND-PIRATE': 1 }, format: { size: 3, maxCopies: 3 } }
  assert.deepEqual(ids(pick('addable', [a,a], '', ctx)), [a])
  assert.deepEqual(pick('addable', [a,a,a], '', ctx), [])
  assert.deepEqual(ids(pick('owned', [], '', ctx)), [a])
  assert.deepEqual(pick('all', [], 'VB2-TOKEN', ctx), [])
})
