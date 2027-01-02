import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,decks,fullMatch,legal,apply} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/modules/opponent/index.ts'
import {evaluate} from '../src/modules/opponent/evaluate.ts'

test('Wave 01 candidate scores current PvE cards without changing the active bot',()=>{
 for(const [i,deck] of decks.entries()){
  const state=fullMatch(i,53,i%8===0?1:0,1)
  const s=apply(state,legal(state).find(a=>a.kind==='end'))
  const view=project(s,0),actions=legal(s)
  assert.ok(actions.includes(chooseOpponent(view,actions,catalog)))
  const ai=evaluate(view,catalog)
  for(const id of new Set([...deck,...view.hand.map(h=>h.cardId)])){
   const a={kind:'play',side:0,revision:view.revision,handUid:0}
   assert.ok(Number.isFinite(ai.play(a,catalog[id]).score),id)
  }
 }
})
