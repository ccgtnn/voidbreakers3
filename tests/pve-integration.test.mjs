import test from 'node:test'
import assert from 'node:assert/strict'
import { pveCatalog, collectibles, pveDecks, pveArtUrl } from '../src/modules/cards/index.ts'
import { catalog, decks } from './fixtures/base01/scene.mjs'
import { checkDeck } from '../src/modules/decks/composition.ts'

test('Base 02 in the application matches every tested engine recipe and ordered deck',()=>{
 assert.deepEqual(pveCatalog,catalog)
 assert.deepEqual(pveDecks.map(d=>d.cards),decks)
 assert.equal(Object.keys(collectibles).length,82)
 assert.equal(Object.values(collectibles).filter(c=>pveArtUrl(c.artId)).length,77)
 assert.equal(new Set(pveDecks.map(d=>d.faction)).size,8)
 assert.equal(pveDecks.length,16)
 for(const [i,d] of pveDecks.entries()){
  assert.equal(d.faction,pveDecks[i%8].faction)
  assert.ok(pveArtUrl(d.art))
  const allowed=Object.values(collectibles).filter(c=>[d.faction,'neutral'].includes(c.faction))
  const rules={catalog:Object.fromEntries(allowed.map(c=>[c.id,c])),format:{size:20,maxCopies:2},owned:Object.fromEntries(allowed.map(c=>[c.id,c.rarity==='legendary'?1:2]))}
  assert.ok(checkDeck(rules,d.cards).valid,d.name)
 }
})
