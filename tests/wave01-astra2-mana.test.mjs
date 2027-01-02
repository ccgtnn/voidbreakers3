import test from 'node:test'
import assert from 'node:assert/strict'
import { starterCatalog, starterDecks } from '../src/modules/cards/index.ts'
import { manaCurve } from '../src/modules/decks/mana.ts'

test('empty curve has a finite scale and no phantom cards', () => {
  const curve = manaCurve(starterCatalog, [])
  assert.equal(curve.total, 0)
  assert.equal(curve.unknown, 0)
  assert.equal(curve.peak, 1)
  assert.ok(curve.buckets.every(b => !b.count))
})

test('full deck counts all copies; replacing the list does not mutate previous data', () => {
  const { cards } = starterDecks[0]
  const full = manaCurve(starterCatalog, cards)
  const shorter = manaCurve(starterCatalog, cards.slice(1))
  assert.equal(full.total, cards.length)
  assert.equal(full.peak, 8)
  assert.deepEqual(full.buckets.map(b => b.count), [0,4,6,8,0,2,0,0])
  assert.equal(shorter.buckets[1].count, 3)
  assert.equal(shorter.total, cards.length - 1)
})

test('zero is separate; seven and higher share the last bucket', () => {
  const spell = starterCatalog['VB2-002']
  const catalog = { ...starterCatalog, free: { ...spell, id: 'free', cost: 0 }, high: { ...spell, id: 'high', cost: 10 } }
  const curve = manaCurve(catalog, Object.freeze(['free','VB2-087','VB2-015','high','high']))
  assert.deepEqual(curve.buckets[0], { label: '0', count: 1 })
  assert.deepEqual(curve.buckets[6], { label: '6', count: 1 })
  assert.deepEqual(curve.buckets.at(-1), { label: '7+', count: 3 })
  assert.equal(curve.total, 5)
})

test('unknown copies are separate from mana including inherited keys; known tokens retain their cost', () => {
  const cards = ['missing','VB2-002','constructor','missing','__proto__','VB2-TOKEN-HOUND-PIRATE']
  const curve = manaCurve({ ...starterCatalog }, cards)
  assert.equal(curve.unknown, 4)
  assert.equal(curve.buckets[0].count, 0)
  assert.equal(curve.buckets[1].count, 2)
  assert.equal(curve.total, cards.length)
  assert.equal(curve.buckets.reduce((sum, b) => sum + b.count, curve.unknown), curve.total)
})
