import test from 'node:test'
import assert from 'node:assert/strict'
import {wardPosition,run} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'

test('Preacher shields a frozen row. A melee hit removes only the barrier at 192 ms',()=>{
 const s=wardPosition()
 const cast=run(s,'223:5:ar1')
 const grant=planFeedback(cast.events)
 assert.deepEqual(grant.cues.filter(c=>c.kind==='ward').map(c=>c.at),['0:4','0:5'])
 assert.ok(cast.sides[0].board[4].frozenUntil)
 const before=run(cast,'end 24::er1')
 const after=run(before,'hit:6:e4')
 const plan=planFeedback(after.events)
 const hit=plan.cues.find(c=>c.kind==='meleeWard')
 assert.deepEqual([hit.at,hit.from,hit.start],['0:4','1:6',192])
 let row
 const fx=presentImpact(project(before,0),project(after,0),plan,false,f=>row=f.fighters[0].board)
 fx.tick(191);assert.ok(row[4].ward)
 fx.tick(192);assert.equal(row[4].ward,false);assert.equal(row[4].health,3)
 assert.ok(row[4].frozenUntil && row[5].ward && row[5].frozenUntil)
})
