import test from 'node:test'
import assert from 'node:assert/strict'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {dispatch,project,startBattle} from '../src/modules/battle/index.ts'
import {apply,botCommand,botTurn,catalog,fullMatch,legal,match,run} from './fixtures/base01/scene.mjs'
import data from './fixtures/base01/data.json' with {type:'json'}

const deck=data.decks[5]
function opening(){
 let s=run(fullMatch(5,762,4),'end')
 while(botTurn(s))s=apply(s,botCommand(s))
 return s
}
function setup(ids,openingHand=5){
 const cards=[...ids.map(n=>'VB2-'+String(n).padStart(3,'0')),...deck]
 const s=startBattle(catalog,{matchId:'mirage',catalogVersion:'base01-test',seed:1,
  decks:[cards,cards],shuffle:false,rules:{openingHand}})
 s.sides[0].mana=s.sides[0].maxMana=10
 return s
}
const kinds=s=>s.events.map(e=>e.kind)
const stats=u=>[u.attack,u.health,u.maxHealth]

test('Mirage: exact deck, aim and combo validation',()=>{
 assert.deepEqual(deck,['142','143','145','146','158','067','068','071','076','237'].flatMap(n=>['VB2-'+n,'VB2-'+n]))
 const cut=catalog['VB2-146']
 for(const bad of [{bonus:null},{base:{kind:'damage',scope:'chosen',amount:0}},{activeText:''}]){
  assert.throws(()=>createCatalog([{...cut,effect:{...cut.effect,...bad}}]))
 }
 assert.throws(()=>createCatalog([{...cut,aim:'fullHero'}]),/aim/)
 assert.throws(()=>createCatalog([{...catalog['VB2-143'],abilities:[{on:'death',effect:cut.effect}]}]),/combo/)
})

test('Seed 762: zero cost opens the combo, reverse order removes the wounded target',()=>{
 const s=opening()
 assert.equal(s.sides[0].mana,2)
 assert.equal(s.playedThisTurn,false)
 const first=match(s,'142::e0')
 const wound=apply(s,first)
 assert.equal(wound.sides[0].mana,2)
 assert.equal(wound.sides[1].board[0].health,1)
 for(const viewer of [0,1])assert.equal(project(wound,viewer).playedThisTurn,true)
 const combo=run(wound,'146::eh')
 assert.deepEqual(kinds(combo),['play','damage'])
 assert.equal(combo.sides[1].health,20)
 assert.deepEqual(stats(run(wound,'143:0').sides[0].board[0]),[3,3,3])
 const reverse=run(s,'146::e0')
 assert.equal(reverse.events[1].amount,2)
 assert.equal(reverse.sides[1].board[0].health,1)
 assert.equal(match(reverse,'142::e0'),undefined)
 assert.equal(dispatch(catalog,reverse,{...first,revision:reverse.revision}).reason,'illegal_command')
 assert.deepEqual(opening(),s)
})

test('Full health excludes heroes, allies, dead and wounded units. Healing restores legality',()=>{
 const s=setup([67,142,146,77])
 const before=run(s,'67:0 end 67:0 end')
 const first=match(before,'142::e0')
 assert.deepEqual(legal(before).filter(a=>a.handUid===first.handUid),[first])
 for(const target of [{side:1,kind:'hero'},{side:0,kind:'hero'},{...first.target,side:0,uid:before.sides[0].board[0].uid}]){
  const rejected=dispatch(catalog,before,{...first,target})
  assert.equal(rejected.reason,'illegal_command')
  assert.equal(rejected.state,before)
  assert.equal(rejected.state.playedThisTurn,false)
 }
 const wounded=run(before,'146::e0')
 assert.equal(match(wounded,'142::e0'),undefined)
 const healed=run(wounded,'77:1:e0')
 assert.ok(match(healed,'142::e0'))
 const u=before.sides[1].board[0]
 u.armor=1
 assert.equal(run(before,'142::e0').sides[1].board[0].health,2)
 u.ward=true
 assert.deepEqual(kinds(run(before,'142::e0')),['play','wardBreak'])
 const shield=run(before,'143:1 146::e0')
 assert.deepEqual(kinds(shield),['play','wardBreak'])
 assert.equal(shield.sides[1].board[0].health,3)
 u.health=0
 assert.equal(match(before,'142::e0'),undefined)
})

test('First, second, third plays, attacks, draw and both players across turns',()=>{
 const s=setup([143,143,146,145,146])
 const first=run(s,'143:0')
 assert.deepEqual(stats(first.sides[0].board[0]),[2,2,2])
 const third=run(first,'143:1 146::eh')
 assert.deepEqual(stats(third.sides[0].board[1]),[3,3,3])
 assert.equal(third.sides[1].health,20)
 const next=run(third,'end')
 assert.equal(next.playedThisTurn,false)
 next.sides[1].mana=6
 assert.equal(run(next,'146::eh').sides[0].health,22)
 const back=run(next,'143:0 146::eh end hit:0:eh')
 assert.equal(back.sides[0].health,20)
 assert.equal(back.playedThisTurn,false)
 assert.deepEqual(kinds(run(back,'145:2')),['play','summon'])
 const during=run(back,'145:2 hit:1:eh')
 assert.equal(during.playedThisTurn,true)
 assert.equal(run(during,'146::eh').events[1].amount,4)
})

test('End-turn spores and automatic draws do not start a combo',()=>{
 const s=run(setup([134,143]),'134:4 end end')
 assert.equal(s.sides[0].board[0].cardId,'VB2-TOKEN-SPORE')
 assert.equal(s.playedThisTurn,false)
 assert.deepEqual(stats(run(s,'143:2').sides[0].board[2]),[2,2,2])
})

test('Storm resolves damage before draw. Merchant draws twice with normal overflow',()=>{
 const empty=setup([158,145])
 assert.deepEqual(kinds(run(empty,'158 145:0')),['play','summon','draw','draw'])
 const s=setup([158,145,67,68],9)
 const ready=run(s,'end 67:0 end')
 const storm=run(ready,'158')
 assert.deepEqual(kinds(storm),['play','damage','draw'])
 assert.equal(storm.sides[1].board[0].health,2)
 assert.equal(storm.sides[0].hand.length,10)
 const merchant=run(storm,'145:0')
 assert.deepEqual(kinds(merchant),['play','summon','draw','burn'])
 assert.equal(merchant.sides[0].hand.length,10)
 assert.equal(merchant.sides[0].deck.length,storm.sides[0].deck.length-2)
 assert.equal(project(merchant,1).events[2].cardId,undefined)
})

test('Opponent scores the active damage branch and cannot target a wounded unit with 142',()=>{
 const s=run(setup([67,142,146,142]),'67:0 end')
 s.matchId='base01-full'
 s.sides[1].mana=2
 s.sides[0].health=4
 const wound=run(s,'142::e0')
 assert.equal(match(wound,'142::e0'),undefined)
 const lethal=botCommand(wound)
 assert.deepEqual(lethal,match(wound,'146::eh'))
 assert.equal(apply(wound,lethal).winner,1)
})
