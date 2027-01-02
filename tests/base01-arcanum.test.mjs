import test from 'node:test'
import assert from 'node:assert/strict'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {project,startBattle} from '../src/modules/battle/index.ts'
import {eventFeedback} from '../src/modules/battle-view/eventFeedback.ts'
import {catalog,run} from './fixtures/base01/scene.mjs'
import data from './fixtures/base01/data.json' with {type:'json'}

const deck=data.decks[4]
const eliana=catalog['VB2-052']
test('Arcanum: Genesis deck and validated passive',()=>{
 assert.deepEqual(deck,['046','046','052','062','062','064','064','210','210','067',
  '067','069','069','076','076','077','077','087','087','085'].map(n=>'VB2-'+n))
 assert.equal(new Set(deck).size,11)
 for(const keywords of [['healGrowth','healGrowth'],['healGrow']]){
  assert.throws(()=>createCatalog([{...eliana,keywords}]),/keywords/)
 }
})

// Set up a wounded 2/5 queen and an opposing crab. Play through dispatch.
function position(hp=2){
 const cards=['VB2-062','VB2-077','VB2-046','VB2-064','VB2-210',...deck]
 const s=startBattle(catalog,{matchId:'growth-on-heal',catalogVersion:'base01-test',seed:15,
  shuffle:false,rules:{openingHand:5},decks:[cards,cards]})
 s.sides[0].mana=s.sides[0].maxMana=10
 function put(side,slot,card,health){
  s.sides[side].board[slot]={uid:s.nextUid++,cardId:card.id,attack:card.attack,health,
   maxHealth:card.health,armor:0,ward:false,canAttack:false,heroRestricted:false,frozenUntil:0}
 }
 put(0,0,catalog['VB2-134'],hp)
 put(0,4,eliana,10)
 put(1,0,catalog['VB2-076'],4)
 return s
}
const stats=u=>[u.health,u.maxHealth,u.attack]
const events=(s,kind)=>s.events.filter(e=>e.kind===kind)

test('Actual heal precedes growth, capped healing, self-heal, neutral surgeon and log',()=>{
 const s=position()
 const after=run(s,'62:1:a0')
 assert.deepEqual(after,run(s,'62:1:a0'))
 assert.deepEqual(stats(after.sides[0].board[0]),[6,7,2])
 const [heal,buff]=after.events.slice(2)
 assert.deepEqual([heal.kind,heal.amount,heal.after.health,heal.after.maxHealth],['heal',2,4,5])
 assert.deepEqual([buff.kind,buff.source.slot,buff.target.slot,buff.before.health],['buff',4,0,4])
 for(const side of [0,1]){
  const view=project(after,side)
  assert.deepEqual(view.events,after.events)
  const {log}=eventFeedback(view.events,catalog)
  assert.equal(log.filter(x=>x.includes('лечение 2')).length,1)
  assert.equal(log.filter(x=>x.includes('Усиление')).length,1)
 }
 const capped=run(position(4),'77:1:a0')
 assert.deepEqual(stats(capped.sides[0].board[0]),[6,6,2])
 assert.equal(events(capped,'heal')[0].amount,1)
 s.sides[0].board[4].health=6
 assert.deepEqual(stats(run(s,'77:1:a4').sides[0].board[4]),[12,13,4])
})

test('Only living sources on recipient side count, independently of healer',()=>{
 const s=position()
 s.sides[1].board[0].health=1
 const enemy=run(s,'62:1:e0')
 assert.deepEqual(stats(enemy.sides[1].board[0]),[3,4,3])
 assert.equal(events(enemy,'buff').length,0)
 s.sides[1].board[5]={...s.sides[0].board[4],uid:s.nextUid++}
 s.sides[0].board[4]=null
 assert.deepEqual(stats(run(s,'62:1:a0').sides[0].board[0]),[4,5,2])
 const foreign=run(s,'62:1:e0')
 assert.deepEqual(stats(foreign.sides[1].board[0]),[5,6,3])
 assert.equal(events(foreign,'buff')[0].source.side,1)
 s.sides[1].board[6]={...s.sides[1].board[5],uid:s.nextUid++}
 const twice=run(s,'62:1:e0')
 assert.deepEqual(stats(twice.sides[1].board[0]),[7,8,3])
 assert.deepEqual(events(twice,'buff').map(e=>e.source.slot),[5,6])
 assert.equal(events(twice,'heal').length,1)
})

test('Impulse draws once even at full health. No growth from heroes, armor or stimulant',()=>{
 for(const hp of [2,5]){
  const s=position(hp),after=run(s,'210')
  assert.equal(events(after,'draw').length,1)
  assert.equal(after.sides[0].deck.length,s.sides[0].deck.length-1)
  assert.equal(events(after,'heal').length,hp===5?0:1)
  assert.deepEqual(events(after,'buff').map(e=>e.target.slot),hp===5?[]:[0])
 }
 const s=position()
 s.sides[0].health-=3
 const hero=run(s,'77:1:ah')
 assert.equal(hero.sides[0].health,s.sides[0].maxHealth)
 assert.equal(events(hero,'buff').length,0)
 const boost=run(s,'46::a0')
 assert.deepEqual(stats(boost.sides[0].board[0]),[5,8,2])
 assert.deepEqual(boost.events.map(e=>e.kind),['play','buff'])
 const armored=position(5)
 armored.sides[0].board[0].armor=3
 const wave=run(armored,'64')
 assert.deepEqual(stats(wave.sides[0].board[0]),[5,5,2])
 assert.equal(wave.sides[0].board[0].armor,0)
 assert.deepEqual(events(wave,'buff').map(e=>e.target.slot),[4])
})

for(const hp of [3,4])test('Wave with Eliana at '+hp+' HP before damage',()=>{
 const s=position(5)
 s.sides[0].board[4].health=hp
 s.sides[0].board[1]={...s.sides[0].board[0],uid:s.nextUid++,health:3}
 const after=run(s,'64'),[own,foe]=after.sides
 assert.equal(foe.board[0].health,1)
 assert.equal(own.board[1],null)
 assert.deepEqual(events(after,'heal').map(e=>e.target.slot),hp===3?[0]:[0,4])
 assert.deepEqual(events(after,'buff').map(e=>e.target.slot),hp===3?[]:[0,4])
 assert.deepEqual(stats(own.board[0]),hp===3?[5,5,2]:[8,8,2])
 if(hp===3)assert.equal(own.board[4],null)
 else assert.deepEqual(stats(own.board[4]),[7,13,4])
})
