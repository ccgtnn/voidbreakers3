import test from 'node:test'
import assert from 'node:assert/strict'
import { meleePose } from '../src/modules/battle-view/fx/melee.ts'
import { planFeedback } from '../src/modules/battle-view/fx/plan.ts'

const source={kind:'unit',side:0,slot:4,uid:3},target={kind:'unit',side:1,slot:0,uid:8}
const plan=planFeedback([{kind:'attack',source,target},{kind:'death',target:source}],undefined,{meleeVariant:'classic'})
const strike=plan.cues[0],death=plan.cues[1]
const pose=(ms,a=false,b=false)=>meleePose(ms,plan.contact,strike.duration,220,50,a,b)

test('wind-up, accelerating approach and recoil share the 175 ms contact',()=>{
 assert.equal(plan.contact,175)
 assert.ok(pose(55).advance<0)
 assert.ok(pose(175).advance-pose(135).advance>pose(135).advance-pose(95).advance)
 assert.equal(pose(175).recoil,0)
 assert.ok(pose(176).recoil>0)
 assert.deepEqual(pose(strike.duration),{advance:0,recoil:0})
})

test('only survivors return, even when skipping the handoff frame',()=>{
 const hit=pose(175),both=pose(death.start,true,true)
 assert.equal(both.advance,hit.advance)
 assert.equal(both.recoil,7)
 assert.deepEqual(pose(400,true,true),both)
 assert.deepEqual(pose(400,true,false),hit)
 assert.deepEqual(pose(400,false,true),{advance:0,recoil:7})
})
