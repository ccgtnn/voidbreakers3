import test from 'node:test'
import assert from 'node:assert/strict'
import {fullMatch,run,apply,botCommand,facing} from './fixtures/base01/scene.mjs'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {BOUNCE,CREDIT,COIN_END,toss} from '../src/modules/battle-view/fx/coinFlight.ts'
import {opponentDelay} from '../src/modules/battle-view/opponentTurn.ts'

for(const side of [0,1])test('Coin handoff to mana, side '+side,()=>{
 let s=side?run(fullMatch(0,3,5,0),'end'):fullMatch(5,4,0,1)
 if(!side)while(s.active===1)s=apply(s,botCommand(s))
 const before=facing(s).view,view=facing(run(s,'VB3-COIN')).view
 const plan=planFeedback(view.events)
 assert.equal(plan.cues[0].kind,'coin')
 assert.equal(plan.cues[0].side,side)
 assert.equal(opponentDelay(view.events,false),COIN_END)
 const frames=[]
 const impact=presentImpact(before,view,plan,false,f=>frames.push(f))
 assert.equal(view.fighters[side].mana,2)
 impact.tick(CREDIT-1)
 assert.equal(frames.at(-1).fighters[side].mana,1)
 assert.equal(frames.at(-1).pending,true)
 impact.tick(CREDIT)
 impact.tick(Infinity)
 assert.equal(frames.length,2)
 assert.equal(frames.at(-1).fighters[side].mana,2)
 assert.equal(frames.at(-1).pending,false)
 const cancelled=presentImpact(before,view,plan,false,f=>frames.push(f))
 cancelled.cancel()
 cancelled.tick(Infinity)
 assert.equal(frames.length,3)
 presentImpact(before,view,plan,true,f=>frames.push(f))
 assert.equal(frames.at(-1).fighters,view.fighters)
 assert.equal(frames.at(-1).pending,false)
})
test('Coin takes off at the source, bounces on its rim and vanishes at the counter',()=>{
 const flight={start:{x:290,y:780,r:23},floor:{x:150,y:465,r:32},mana:{x:34,y:584,r:10}}
 for(const [ms,key] of [[0,'start'],[BOUNCE,'floor'],[CREDIT,'mana']]){
  const p=toss(flight,ms)
  assert.equal(p.x,flight[key].x)
  assert.equal(p.y,flight[key].y)
 }
 assert.ok(Math.abs(Math.cos(toss(flight,BOUNCE).pitch))<1e-6)
 assert.ok(toss(flight,BOUNCE-12).y<flight.floor.y)
 assert.ok(toss(flight,BOUNCE+12).y<flight.floor.y)
 assert.equal(toss(flight,CREDIT).r,0)
})
