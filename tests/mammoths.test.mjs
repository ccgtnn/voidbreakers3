import test from 'node:test'
import assert from 'node:assert/strict'
import {mammothPosition,mammothSteps,run,fullMatch,legal,apply,catalog,decks,mammothVariant} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'

const [smith,volley,rail]=mammothSteps.map(([c])=>c)
const bot=s=>chooseOpponent(project(s,s.active),legal(s),catalog)
test('Two upkeeps, field repair, one payment for three shells, last four plates to the rail',()=>{
 const s=mammothPosition()
 assert.equal(s.sides[0].armor,4)
 const ready=run(s,smith)
 assert.equal(ready.sides[0].armor,7)
 const fired=run(ready,volley)
 assert.deepEqual(fired.events.filter(e=>e.kind==='damage').map(e=>e.amount),[4,4,4])
 assert.deepEqual(fired.events.filter(e=>e.kind==='armorSpent').map(e=>e.amount),[3])
 assert.equal(fired.sides[0].armor,4)
 assert.equal(fired.sides[1].board[2].health,3)
 assert.deepEqual(fired.sides[1].board[4],s.sides[1].board[4])
 const end=run(fired,rail)
 assert.equal(end.sides[0].armor,0)
 assert.equal(end.sides[0].health,s.sides[0].health)
 assert.equal(end.sides[1].health,s.sides[1].health-6)
 for(const [prev,next,kind,count] of [[ready,fired,'shell',3],[fired,end,'rail',1]]){
  const before=project(prev,0),after=project(next,0)
  const plan=planFeedback(after.events,undefined,{before,after,catalog})
  assert.equal(plan.cues.filter(c=>c.kind===kind).length,count)
  let frame
  const impact=presentImpact(before,after,plan,false,v=>frame=v)
  impact.tick(plan.contact-1)
  assert.equal(frame.fighters[0].armor,before.fighters[0].armor)
  impact.tick(plan.contact)
  assert.equal(frame.fighters[0].armor,after.fighters[0].armor)
 }
})
test('A shield absorbs its own hit only. An empty row spends no plating',()=>{
 const s=mammothPosition()
 s.sides[1].board[0].ward=true
 const fired=run(s,volley)
 assert.equal(fired.sides[1].board[0].ward,false)
 assert.equal(fired.sides[1].board[0].health,s.sides[1].board[0].health)
 assert.equal(fired.sides[0].armor,1)
 s.sides[1].board[4]=null
 const empty=run(s,'VB3-MAM-03::er1')
 assert.equal(empty.sides[0].armor,4)
 assert.deepEqual(empty.events.map(e=>e.kind),['play'])
})
test('AI chooses a populated row, but takes guaranteed lethal first',()=>{
 const s=mammothPosition()
 assert.equal(bot(s).target.row,0)
 s.sides[1].health=6
 const aim=bot(s)
 assert.equal(aim.target.kind,'hero')
 assert.equal(apply(s,aim).winner,0)
})
test('Mammoths share the Legions faction. First eleven lists contain 62 cards',()=>{
 assert.equal(decks[mammothVariant].length,20)
 assert.equal(new Set(decks.slice(0,mammothVariant+1).flat()).size,62)
 assert.throws(()=>fullMatch(2,1,mammothVariant))
 assert.throws(()=>fullMatch(mammothVariant,1,2))
})
for(const i of [0,1,3,4,5,6,7,8,9])for(const [a,b] of [[i,mammothVariant],[mammothVariant,i]]){
 test('Mammoths PvE '+a+' vs '+b,()=>{
  let s=fullMatch(a,105,b)
  for(let n=0;s.winner===null&&n<500;n++)s=apply(s,bot(s))
  assert.notEqual(s.winner,null)
 })
}
