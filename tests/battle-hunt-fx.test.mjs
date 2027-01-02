import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,huntPosition,run} from './fixtures/base01/scene.mjs'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {startBattle,dispatch,getLegalActions,project} from '../src/modules/battle/index.ts'
import {planFeedback,HUNT_LOCK,HUNT_TRAVEL,HUNT_GAP,DEATH_DELAY} from '../src/modules/battle-view/fx/plan.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'

function timeline(a,b,C=catalog,variant='hunt',reduced=false){
 const before=project(a,0),after=project(b,0)
 const plan=planFeedback(after.events,undefined,{variant,catalog:C,before})
 let frame
 const clock=presentImpact(before,after,plan,reduced,f=>frame=f)
 return {before,after,plan,clock,frame:()=>frame,unit:(side=1)=>frame.fighters[side].board[0]}
}
test('Seed 46: real mark lock, then sequential 6 → 4 → 2 → 0; legacy full remains simultaneous',()=>{
 const a=huntPosition(),b=run(a,'189::e0'),c=run(b,'220::e0')
 const m=timeline(a,b)
 assert.equal(m.unit().health,6);assert.equal(m.unit().marked,false)
 assert.deepEqual(m.plan.cues.map(c=>c.kind),['markLock'])
 m.clock.tick(HUNT_LOCK-1);assert.equal(m.unit().marked,false)
 m.clock.tick(HUNT_LOCK);assert.equal(m.unit().marked,true);assert.equal(m.frame().pending,false)
 const t=timeline(b,c)
 const times=[0,1,2].map(i=>HUNT_TRAVEL+i*HUNT_GAP)
 assert.deepEqual(t.plan.hunt.contacts.map(x=>x.at),times)
 assert.equal(t.plan.cues.filter(x=>x.kind==='huntShot').length,3)
 assert.equal(t.plan.cues.filter(x=>x.kind==='bolt').length,0)
 const uid=t.unit().uid
 for(const [i,at] of times.entries()){
  t.clock.tick(at-1);assert.equal(t.unit().health,6-i*2)
  t.clock.tick(at);assert.equal(t.unit().health,4-i*2)
  assert.equal(t.unit().uid,uid)
  assert.equal(t.frame().contactId,t.plan.hunt.contacts[i].event.id)
 }
 t.clock.tick(times[2]+DEATH_DELAY-1);assert.equal(t.unit().health,0)
 t.clock.tick(times[2]+DEATH_DELAY);assert.equal(t.unit(),null);assert.equal(t.frame().pending,false)
 assert.equal(t.plan.cues.filter(x=>x.kind==='huntDeath').length,1)
 const old=timeline(b,c,catalog,'classic')
 assert.equal(old.plan.hunt,undefined);assert.equal(old.plan.cues.filter(x=>x.kind==='bolt').length,1)
 old.clock.tick(219);assert.equal(old.unit().health,6)
 old.clock.tick(220);assert.equal(old.unit().health,0)
 old.clock.tick(285);assert.equal(old.unit(),null)
 const reduced=timeline(b,c,catalog,'hunt',true);assert.equal(reduced.unit(),null);assert.equal(reduced.frame().pending,false)
})
const unit=(id,health,extra={})=>({id,kind:'unit',name:id,artId:id,faction:'test',rarity:'common',cost:0,text:'',attack:1,health,abilities:[],...extra})
const C=createCatalog([...Object.values(catalog),unit('fx-filler',1),unit('fx-small',2),unit('fx-shield',12,{keywords:['ward']}),unit('fx-armor',12,{abilities:[{on:'deploy',effect:{kind:'armor',scope:'source',amount:2}}]})])
function legal(s){return getLegalActions(C,s,s.active)}
function go(s,a){assert.ok(a);const r=dispatch(C,s,a);assert.ok(r.ok,r.reason);return r.state}
const end=s=>go(s,legal(s).find(a=>a.kind==='end'))
function play(s,id,slot,target){
 const h=s.sides[s.active].hand.find(h=>h.cardId===id);assert.ok(h,id)
 return go(s,legal(s).find(a=>a.kind==='play'&&a.handUid===h.uid&&a.slot===slot&&(target===undefined?!a.target:a.target?.slot===target)))
}
function trial(victim,actor=0,marked=true){
 const decks=[['VB2-189','VB2-220'],[victim,'fx-filler']].map(d=>d.concat(Array(20).fill('fx-filler')))
 if(actor===1)decks.reverse()
 let s=startBattle(C,{matchId:'fx',catalogVersion:'test',seed:15,shuffle:false,decks})
 for(let i=0;i<4;i++)s=end(end(s))
 if(actor===0)s=end(s)
 s=play(s,victim,0);s=end(s)
 if(marked)s=play(s,'VB2-189',undefined,0)
 return [s,play(s,'VB2-220',undefined,0)]
}
test('Ward is a real contact and armor is read from public snapshots, on both sides',()=>{
 for(const actor of [0,1]){
  const side=1-actor,t=timeline(...trial('fx-shield',actor),C)
  assert.equal(t.plan.hunt.contacts.length,3)
  assert.equal(t.plan.hunt.contacts[0].event.kind,'wardBreak')
  assert.equal(t.plan.cues.filter(c=>c.kind==='huntWard').length,1)
  t.clock.tick(HUNT_TRAVEL);assert.equal(t.unit(side).ward,false);assert.equal(t.unit(side).health,12)
  t.clock.tick(HUNT_TRAVEL+HUNT_GAP);assert.equal(t.unit(side).health,10)
  t.clock.tick(HUNT_TRAVEL+2*HUNT_GAP);assert.equal(t.unit(side).health,8)
  const a=timeline(...trial('fx-armor',actor),C)
  a.clock.tick(HUNT_TRAVEL);assert.equal(a.unit(side).armor,0);assert.equal(a.unit(side).health,12)
  a.clock.tick(HUNT_TRAVEL+2*HUNT_GAP);assert.equal(a.unit(side).health,8)
 }
})
test('Early terminal hit, no phantom shots, cancel and slot reuse',()=>{
 const [b,c]=trial('fx-small'),t=timeline(b,c,C)
 assert.equal(t.plan.hunt.contacts.length,1);assert.equal(t.plan.cues.filter(c=>c.kind==='huntShot').length,1)
 t.clock.tick(HUNT_TRAVEL);assert.equal(t.unit().health,0)
 t.clock.tick(HUNT_TRAVEL+DEATH_DELAY);assert.equal(t.unit(),null)
 const cancelled=timeline(b,c,C);cancelled.clock.cancel();cancelled.clock.tick(Infinity);assert.equal(cancelled.unit().health,2)
 let next=end(c);next=play(next,'fx-filler',0)
 assert.notEqual(next.sides[1].board[0].uid,b.sides[1].board[0].uid)
 assert.equal(next.sides[1].board[0].marked,false)
 // Same-revision replacement projection is a renderer regression case; only
 // the real death/shot batch is retained, with a public summon event appended.
 const after={...t.after,fighters:project(next,0).fighters,events:[...t.after.events,...project(next,0).events.filter(e=>e.kind==='summon')]}
 const plan=planFeedback(after.events,undefined,{catalog:C,before:t.before})
 assert.equal(plan.cues.some(c=>c.kind==='huntDeath'),false)
 let frame;const clock=presentImpact(t.before,after,plan,false,f=>frame=f)
 clock.tick(HUNT_TRAVEL);assert.equal(frame.fighters[1].board[0].uid,t.before.fighters[1].board[0].uid)
 clock.tick(plan.hunt.settleAt);assert.equal(frame.fighters[1].board[0].uid,next.sides[1].board[0].uid)
})
test('Reverse sequence uses the three actual unmarked contacts and then marks survivor',()=>{
 const a=huntPosition(),b=run(a,'220::e0'),c=run(b,'189::e0')
 const t=timeline(a,b)
 for(const i of [0,1,2]){t.clock.tick(HUNT_TRAVEL+i*HUNT_GAP);assert.equal(t.unit().health,5-i)}
 assert.equal(t.unit().marked,false)
 const m=timeline(b,c);m.clock.tick(HUNT_LOCK);assert.equal(m.unit().health,3);assert.equal(m.unit().marked,true)
})
