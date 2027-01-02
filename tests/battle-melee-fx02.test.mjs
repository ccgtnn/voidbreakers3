import test from 'node:test'
import assert from 'node:assert/strict'
import {meleePosition,meleeLine,run,catalog} from './fixtures/base01/scene.mjs'
import {startBattle,dispatch,getLegalActions,project} from '../src/modules/battle/index.ts'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {planFeedback,MELEE_CONTACT,MELEE_DURATION,MELEE_HOLD,DEATH_DELAY} from '../src/modules/battle-view/fx/plan.ts'
import {kineticPose} from '../src/modules/battle-view/fx/melee.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'

const unit=(id,attack,health,extra={})=>({id,kind:'unit',name:id,artId:id,faction:'test',rarity:'common',cost:0,text:'',attack,health,abilities:[],...extra})
const C=createCatalog([...Object.values(catalog),unit('fx-filler',1,1),unit('fx-strong',3,5),unit('fx-weak',2,2),unit('fx-double',3,3),unit('fx-ward',2,5,{keywords:['ward']}),unit('fx-spawn',2,2,{abilities:[{on:'death',effect:{kind:'summon',cardId:'fx-filler',count:1}}]})])
function legal(s){return getLegalActions(C,s,s.active)}
function go(s,predicate){const a=legal(s).find(predicate);assert.ok(a);const r=dispatch(C,s,a);assert.ok(r.ok,r.reason);return r.state}
const end=s=>go(s,a=>a.kind==='end')
function play(s,id,front=false){const h=s.sides[s.active].hand.find(h=>h.cardId===id);assert.ok(h);return go(s,a=>a.kind==='play'&&a.handUid===h.uid&&a.slot===(front&&s.active===1?4:0))}
function duel(left,right,actor=0,front=false){
 const decks=[[left],[right??'fx-filler']].map(d=>d.concat(Array(16).fill('fx-filler')))
 if(actor===1)decks.reverse()
 let s=startBattle(C,{matchId:'melee',catalogVersion:'test',decks,seed:30,shuffle:false})
 if(actor===0){s=play(s,left,front);s=end(s);s=right?play(s,right,front):s;s=end(s)}
 else{s=right?play(s,right,front):s;s=end(s);s=play(s,left,front);s=end(end(s))}
 const next=go(s,a=>a.kind==='attack'&&a.target.kind===(right?'unit':'hero'))
 return [s,next]
}
function timeline(a,b,variant='melee',reduced=false){
 const before=project(a,0),after=project(b,0),plan=planFeedback(after.events,undefined,{meleeVariant:variant,before})
 let frame
 const clock=presentImpact(before,after,plan,reduced,f=>frame=f)
 return {before,after,plan,clock,frame:()=>frame,u:(side,slot=0)=>frame.fighters[side].board[slot]}
}
test('Real Base 01 line: both survivors change HP on one contact, settle after the return; old timing preserved',()=>{
 const a=meleePosition(),b=run(a,meleeLine),t=timeline(a,b)
 assert.deepEqual(t.plan.cues.map(c=>c.kind),['strike'])
 assert.equal(t.plan.melee.contacts.length,2)
 assert.ok(t.plan.melee.contacts.every(id=>t.plan.delays.get(id)===MELEE_CONTACT))
 const hp=()=>[t.u(0,1).health,t.u(1,0).health]
 t.clock.tick(MELEE_CONTACT-1);assert.deepEqual(hp(),[3,3])
 t.clock.tick(MELEE_CONTACT);assert.deepEqual(hp(),[2,1]);assert.ok(t.frame().landed&&t.frame().pending)
 t.clock.tick(MELEE_DURATION-1);assert.ok(t.frame().pending)
 t.clock.tick(MELEE_DURATION);assert.equal(t.frame().pending,false)
 const old=timeline(a,b,'classic');assert.equal(old.plan.contact,175);assert.equal(old.plan.melee,undefined)
 assert.deepEqual(old.plan.cues.map(c=>c.kind),['strike','impact','impact'])
})
test('Wind-up, grounded edge contact and 42ms hold, soft return; lethal attacker never returns',()=>{
 const at=ms=>kineticPose(ms,190,62)
 assert.ok(at(0).advance===0);assert.ok(at(64).advance<0&&at(64).lift>=6&&at(64).scale>1)
 assert.ok(at(184).advance-at(144).advance>at(144).advance-at(104).advance)
 assert.equal(at(MELEE_CONTACT).advance,127);assert.equal(at(MELEE_CONTACT).lift,0)
 assert.equal(at(MELEE_CONTACT+MELEE_HOLD).advance,127)
 assert.ok(at(MELEE_CONTACT+24).recoil>0)
 assert.ok(Math.abs(at(MELEE_DURATION).advance)<1e-6&&Math.abs(at(MELEE_DURATION).lift)<1e-6&&at(MELEE_DURATION).recoil===0)
 assert.equal(kineticPose(Infinity,190,62,true,true).advance,127)
 assert.equal(kineticPose(Infinity,190,62,true,true).recoil,6)
})
test('Death of either participant or both: keep original uid with zero HP through handoff, then no rebound',()=>{
 for(const [left,right,dead] of [['fx-strong','fx-weak',[1]],['fx-weak','fx-strong',[0]],['fx-double','fx-double',[0,1]]]){
  const t=timeline(...duel(left,right))
  t.clock.tick(MELEE_CONTACT-1)
  const uids=[t.u(0).uid,t.u(1).uid]
  t.clock.tick(MELEE_CONTACT)
  for(const side of dead){assert.equal(t.u(side).uid,uids[side]);assert.ok(t.u(side).health<=0)}
  t.clock.tick(MELEE_CONTACT+DEATH_DELAY-1)
  for(const side of dead)assert.equal(t.u(side).uid,uids[side])
  t.clock.tick(MELEE_CONTACT+DEATH_DELAY)
  for(const side of dead)assert.equal(t.u(side),null)
  assert.equal(t.plan.cues.filter(c=>c.kind==='death').length,dead.length)
  if(dead.length===2)assert.equal(t.frame().pending,false)
  t.clock.tick(Infinity)
  for(const side of dead)assert.equal(t.u(side),null)
  assert.equal(t.frame().pending,false)
 }
})
test('Ward and hero: no invented damage, both attack directions, reduced motion immediate',()=>{
 for(const side of [0,1]){
  const t=timeline(...duel('fx-strong','fx-ward',side))
  assert.equal(t.plan.melee.source.side,side)
  assert.equal(t.plan.cues.filter(x=>x.kind==='meleeWard').length,1)
  t.clock.tick(MELEE_CONTACT-1);assert.equal(t.u(1-side).ward,true)
  t.clock.tick(MELEE_CONTACT);assert.equal(t.u(1-side).ward,false)
  assert.equal(t.u(1-side).health,5);assert.equal(t.u(side).health,3)
 }
 const [a,b]=duel('fx-strong',null),t=timeline(a,b)
 assert.equal(t.plan.melee.target.kind,'hero');assert.equal(t.plan.melee.contacts.length,1)
 t.clock.tick(MELEE_CONTACT-1);assert.equal(t.frame().fighters[1].health,t.before.fighters[1].health)
 t.clock.tick(MELEE_CONTACT);assert.equal(t.frame().fighters[1].health,t.before.fighters[1].health-3)
 const reduced=timeline(a,b,'melee',true);assert.equal(reduced.frame().fighters,reduced.after.fighters);assert.equal(reduced.frame().pending,false)
})
test('Actual death-triggered slot reuse: new uid only appears at handoff, no death portrait over its replacement',()=>{
 for(const actor of [0,1]){
  const t=timeline(...duel('fx-strong','fx-spawn',actor,true)),side=1-actor,slot=side===0?0:4
  const old=t.u(side,slot).uid,next=t.after.fighters[side].board[slot].uid
  assert.notEqual(old,next)
  assert.equal(t.plan.cues.filter(c=>c.kind==='death'&&c.uid===old).length,0)
  assert.equal(t.plan.cues.find(c=>c.kind==='summon'&&c.uid===next).start,t.plan.melee.handoff)
  t.clock.tick(MELEE_CONTACT);assert.equal(t.u(side,slot).uid,old);assert.ok(t.u(side,slot).health<=0)
  t.clock.tick(t.plan.melee.handoff);assert.equal(t.u(side,slot).uid,next);assert.equal(t.u(side,slot).health,1)
  t.clock.cancel();t.clock.tick(Infinity);assert.equal(t.u(side,slot).uid,next)
 }
 const departing=timeline(...duel('fx-spawn','fx-strong')),uid=departing.u(0).uid
 const fresh=departing.after.fighters[0].board[0].uid
 assert.notEqual(uid,fresh)
 assert.equal(departing.plan.cues.filter(c=>c.kind==='death'&&c.uid===uid).length,1)
 departing.clock.tick(MELEE_CONTACT);assert.equal(departing.u(0).uid,uid)
 departing.clock.tick(departing.plan.melee.handoff);assert.equal(departing.u(0).uid,fresh)
 const t=timeline(...duel('fx-weak','fx-strong'));t.clock.cancel();t.clock.tick(Infinity);assert.equal(t.u(0).health,2)
})
