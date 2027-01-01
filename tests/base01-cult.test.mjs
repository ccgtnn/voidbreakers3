import test from 'node:test'
import assert from 'node:assert/strict'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {dispatch,project,startBattle} from '../src/modules/battle/index.ts'
import {apply,botCommand,botTurn,catalog,fullMatch,match,run} from './fixtures/base01/scene.mjs'
import data from './fixtures/base01/data.json' with {type:'json'}

const deck=data.decks[6]
const kinds=s=>s.events.map(e=>e.kind)
const health=s=>s.sides.map(f=>f.health)
const stats=u=>[u.attack,u.health,u.maxHealth]
function setup(mana=10){
 const cards=['171','176','169','169','175','172','171','077','146','145'].map(n=>'VB2-'+n).concat(deck)
 const s=startBattle(catalog,{matchId:'cult',catalogVersion:'base01-test',seed:4,
  decks:[cards,cards],rules:{openingHand:9},shuffle:false})
 s.sides[0].mana=s.sides[0].maxMana=mana
 s.sides[1].maxMana=9
 return s
}
test('Cult: ritual deck and reaction validation',()=>{
 assert.deepEqual(deck,'169 169 171 171 172 172 175 175 176 068 068 069 069 075 075 077 077 085 085 237'.split(' ').map(n=>'VB2-'+n))
 assert.throws(()=>createCatalog([{...catalog['VB2-171'],onOwnTurnHeroLoss:'invalid'}]),/hero loss/)
 assert.throws(()=>createCatalog([{...catalog['VB2-172'],onOwnTurnHeroLoss:'growSelf'}]),/hero loss/)
})
test('Seed 4 vs Sun: order matters at three mana',()=>{
 let s=fullMatch(6,4,0)
 for(let i=0;i<2;i++){
  s=run(s,'end')
  while(botTurn(s))s=apply(s,botCommand(s))
 }
 assert.equal(s.sides[0].mana,3)
 const first=run(s,'171:0 169:1'),last=run(s,'169:0 171:1')
 assert.deepEqual(stats(first.sides[0].board[0]),[3,4,4])
 assert.deepEqual(stats(last.sides[0].board[1]),[2,3,3])
 assert.equal(first.sides[0].health,s.sides[0].health-2)
 assert.deepEqual(health(first),health(last))
})
test('Deal requires a living ally and resolves damage, reaction, then targeted buff',()=>{
 const s=setup(4)
 assert.equal(match(s,'172'),undefined)
 const ready=run(s,'171:0')
 const play=match(ready,'172::a0')
 const original=structuredClone(ready)
 for(const target of [undefined,{kind:'hero',side:0},{...play.target,side:1},{...play.target,uid:999}]){
  const r=dispatch(catalog,ready,{...play,target})
  assert.equal(r.reason,'illegal_command')
  assert.deepEqual(r.state,original)
 }
 const after=apply(ready,play)
 assert.deepEqual(health(after),[21,24])
 assert.deepEqual(kinds(after),['play','damage','buff','buff'])
 assert.deepEqual(stats(after.events[2].after),[3,4,4])
 assert.deepEqual(stats(after.sides[0].board[0]),[6,7,7])
 ready.sides[0].board[0].health=0
 assert.equal(dispatch(catalog,ready,play).reason,'illegal_command')
})
test('Seven mana: reflection uses actual lost health and respects both armor pools',()=>{
 for(const [armor,enemyArmor,expected] of [[0,0,[22,22]],[1,0,[23,23]],[0,1,[22,23]],[2,0,[24,24]]]){
  const s=setup(7)
  s.sides[0].armor=armor
  s.sides[1].armor=enemyArmor
  const result=run(s,'176:4 169:0')
  assert.deepEqual(health(result),expected)
  const hits=result.events.filter(e=>e.kind==='damage')
  assert.deepEqual(hits.map(e=>e.amount),armor===2?[2]:[2,2-armor])
  if(armor<2)assert.deepEqual([hits[1].side,hits[1].source.side,hits[1].source.slot],[1,0,4])
 }
})
test('Multiple listeners in slot order, separate hits, both sides and no reflection loop',()=>{
 const s=run(setup(),'171:6 176:3 171:0 end 176:5 171:1 169:0')
 assert.deepEqual(health(s),[22,22])
 assert.deepEqual(kinds(s),['play','summon','damage','buff','damage'])
 assert.deepEqual(stats(s.sides[0].board[0]),[2,3,3])
 assert.deepEqual(stats(s.sides[1].board[1]),[3,4,4])
 const next=run(s,'end 169:1 169:2')
 assert.deepEqual(next,run(s,'end 169:1 169:2'))
 assert.deepEqual(health(next),[18,18])
 assert.deepEqual(next.events.slice(3).map(e=>e.source.slot),[0,3,6])
 for(const slot of [0,6])assert.deepEqual(stats(next.sides[0].board[slot]),[4,5,5])
 for(const state of [s,next])for(const side of [0,1])assert.deepEqual(project(state,side).events,state.events)
})
test('Fully absorbed hits, healing, unit damage and enemy attacks do not trigger',()=>{
 const s=run(setup(),'171:0 176:1')
 s.sides[0].armor=2
 const blocked=run(s,'169:2')
 assert.deepEqual(kinds(blocked),['play','summon','damage'])
 blocked.sides[0].health=21
 const healed=run(blocked,'end 169:0 end 77:3:ah')
 assert.deepEqual(kinds(healed),['play','summon','heal'])
 const hurt=run(healed,'146::a1')
 assert.deepEqual(kinds(hurt),['play','damage'])
 const enemy=run(hurt,'end hit:0:eh')
 assert.deepEqual(kinds(enemy),['attack','damage'])
 assert.deepEqual(stats(enemy.sides[0].board[0]),[2,3,3])
})
test('Fatigue at turn start triggers living sources before victory checks',()=>{
 const s=run(setup(),'171:2 176:5 end')
 s.sides[0].deck=[]
 const next=run(s,'end')
 assert.deepEqual(kinds(next),['turn','fatigue','damage','buff','damage'])
 assert.deepEqual(health(next),[23,23])
 assert.deepEqual(stats(next.sides[0].board[2]),[3,4,4])
})
test('Colossus overkill reflects only remaining HP, dead listeners skipped, simultaneous loss draws',()=>{
 const s=run(setup(),'171:0 176:1 171:2 end end')
 s.sides[0].board[2].health=0
 s.sides[0].health=2
 s.sides[1].health=3
 const loss=run(s,'175:3')
 assert.equal(loss.winner,1)
 assert.equal(loss.sides[1].health,1)
 assert.deepEqual(kinds(loss),['play','summon','damage','buff','damage','death','finish'])
 assert.deepEqual(loss.events.filter(e=>e.kind==='damage').map(e=>e.amount),[5,2])
 s.sides[1].health=2
 const draw=run(s,'175:3')
 assert.equal(draw.winner,'draw')
 assert.equal(draw.events.at(-1).winner,'draw')
})

test('Two fatigue hits in a single draw effect resolve independently',()=>{
 const s=run(setup(),'171:0 176:4 end end 169:1')
 s.sides[0].deck=[]
 const result=run(s,'145:2')
 assert.deepEqual(kinds(result),['play','summon','fatigue','damage','buff','damage','fatigue','damage','buff','damage'])
 assert.deepEqual(result.events.filter(e=>e.kind==='damage').map(e=>e.amount),[1,1,2,2])
 assert.deepEqual(stats(result.sides[0].board[0]),[5,6,6])
 assert.deepEqual(health(result),[19,19])
})
