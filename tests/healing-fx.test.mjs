import test from 'node:test'
import assert from 'node:assert/strict'
import {healingPosition,healingSteps,run} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'
import {eventFeedback} from '../src/modules/battle-view/eventFeedback.ts'

test('Student, life pulse and surgeon only light real beneficiaries on contact',()=>{
 let s=healingPosition()
 const actual=[]
 for(const [command] of healingSteps){
  const before=project(s,0)
  s=run(s,command)
  const after=project(s,0),plan=planFeedback(after.events)
  const heals=plan.cues.filter(c=>c.kind==='heal')
  if(!heals.length)continue
  assert.equal(plan.cues.some(c=>c.kind==='bolt'),false)
  const streams=plan.cues.filter(c=>c.kind==='lifeStream')
  assert.deepEqual(streams.map(c=>c.at),heals.map(c=>c.at))
  assert.ok(streams.every(c=>c.start+c.duration===plan.contact))
  const targets=after.events.filter(e=>e.kind==='heal')
  assert.equal(targets.length,heals.length)
  let fighter
  const fx=presentImpact(before,after,plan,false,f=>fighter=f.fighters[0])
  for(const tick of [plan.contact-1,plan.contact]){
   fx.tick(tick)
   for(const e of targets){
    const health=e.target.kind==='hero'?fighter.health:fighter.board[e.target.slot].health
    assert.equal(health,tick<plan.contact?e.before.health:e.after.health)
   }
  }
  actual.push(streams.map(c=>[c.from,c.at]))
 }
 assert.deepEqual(actual,[[['0:5','0:1']],[['hero:0','0:0'],['hero:0','0:2']],[['0:6','hero:0']]])
})
test('No green flash at full health and only the restored amount is shown',()=>{
 const t={kind:'unit',uid:10,side:0,slot:1}
 const play={kind:'play',index:0,id:'a',revision:1,cardId:'VB2-062',slot:3,target:t,side:0}
 const heal={kind:'heal',index:1,id:'b',revision:1,before:{health:3},after:{health:3},target:t,side:0,amount:2}
 assert.equal(planFeedback([play,heal]).cues.length,0)
 const partial={...heal,before:{health:2}}
 assert.equal(eventFeedback([partial],{}).marks.get('0:1')[0].label,'+1')
 assert.equal(planFeedback([play,partial]).cues.filter(c=>c.kind==='heal').length,1)
})
