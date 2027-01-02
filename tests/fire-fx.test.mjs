import test from 'node:test'
import assert from 'node:assert/strict'
import {firePosition,fireSteps,run} from './fixtures/base01/scene.mjs'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {project} from '../src/modules/battle/index.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'

test('Fireball, protected row, exposed row: one cast per command, timings track real hits',()=>{
 let state=firePosition()
 const stages=[]
 for(const [command] of fireSteps){
  const before=project(state,0)
  state=run(state,command)
  const after=project(state,0),plan=planFeedback(after.events)
  const fx=plan.cues.filter(c=>c.kind==='fireball'||c.kind==='vortex')
  if(!fx.length)continue
  assert.equal(fx.length,1)
  assert.ok(!plan.cues.some(c=>c.kind==='bolt'||c.kind==='impact'))
  const effect=fx[0]
  assert.equal(effect.from,'hero:1')
  const hits=after.events.filter(e=>e.kind==='wardBreak'||e.kind==='damage')
  assert.ok(hits.every(h=>plan.delays.get(h.id)===plan.contact))
  let board
  const clock=presentImpact(before,after,plan,false,f=>board=f.fighters[0].board)
  clock.tick(plan.contact-1)
  const slot=hits[0].target.slot
  assert.equal(board[slot].health,before.fighters[0].board[slot].health)
  assert.equal(board[slot].ward,before.fighters[0].board[slot].ward)
  clock.tick(Infinity)
  assert.deepEqual(board,after.fighters[0].board)
  stages.push([effect.kind,effect.at,hits[0].kind,hits.length,after.events.filter(e=>e.kind==='death').length])
 }
 assert.deepEqual(stages,[['fireball','0:4','damage',1,1],['vortex','0:row:0','wardBreak',3,0],['vortex','0:row:0','damage',3,3]])
})
