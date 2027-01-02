import test from 'node:test'
import assert from 'node:assert/strict'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {pveCatalog,pveDecks,collectibles} from '../src/modules/cards/pve.ts'
import {flurryTrialCatalog as c,flurryTrialDecks as decks,FLURRY_DUELIST as duel,FLURRY_GRANT as grant,FLURRY_TRIAL_VERSION} from '../src/modules/cards/flurryTrial.ts'
import {startBattle,dispatch,project,getLegalActions} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'

function reorder(deck,first){
 const rest=[...deck]
 for(const id of first){const i=rest.indexOf(id);assert.ok(i>=0,id);rest.splice(i,1)}
 return [...first,...rest]
}
function battle(player=7,foe=0,opening=[],enemyOpening=[],seed=1,shuffle=false){
 return startBattle(c,{matchId:'trial',catalogVersion:FLURRY_TRIAL_VERSION,seed,coinOpeningFirst:0,shuffle,
  decks:[reorder(decks[player].cards,opening),reorder(decks[foe].cards,enemyOpening)]})
}
const legal=s=>getLegalActions(c,s,s.active)
function go(s,a){
 assert.ok(a,'expected legal action');const r=dispatch(c,s,a);assert.ok(r.ok,r.reason);return r.state
}
const end=s=>go(s,legal(s).find(a=>a.kind==='end'))
const play=(s,id,slot=undefined,targetSlot=undefined)=>go(s,legal(s).find(a=>a.kind==='play'&&
 s.sides[s.active].hand.find(h=>h.uid===a.handUid)?.cardId===id&&a.slot===slot&&(targetSlot===undefined||a.target?.slot===targetSlot)))
const attack=(s,slot=0,targetKind='hero',targetSlot=undefined)=>go(s,legal(s).find(a=>a.kind==='attack'&&a.source.slot===slot&&a.target.kind===targetKind&&(targetSlot===undefined||a.target.slot===targetSlot)))
const strikes=(s,slot)=>legal(s).filter(a=>a.kind==='attack'&&a.source.slot===slot)
function bot(s){
 for(let i=0;i<40&&s.active===1&&s.winner===null;i++)s=go(s,chooseOpponent(project(s,1),legal(s),c))
 assert.ok(s.active===0||s.winner!==null,'bot completed turn');return s
}

test('Trial uses real 20-card decks; base collection, copies and costs are untouched',()=>{
 assert.equal(Object.keys(collectibles).length,82)
 assert.equal(Object.keys(c).length,Object.keys(pveCatalog).length+2)
 assert.equal(decks.length,16)
 for(let i=0;i<16;i++){
  const d=decks[i];assert.equal(d.cards.length,20)
  for(const id of new Set(d.cards)){
   assert.ok(c[id].faction==='neutral'||c[id].faction===d.faction)
   assert.ok(d.cards.filter(x=>x===id).length<=(c[id].rarity==='legendary'?1:2))
  }
  assert.equal(d.cards.reduce((n,id)=>n+c[id].cost,0),pveDecks[i].cards.reduce((n,id)=>n+pveCatalog[id].cost,0))
  if(i===7||i===11){assert.equal(d.cards.filter(id=>id===duel).length,2);assert.equal(d.cards.filter(id=>id===grant).length,2)}
  else assert.equal(d,pveDecks[i])
 }
 assert.equal(collectibles[duel],undefined);assert.equal(pveCatalog[grant],undefined)
 assert.doesNotThrow(()=>createCatalog(Object.values(c)))
})

test('Seed 1: real hunter deck against real Sun PvE bot; ready, first and second strikes',()=>{
 let s=battle(7,0,[],[],1,true)
 s=bot(end(s));s=bot(end(s))
 s=play(s,duel,4);assert.equal(strikes(s,4).length,0)
 s=bot(end(s))
 assert.equal(s.sides[0].board[4].health,1)
 const hp=s.sides[1].health
 s=attack(s,4);assert.equal(s.sides[1].health,hp-2);assert.ok(strikes(s,4).length)
 s=attack(s,4);assert.equal(s.sides[1].health,hp-4);assert.equal(strikes(s,4).length,0)
})

test('Hunter: marked guard receives +1, retaliates, then the second attack can reach hero',()=>{
 let s=battle(7,2,[duel,'VB2-189'],['VB2-069'])
 s=end(end(s));s=end(s);s=play(s,'VB2-069',0);s=end(s)
 s=play(s,duel,0);s=end(end(s))
 s=play(s,'VB2-189',undefined,0)
 assert.ok(strikes(s,0).every(a=>a.target.kind==='unit'&&a.target.slot===0))
 s=attack(s,0,'unit',0)
 assert.equal(s.sides[1].board[0],null)
 assert.equal(s.sides[0].board[0].health,1)
 s=attack(s,0);assert.equal(s.sides[1].health,22)
 assert.equal(strikes(s,0).length,0)
})

test('Symbiosis: an uncontested Sprout can deal 10 damage on turn four with two cards',()=>{
 let s=battle(11,0,['VB3-SYM-01','VB3-SYM-03',grant])
 s=end(end(s));s=play(s,'VB3-SYM-01',0)
 s=end(end(s));s=end(end(s))
 s=play(s,'VB3-SYM-03',undefined,0)
 assert.equal(s.sides[0].board[0].attack,5)
 s=attack(s);assert.equal(s.sides[1].health,19)
 s=play(s,grant,undefined,0)
 assert.equal(s.sides[0].board[0].flurry,true)
 assert.equal(project(s,0).fighters[0].board[0].attacksUsed,1)
 s=attack(s);assert.equal(s.sides[1].health,14);assert.equal(strikes(s,0).length,0)
})

test('Real PvE AI uses the grant on a strong unit, not on a unit already with Flurry',()=>{
 let s=battle(11,0,['VB3-SYM-01',grant,grant,duel])
 s=end(end(s));s=play(s,'VB3-SYM-01',0)
 s=end(end(s));s=play(s,duel,1)
 s=end(end(s))
 const a=chooseOpponent(project(s,0),legal(s),c)
 assert.equal(a.kind,'play');assert.equal(s.sides[0].hand.find(h=>h.uid===a.handUid)?.cardId,grant)
 assert.equal(a.target.slot,0)
 s=go(s,a)
 const b=chooseOpponent(project(s,0),legal(s),c)
 assert.equal(b.kind,'attack')
 s=go(s,b)
 assert.equal(chooseOpponent(project(s,0),legal(s),c).kind,'attack')
})
