import test from 'node:test'
import assert from 'node:assert/strict'
import { starterCatalog as catalog } from '../src/modules/cards/index.ts'
import { factionName, filterCatalog, defaultFilters, receivedCopies } from '../src/modules/collection/album.ts'

const ids = (filters, owned) => filterCatalog(catalog, { ...defaultFilters, ...filters }, owned).map(c => c.id)
const token = 'VB2-TOKEN-HOUND-PIRATE'
test('search matches title, effect and ID, including Russian е/ё', () => {
  assert.deepEqual(ids({ query: '  На АБОРДАЖ ' }), ['VB2-006'])
  assert.deepEqual(ids({ query: 'трех пиратов' }), ['VB2-006'])
  assert.deepEqual(ids({ query: 'vb2-004' }), ['VB2-004'])
  assert.deepEqual(ids({ query: 'абвгд' }), [])
})

test('the college label uses the faction key without translating unknown factions', () => {
  assert.equal(factionName('college'), 'Коллегия стихий')
  assert.equal(factionName('future'), 'future')
})

test('faction, mana, type and rarity intersect; tokens have their own filter', () => {
  assert.deepEqual(ids({ faction: 'legions', cost: 2, kind: 'unit', rarity: 'rare' }), ['VB2-004'])
  assert.deepEqual(ids({ kind: 'spell', faction: 'neutral' }), [])
  assert.deepEqual(ids({ kind: 'token' }), [token])
  assert.ok(!ids({ kind: 'unit' }).includes(token))
  assert.deepEqual(ids({ cost: 0 }), [])
})

test('catalog browsing never creates ownership; received filter excludes tokens and invalid counts', () => {
  const owned = { 'VB2-002': 1, 'VB2-004': 0, 'VB2-006': 1.5, [token]: 3 }
  assert.equal(receivedCopies(undefined, 'VB2-002'), undefined)
  assert.equal(receivedCopies({}, 'VB2-002'), 0)
  assert.deepEqual(ids({ received: true }, owned), ['VB2-002'])
  assert.deepEqual(ids({ received: true }, {}), [])
  assert.deepEqual(ids({ received: true }), ids({}))
})
