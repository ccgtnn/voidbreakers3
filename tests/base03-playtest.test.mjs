import test from 'node:test'
import assert from 'node:assert/strict'
import {trialCatalog as c,trialDecks,trialVersion,prism,helios} from '../src/modules/cards/formationTrial.ts'
import {FLURRY_DUELIST as duel} from '../src/modules/cards/flurryTrial.ts'
import {pveCatalog,collectibles} from '../src/modules/cards/pve.ts'
import {startBattle,getLegalActions,dispatch} from '../src/modules/battle/index.ts'

test('Preview opening 14 offers the advertised card without changing the collection',()=>{
 assert.equal(Object.keys(collectibles).length,82)
 for(const [index,id] of [[8,helios.id],[9,prism.id],[7,duel],[11,duel]]){
  const deck=trialDecks[index]
  assert.equal(deck.cards.length,20)
  assert.equal(deck.cards.filter(x=>x===id).length,id===duel?2:1)
  assert.equal(pveCatalog[id],undefined)
  const s=startBattle(c,{matchId:'opening',catalogVersion:trialVersion,seed:14,coinOpeningFirst:0,
   rules:{cover:true},decks:[deck.cards,trialDecks[index===8?1:0].cards]})
  assert.ok(s.sides[0].hand.some(h=>h.cardId===id))
 }
})
for(const guard of ['VB3-MAM-01','VB2-101'])test('Flurry checks cover after death and possible resummon '+guard,()=>{
 const deck=(...ids)=>ids.concat(Array(18).fill('VB2-067'))
 let s=startBattle(c,{matchId:'breach',catalogVersion:trialVersion,seed:14,shuffle:false,
  rules:{cover:true},decks:[deck(duel),deck(guard,'VB2-067')]})
 const actions=()=>getLegalActions(c,s,s.active)
 function go(a){assert.ok(a);const r=dispatch(c,s,a);assert.ok(r.ok);s=r.state}
 function end(){go(actions().find(a=>a.kind==='end'))}
 function play(id,slot){go(actions().find(a=>a.kind==='play'&&a.slot===slot&&a.handUid===s.sides[s.active].hand.find(h=>h.cardId===id)?.uid))}
 const hit=slot=>actions().find(a=>a.kind==='attack'&&a.target.slot===slot)
 end();end();end();play(guard,4);end()
 play(duel,0);end();play('VB2-067',0);end()
 assert.equal(hit(0),undefined)
 go(hit(4))
 if(guard==='VB2-101'){
  assert.equal(s.sides[1].board[4].cardId,'VB2-TOKEN-IMPERIAL-SOLDIER')
  assert.equal(hit(0),undefined)
  go(hit(4))
  assert.equal(s.sides[1].board[0].health,3)
 }else{
  go(hit(0))
  assert.equal(s.sides[1].board[0].health,1)
 }
 assert.ok(!actions().some(a=>a.kind==='attack'))
})
