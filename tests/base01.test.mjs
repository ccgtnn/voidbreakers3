import {isDeepStrictEqual} from 'node:util'
import test from 'node:test'
import assert from 'node:assert/strict'
import {positions} from './fixtures/base01/scene.mjs'

test('Base 01: Sun vs College plays six lines across three positions',async()=>{
 assert.equal(positions.length,3)
 for(const {lines} of positions)assert.equal(lines.length,2)
 await import('./fixtures/base01/check.mjs')
})

import {starterCatalog,cardArtUrl} from '../src/modules/cards/index.ts'
import {project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'
import data from './fixtures/base01/data.json' with {type:'json'}
import {apply,botCommand,botTurn,catalog,facing,fullMatch,legal,newSeed,run} from './fixtures/base01/scene.mjs'

test('Base 01: boarding deck and summoned pirate use starter definitions and art',()=>{
 const cards=['002','004','006','013','015','067','069','071','075','085'].map(n=>'VB2-'+n)
 assert.deepEqual(data.decks[2],cards.flatMap(id=>[id,id]))
 for(const id of [...cards,'VB2-TOKEN-HOUND-PIRATE']){
  assert.deepEqual(catalog[id],starterCatalog[id])
  assert.ok(cardArtUrl(catalog[id].artId).endsWith('/'+catalog[id].artId+'.webp'))
 }
 const s=run(fullMatch(2,0),'end end 4:0')
 const pirate=s.sides[0].board.find(u=>u?.cardId==='VB2-TOKEN-HOUND-PIRATE')
 assert.ok(pirate)
 assert.equal(catalog[pirate.cardId].artId,'06')
})

test('Base 01: defaults, different opponents and fresh seeds',()=>{
 assert.deepEqual(fullMatch(undefined,15),fullMatch(0,15,1))
 assert.deepEqual(fullMatch(1,15),fullMatch(1,15,0))
 assert.throws(()=>fullMatch(2,15,2))
 assert.notEqual(newSeed(15),15)
})

for(const player of [0,1,2,3,4,5,6,7])for(const enemy of [0,1,2,3,4,5,6,7]){
 if(player===enemy)continue
 test('Base 01: full PvE '+player+' vs '+enemy,()=>{
  let state=fullMatch(player,15,enemy)
  assert.deepEqual(state,fullMatch(player,15,enemy))
  for(const [side,id] of [player,enemy].entries()){
   const {deck,hand}=state.sides[side]
   assert.deepEqual([...deck,...hand.map(c=>c.cardId)].sort(),data.decks[id].toSorted())
  }
  let replies=0
  for(let step=0;step<300&&state.winner===null;step++){
   const ui=facing(state)
   assert.equal(ui.view.viewer,0)
   assert.deepEqual(ui.view.hand.map(c=>c.cardId),state.sides[0].hand.map(c=>c.cardId))
   assert.equal(botTurn(state),state.active===1)
   if(botTurn(state)){
    const command=botCommand(state)
    assert.deepEqual(ui.legal,[])
    assert.equal(ui.original(command),undefined)
    assert.ok(legal(state).some(a=>isDeepStrictEqual(a,command)))
    state=apply(state,command)
    replies++
   }else{
    assert.throws(()=>botCommand(state))
    const command=chooseOpponent(project(state,0),ui.legal,catalog)
    state=apply(state,ui.original(command))
   }
  }
  assert.ok(replies>0)
  assert.ok([0,1,'draw'].includes(state.winner),'match did not finish')
 })
}
