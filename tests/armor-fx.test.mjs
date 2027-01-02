import assert from 'node:assert/strict'
import test from 'node:test'
import {armorPosition,armorSteps,run,catalog} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'
import {eventFeedback} from '../src/modules/battle-view/eventFeedback.ts'

test('Legions plate absorbs, spills and breaks at contact. Death and end-turn grants are distinct',()=>{
 let s=armorPosition()
 const changes=[]
 for(const [cmd] of armorSteps){
  const before=project(s,0)
  s=run(s,cmd)
  const after=project(s,0),events=after.events
  const plan=planFeedback(events,undefined,{before,after,catalog})
  const armor=plan.cues.filter(c=>c.kind==='armor'||c.armorBroken!==undefined)
  const prev=before.fighters[0],next=after.fighters[0]
  if(prev.armor===next.armor){assert.equal(armor.length,0);continue}
  assert.equal(armor.length,1)
  const [cue]=armor
  assert.equal(cue.at,'hero:0')
  assert.equal(cue.start,plan.contact)
  const marks=eventFeedback(events,catalog).marks.get(cue.at)
  assert.equal(marks.length,1)
  const mark=marks[0]
  assert.equal(plan.delays.get(mark.id),cue.start)
  let f
  const fx=presentImpact(before,after,plan,false,frame=>f=frame.fighters[0])
  if(cue.start>0){
   fx.tick(cue.start-1)
   assert.deepEqual([f.armor,f.health],[prev.armor,prev.health])
  }
  fx.tick(cue.start)
  changes.push([mark.label,mark.healthLoss,f.armor,f.health,cue.armorBroken])
 }
 assert.deepEqual(changes,[['+3',undefined,3,24,undefined],['−2',0,1,24,false],['−1',1,0,23,true],['+3',undefined,3,23,undefined],['−3',0,0,23,true]])
})
test('Split loss on the opposing hero excludes armor from the health number',()=>{
 const hit={kind:'damage',index:0,id:'hit',revision:2,side:1,target:{kind:'hero',side:1},before:{armor:2,health:20},after:{armor:0,health:16},amount:6}
 const feedback=eventFeedback([hit],catalog)
 assert.deepEqual(feedback.marks.get('hero:1'),[{id:'hit',kind:'absorb',label:'−2',healthLoss:4}])
 assert.match(feedback.log[0],/броня −2, ОЗ −4/)
 const plan=planFeedback([hit])
 assert.equal(plan.cues[0].armorBroken,true)
 assert.equal(plan.cues[0].at,'hero:1')
})
