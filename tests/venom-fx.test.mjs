import test from 'node:test'
import assert from 'node:assert/strict'
import {venomPosition,venomSteps,run,catalog} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'
import {BLADE_CONTACT,VENOM_CONTACT} from '../src/modules/battle-view/fx/venom.ts'
const [dart,bite,cobra]=venomSteps.map(([cmd])=>cmd)
function feedback(s,cmd){
 const before=project(s,0),after=project(run(s,cmd),0)
 const plan=planFeedback(after.events,undefined,{before,after,catalog})
 let frame
 const impact=presentImpact(before,after,plan,false,v=>frame=v)
 return {plan,at(ms){impact.tick(ms);return frame.fighters[1]}}
}
test('Mirage dart lands on lock and two sabres land on their own damage frames',()=>{
 const s=venomPosition(),cast=feedback(s,dart).plan
 assert.equal(cast.cues.find(c=>c.kind==='dart').duration,cast.contact)
 const {plan,at}=feedback(run(s,dart),bite)
 const shots=plan.cues.filter(c=>c.kind==='huntShot')
 assert.deepEqual(shots.map(c=>c.blade),[1,-1])
 const [a,b]=shots.map(c=>c.start+BLADE_CONTACT)
 assert.equal(at(a-1).board[1].health,6)
 assert.equal(at(a).board[1].health,4)
 assert.equal(at(b-1).board[1].health,4)
 assert.equal(at(b).board[1].health,2)
})
test('Ward absorbs the first edge, and a single lethal hit has no phantom second swing',()=>{
 const s=venomPosition()
 s.sides[1].board[1].ward=true
 const {plan,at}=feedback(s,bite)
 assert.equal(at(plan.contact).board[1].ward,false)
 assert.equal(at(plan.contact).board[1].health,6)
 s.sides[1].board[1].ward=false
 s.sides[1].board[1].health=1
 assert.equal(feedback(s,bite).plan.cues.filter(c=>c.blade).length,1)
})
test('Mist and cobra use their actual sources and land together. Ordinary attacks stay melee',()=>{
 const s=run(venomPosition(),[dart,bite,cobra].join(' '))
 const {plan,at}=feedback(s,'end')
 assert.equal(plan.cues.filter(c=>c.kind==='acid'&&c.from==='0:4').length,3)
 assert.equal(plan.cues.filter(c=>c.kind==='cobra'&&c.from==='0:5').length,1)
 assert.equal(at(VENOM_CONTACT-1).health,24)
 assert.equal(at(VENOM_CONTACT).health,22)
 const attack=feedback(s,'hit:4:e2').plan
 assert.ok(!attack.cues.some(c=>c.kind==='acid'))
})
