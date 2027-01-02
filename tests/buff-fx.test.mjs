import test from 'node:test'
import assert from 'node:assert/strict'
import {buffPosition,buffSteps,run,fullMatch} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'

test('Pollinator then selection: exact recipients, one shared stat contact',()=>{
 let s=buffPosition()
 for(const [i,[command]] of buffSteps.slice(0,2).entries()){
  const before=project(s,0)
  s=run(s,command)
  const after=project(s,0),plan=planFeedback(after.events,undefined,{before,after})
  const gains=plan.cues.filter(c=>c.kind==='buff')
  assert.deepEqual(gains.map(c=>c.at),i?['0:1','0:2','0:4']:['0:1'])
  assert.ok(gains.every(c=>c.start===plan.contact&&c.gainAttack===i+1&&c.gainHealth===i+1))
  let shown
  const impact=presentImpact(before,after,plan,false,f=>shown=f.fighters[0].board[1])
  if(!i){
   assert.ok(plan.contact>0)
   impact.tick(plan.contact-1)
   assert.deepEqual(shown,before.fighters[0].board[1])
  }
  impact.tick(plan.contact)
  assert.deepEqual(shown,after.fighters[0].board[1])
 }
})

test('Only positive changes animate. Multiple health gains coalesce by uid',()=>{
 const s=run(buffPosition(),buffSteps[0][0])
 const e=s.events.find(e=>e.kind==='buff')
 const hp={...e,after:{...e.before,maxHealth:e.before.maxHealth+3,health:e.before.health+3}}
 const cues=planFeedback([hp,{...hp,id:'second'}]).cues
 assert.deepEqual(cues.map(c=>[c.gainAttack,c.gainHealth]),[[0,6]])
 assert.equal(planFeedback([{...e,after:e.before}]).cues.length,0)
 assert.equal(planFeedback([{...e,after:{...e.after,maxHealth:e.before.maxHealth}}]).cues[0].gainHealth,0)
})

test('Victory parade excludes the three later recruits',()=>{
 const s=run(fullMatch(0,15,1),'67:1 end end end end end end end end 106')
 const cues=planFeedback(s.events).cues
 assert.equal(cues.filter(c=>c.kind==='summon').length,3)
 assert.deepEqual(cues.filter(c=>c.kind==='buff').map(c=>c.targetUid),[s.sides[0].board[1].uid])
})

test('Power replay uses printed stats even when damaged above base',async()=>{
 const {statTone}=await import('../src/modules/battle-view/statTone.ts')
 const {catalog}=await import('./fixtures/base01/scene.mjs')
 let s=buffPosition()
 const trace=[]
 for(const [command] of buffSteps){
  s=run(s,command)
  const u=s.sides[0].board[1],card=catalog[u.cardId]
  assert.equal(statTone(u.attack,card.attack),'stat-up')
  trace.push([u.health,statTone(u.health,card.health)])
 }
 assert.deepEqual(trace,[[4,'stat-up'],[6,'stat-up'],[6,'stat-up'],[4,'stat-up'],[3,'stat-base'],[1,'stat-down']])
})
