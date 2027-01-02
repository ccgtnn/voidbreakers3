import test from 'node:test'
import assert from 'node:assert/strict'
import {trialCatalog as c,trialDecks,trialIndices,trialVersion,heart,debt,keel,memory,mirror,fang} from '../src/modules/cards/formationTrial.ts'
import {pveCatalog,collectibles} from '../src/modules/cards/pve.ts'
import {startBattle,getLegalActions,dispatch,project} from '../src/modules/battle/index.ts'
import {summon} from '../src/modules/battle/mutations.ts'

const spore='VB2-TOKEN-SPORE',small='VB2-067',slash='VB2-146'
function fresh(...cards){
 const deck=cards.concat(Array(20).fill(small))
 const b=startBattle(c,{matchId:'eight',catalogVersion:trialVersion,decks:[deck,deck],seed:14,shuffle:false})
 b.sides[0].mana=10
 return b
}
function put(b,id,slot,side=0,fields={}){
 summon(c,b,side,id,slot)
 return Object.assign(b.sides[side].board[slot],fields)
}
function go(b,filter){
 const cmd=getLegalActions(c,b,b.active).find(filter)
 assert.ok(cmd,'expected legal command')
 const r=dispatch(c,b,cmd)
 assert.ok(r.ok,r.reason)
 return r.state
}
const end=b=>go(b,a=>a.kind==='end')
const hit=(b,slot=4)=>go(b,a=>a.kind==='attack'&&a.target.slot===slot)
const play=(b,id,target)=>go(b,a=>a.kind==='play'&&a.handUid===b.sides[b.active].hand.find(h=>h.cardId===id)?.uid&&(!target||target(a.target)))
test('Eight factions, legal copies, no changes to collectible pool or normal decks',()=>{
 assert.equal(Object.keys(collectibles).length,82)
 const seen=new Set()
 for(const i of trialIndices){
  const d=trialDecks[i]
  assert.equal(d.cards.length,20)
  for(const id of d.cards){
   assert.ok(['neutral',d.faction].includes(c[id].faction))
   assert.ok(d.cards.filter(x=>x===id).length<=(c[id].rarity==='legendary'?1:2))
  }
  const id=d.cards[18]
  assert.equal(pveCatalog[id],undefined)
  seen.add(id)
 }
 assert.equal(seen.size,8)
})
for(const n of [5,6])test('Heart counts consumed spores and fires only at six: '+n,()=>{
 let b=fresh('VB2-228')
 put(b,heart.id,0)
 for(let i=1;i<=n;i++)put(b,spore,i)
 b.sides[1].armor=10
 b=play(b,'VB2-228')
 assert.equal(project(b,0).fighters[0].board[0].charges,n)
 const next=end(end(b))
 assert.equal(next.events.filter(e=>e.kind==='damage').length,n===6?30:0)
 assert.equal(next.sides[0].board[0].charges,n%6)
 assert.equal(next.sides[1].health,n===6?4:24)
})
test('Heart rerolls after ward and marked kill, deterministic, stops at lethal',()=>{
 const b=fresh()
 put(b,heart.id,0,0,{charges:7})
 put(b,small,4,1,{health:2,ward:true,marked:true})
 b.sides[1].health=8
 const n=end(end(b))
 assert.deepEqual(n,end(end(b)))
 assert.equal(n.winner,0)
 assert.equal(n.events.at(-1).kind,'finish')
 assert.equal(n.events.filter(e=>e.kind==='wardBreak').length,1)
 assert.equal(n.events.filter(e=>e.kind==='damage').length,9)
 assert.equal(n.sides[0].board[0].charges,1)
})
test('Var Kel caps simultaneous losses and expires temporary mana',()=>{
 const b=fresh('VB2-228')
 put(b,debt.id,0)
 for(let i=1;i<=4;i++)put(b,spore,i)
 const n=play(b,'VB2-228')
 assert.equal(n.sides[0].mana,9)
 assert.equal(n.sides[0].health,21)
 assert.equal(n.sides[0].temporaryMana,3)
 assert.equal(end(n).sides[0].mana,6)
})
test('No debt after simultaneous death or on opponent turn',()=>{
 const b=fresh('VB2-228')
 put(b,debt.id,0,0,{health:0});put(b,spore,1)
 put(b,debt.id,0,1);put(b,spore,1,1,{health:0})
 const n=play(b,'VB2-228')
 assert.deepEqual(n.sides.map(f=>f.health),[24,24])
})
test('Debt can kill the hero, no mana from lethal',()=>{
 const b=fresh('VB2-228')
 put(b,debt.id,0);put(b,spore,1)
 b.sides[0].health=1
 const n=play(b,'VB2-228')
 assert.equal(n.winner,1)
 assert.equal(n.sides[0].mana,6)
})
for(const ward of [true,false])test('Keel redirects retaliation after ward, before unit armor '+ward,()=>{
 const b=fresh()
 put(b,keel.id,1);put(b,small,0,0,{canAttack:true,ward,armor:1})
 put(b,small,4,1,{attack:4})
 b.sides[0].armor=2
 const n=hit(b).sides[0]
 assert.equal(n.armor,ward?2:0)
 assert.equal(n.health,24)
 assert.equal(n.board[0].health,ward?3:2)
 assert.equal(n.board[0].armor,ward?1:0)
})
test('Memory restores first cheap non-token at one without deploy',()=>{
 const b=fresh()
 put(b,memory.id,4)
 for(const [slot,id] of [spore,heart.id,'VB3-MAM-01',small].entries())put(b,id,slot,0,{health:0})
 const n=end(play(b,small)).sides[0]
 assert.equal(n.board[0].cardId,'VB3-MAM-01')
 assert.equal(n.board[0].health,1)
 assert.equal(n.armor,0)
})
test('Mirror repeats only first active combo spell',()=>{
 let b=fresh(slash,slash,slash)
 put(b,mirror.id,0)
 for(const hp of [22,14,10]){
  b=play(b,slash,t=>t.kind==='hero'&&t.side===1)
  assert.equal(b.sides[1].health,hp)
 }
})
test('Mirror never hits a newly summoned replacement',()=>{
 const b=fresh(slash);b.playedThisTurn=true
 put(b,mirror.id,0);put(b,'VB2-101',4,1)
 const n=play(b,slash,t=>t.slot===4)
 assert.equal(n.sides[1].board[4].cardId,'VB2-TOKEN-IMPERIAL-SOLDIER')
})
test('Fang grants second attack, preserves rush, marks opposite row',()=>{
 const b=fresh()
 put(b,fang.id,1);put(b,'VB3-PACK-01',0)
 put(b,small,4,1,{marked:true,health:2})
 put(b,small,0,1)
 const n=hit(b)
 assert.ok(n.sides[1].board[0].marked)
 assert.ok(n.sides[0].board[0].flurry)
 assert.ok(!getLegalActions(c,n,0).some(a=>a.kind==='attack'&&a.target.kind==='hero'))
 assert.ok(!getLegalActions(c,hit(n,0),0).some(a=>a.kind==='attack'))
})
