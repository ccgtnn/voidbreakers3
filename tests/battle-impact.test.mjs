import test from 'node:test'
import assert from 'node:assert/strict'
import { presentImpact } from '../src/modules/battle-view/fx/impact.ts'
import { planFeedback } from '../src/modules/battle-view/fx/plan.ts'
import { eventFeedback, visibleMarks } from '../src/modules/battle-view/eventFeedback.ts'

const unit = uid => ({uid, health:2, armor:1, cardId:'unit'})
const fighter = uid => ({health:20, armor:3, board:[unit(uid)]})
const before = {matchId:'A',revision:5,fighters:[fighter(8),fighter(15)]}
const [target,source] = [8,15].map((uid,side)=>({kind:'unit',uid,side,slot:0}))
const events = [
 {kind:'attack',side:1,source,target},
 ...[target,source].map(target=>({kind:'damage',target,before:unit(target.uid),after:{health:0,armor:0}})),
 ...[target,source].map(target=>({kind:'death',target,cardId:'unit'}))
].map((e,index)=>({...e,index,revision:6,id:'A:6:'+index}))
const after = {...before,revision:6,events,fighters:before.fighters.map(f=>({...f,board:[null]}))}
const plan = planFeedback(events,undefined,{meleeVariant:'classic'})

test('double KO: both portraits, simultaneous contact, canvas takeover, slot reuse',()=>{
 let frame
 const clock=presentImpact(before,after,plan,false,f=>frame=f)
 const stats=()=>frame.fighters.map(f=>[f.board[0]?.uid,f.board[0]?.health,f.board[0]?.armor])
 clock.tick(174)
 assert.deepEqual(stats(),[[8,2,1],[15,2,1]])
 assert.equal(frame.landed,false)
 clock.tick(175)
 assert.deepEqual(stats(),[[8,0,0],[15,0,0]])
 assert.ok(frame.landed && frame.pending)
 clock.tick(239)
 assert.equal(frame.fighters[0].board[0].uid,8)
 clock.tick(240)
 assert.equal(frame.pending,false)
 assert.deepEqual(frame.fighters.map(f=>f.board[0]),[null,null])
 const marks=eventFeedback(events,{}).marks.get('0:0')
 assert.deepEqual(visibleMarks(marks,8).map(m=>m.kind),['damage','death'])
 assert.deepEqual(visibleMarks(marks,22),[])
 const next={...after,revision:7,events:[],fighters:[fighter(22),after.fighters[1]]}
 presentImpact(after,next,planFeedback([]),false,f=>frame=f)
 clock.tick(500)
 assert.equal(frame.fighters[0].board[0].uid,22)
})

test('exit during flight invalidates queued frames; fast, skipped and foreign views settle immediately',()=>{
 const frames=[]
 const clock=presentImpact(before,after,plan,false,f=>frames.push(f))
 clock.tick(100)
 clock.cancel()
 clock.tick(175)
 clock.tick(Infinity)
 assert.equal(frames.length,1)
 for(const [prev,fast] of [[before,true],[{...before,matchId:'B'},false],[{...before,revision:2},false]]){
  presentImpact(prev,after,plan,fast,f=>assert.equal(f.fighters,after.fighters))
 }
})

test('spell holds hero armor and HP until bolt contact even if a frame is skipped',()=>{
 const bolt=planFeedback([{kind:'play',target:{kind:'hero',side:0}}])
 const hit={...after,fighters:[{...fighter(8),health:19,armor:0},fighter(15)]}
 let frame
 const clock=presentImpact(before,hit,bolt,false,f=>frame=f)
 clock.tick(219)
 assert.deepEqual(frame.fighters,before.fighters)
 clock.tick(260)
 assert.deepEqual(frame.fighters,hit.fighters)
})
