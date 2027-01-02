import test from 'node:test'
import assert from 'node:assert/strict'
import {ashPosition,ashSteps,run,catalog} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'
import {ECLIPSE_CONTACT,AFTERGLOW} from '../src/modules/battle-view/fx/eclipse.ts'

const [imp,gate,wave]=ashSteps.map(([c])=>c)
test('The eclipse opens once and only departed imps send souls to the enemy',()=>{
 const s=run(ashPosition(),imp+' '+gate)
 s.sides[0].board[1].ward=true
 const before=project(s,0),after=project(run(s,wave),0)
 const plan=planFeedback(after.events,undefined,{before,after,catalog})
 const souls=plan.cues.filter(c=>c.kind==='soul')
 assert.deepEqual(souls.map(c=>c.from),['0:0','0:2'])
 assert.ok(souls.every(c=>c.at==='hero:1'))
 assert.equal(plan.cues.filter(c=>c.kind==='eclipse').length,1)
 assert.equal(plan.cues.find(c=>c.kind==='eclipse').duration,ECLIPSE_CONTACT+AFTERGLOW)
 for(const event of after.events.filter(e=>e.kind==='damage'))assert.equal(plan.delays.get(event.id),ECLIPSE_CONTACT)
})
test('Reduced motion immediately shows the outcome without waiting for the eye',()=>{
 const s=run(ashPosition(),imp+' '+gate)
 const before=project(s,0),after=project(run(s,wave),0)
 const plan=planFeedback(after.events,undefined,{before,after,catalog})
 let frame
 presentImpact(before,after,plan,true,v=>frame=v)
 assert.equal(frame.pending,false)
 assert.deepEqual(frame.fighters,after.fighters)
})
