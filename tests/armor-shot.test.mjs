import test from 'node:test'
import assert from 'node:assert/strict'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {startBattle,dispatch,getLegalActions,project} from '../src/modules/battle/index.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {eventFeedback} from '../src/modules/battle-view/eventFeedback.ts'
const shot={id:'shot',kind:'spell',faction:'fixture',cost:0,rarity:'rare',name:'shot',artId:'shot',text:'',
 aim:'enemyCharacter',effect:{kind:'armorShot',scope:'chosen',amount:2,cap:4}}
const catalog=createCatalog([shot])
test('Only enemy character or enemy row shots with a valid cap',()=>{
 for(const change of [{aim:'allyUnit'},{aim:'enemyRow'},{aim:undefined},{effect:{...shot.effect,cap:0}},{effect:{...shot.effect,amount:1.5}}])
  assert.throws(()=>createCatalog([{...shot,...change}]))
})
test('Armor is paid once, never from HP. No cost event at zero. Damage respects opposing armor',()=>{
 for(const armor of [0,2,4,7]){
  const deck=Array(8).fill('shot')
  const s=startBattle(catalog,{decks:[deck,deck],shuffle:false,seed:1,matchId:'a',catalogVersion:'1'})
  s.sides[0].armor=armor
  s.sides[1].armor=1
  const cmd=getLegalActions(catalog,s,0).find(c=>c.kind==='play')
  const result=dispatch(catalog,s,cmd)
  assert.ok(result.ok)
  const next=result.state,paid=Math.min(armor,4)
  assert.equal(s.sides[0].armor,armor)
  assert.equal(next.sides[0].armor,armor-paid)
  assert.equal(next.sides[0].health,s.sides[0].health)
  assert.equal(next.sides[1].health,s.sides[1].health-1-paid)
  for(const side of [0,1]){
   const events=project(next,side).events
   assert.deepEqual(events.filter(e=>e.kind==='armorSpent').map(e=>e.amount),paid?[paid]:[])
   assert.equal(events.filter(e=>e.kind==='damage').length,1)
   if(paid){
    const plan=planFeedback(events)
    assert.ok(plan.cues.some(c=>c.at==='hero:0'&&c.armorBroken===(armor<=4)&&c.start===plan.contact))
    assert.match(eventFeedback(events,catalog).log.join(' '),/потрачено брони/)
   }
  }
 }
})
