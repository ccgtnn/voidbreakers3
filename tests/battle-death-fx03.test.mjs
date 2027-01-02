import test from 'node:test'
import assert from 'node:assert/strict'
import {deathPosition,deathLine,meleePosition,run,catalog} from './fixtures/base01/scene.mjs'
import {startBattle,dispatch,getLegalActions,project} from '../src/modules/battle/index.ts'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {planFeedback,MELEE_CONTACT,DEATH_DELAY,FRACTURE_MS,MELEE_DURATION} from '../src/modules/battle-view/fx/plan.ts'
import {impactAxis,fragmentPose,FRACTURE_PARTS,FRACTURE_SPARKS} from '../src/modules/battle-view/fx/fracture.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'
function timeline(a,b,deathVariant='fracture',reduced=false,C=catalog){
 const before=project(a,0),after=project(b,0),plan=planFeedback(after.events,undefined,{deathVariant,before,catalog:C})
 let frame
 const clock=presentImpact(before,after,plan,reduced,f=>frame=f)
 return {before,after,plan,clock,frame:()=>frame,u:(side,slot)=>frame.fighters[side].board[slot]}
}
test('Seed 46: reciprocal death, exact public HP and uid, simultaneous 368ms fracture; legacy comparison retains FX02',()=>{
 const a=deathPosition(),b=run(a,deathLine),t=timeline(a,b)
 const uid=[t.u(0,1).uid,t.u(1,1).uid]
 assert.deepEqual([t.u(0,1).health,t.u(1,1).health],[3,1])
 assert.equal(t.plan.contact,MELEE_CONTACT)
 assert.equal(t.plan.cues.find(c=>c.kind==='strike').maskHealth,true)
 const deaths=t.plan.cues.filter(c=>c.kind==='death')
 assert.equal(deaths.length,2)
 assert.deepEqual(new Set(deaths.map(c=>c.uid)),new Set(uid))
 assert.ok(deaths.every(c=>c.fracture&&c.duration===FRACTURE_MS&&c.start===MELEE_CONTACT+DEATH_DELAY))
 assert.deepEqual(new Set(deaths.map(c=>c.from)),new Set(['0:1','1:1']))
 t.clock.tick(MELEE_CONTACT);assert.deepEqual([t.u(0,1).uid,t.u(1,1).uid],uid)
 assert.ok(t.u(0,1).health<=0&&t.u(1,1).health<=0)
 t.clock.tick(MELEE_CONTACT+DEATH_DELAY)
 assert.equal(t.u(0,1),null);assert.equal(t.u(1,1),null);assert.equal(t.frame().pending,false)
 const old=timeline(a,b,'classic');assert.equal(old.plan.cues.find(c=>c.kind==='strike').maskHealth,false)
 assert.ok(old.plan.cues.filter(c=>c.kind==='death').every(c=>!c.fracture&&c.duration===440))
 const skip=timeline(a,b);skip.clock.tick(Infinity);assert.equal(skip.frame().fighters,skip.after.fighters)
 const reduced=timeline(a,b,'fracture',true);assert.equal(reduced.frame().fighters,reduced.after.fighters)
})
test('Separate lethal attacker or defender, survivor returns on existing melee clock',()=>{
 const a=meleePosition(),attacker=timeline(a,run(a,'hit:1:e1'))
 assert.equal(attacker.plan.melee.sourceDead,true);assert.equal(attacker.plan.melee.targetDead,false)
 const b=run(deathPosition(),'189::e0'),defender=timeline(b,run(b,'hit:1:e0'))
 assert.equal(defender.plan.melee.targetDead,true);assert.equal(defender.plan.melee.sourceDead,false)
 defender.clock.tick(defender.plan.melee.handoff)
 assert.equal(defender.u(1,0),null);assert.equal(defender.u(0,1).health,2);assert.equal(defender.frame().pending,true)
 defender.clock.tick(MELEE_DURATION);assert.equal(defender.frame().pending,false)
})
const unit=(id,extra={})=>({id,name:id,kind:'unit',artId:id,faction:'test',rarity:'common',cost:0,text:'',attack:1,health:2,abilities:[],...extra})
const spell=(id,target)=>({id,name:id,kind:'spell',artId:id,faction:'test',rarity:'common',cost:0,text:'',...(target==='chosen'?{aim:'enemyUnit'}:{}),effect:{kind:'damage',scope:target,amount:5}})
const C=createCatalog([unit('u'),unit('token',{token:true,health:1}),unit('ward',{keywords:['ward']}),unit('spawn',{abilities:[{on:'death',effect:{kind:'summon',cardId:'token',count:1}}]}),spell('kill','chosen'),spell('mass','enemyUnits')])
const go=(s,p)=>{const a=getLegalActions(C,s,s.active).find(p);assert.ok(a);const result=dispatch(C,s,a);assert.ok(result.ok,result.reason);return result.state}
function play(s,id,slot,target){
 const h=s.sides[s.active].hand.find(h=>h.cardId===id);assert.ok(h)
 return go(s,a=>a.kind==='play'&&a.handUid===h.uid&&a.slot===slot&&(!target||a.target?.kind==='unit'&&a.target.slot===target-1&&a.target.side===1))
}
function setup(right){
 let s=startBattle(C,{matchId:'death',catalogVersion:'test',decks:[['kill','mass',...Array(16).fill('u')],[...right,...Array(16).fill('u')]],seed:30,shuffle:false})
 s=go(s,a=>a.kind==='end')
 for(const [i,id] of right.entries())s=play(s,id,i+4)
 return go(s,a=>a.kind==='end')
}
test('Actual spell lethal, ward, same-slot replacement and mass death; no phantom uid',()=>{
 for(const id of ['u','ward','spawn']){
  const a=setup([id]),b=play(a,'kill',undefined,5),t=timeline(a,b,'fracture',false,C)
  const old=t.u(1,4).uid
  const death=t.plan.cues.find(c=>c.kind==='death')
  assert.equal(!!death,id==='u')
  if(id==='ward'){assert.equal(t.after.fighters[1].board[4].health,2);assert.equal(t.after.fighters[1].board[4].ward,false);continue}
  t.clock.tick(t.plan.contact);assert.equal(t.u(1,4).uid,old);assert.ok(t.u(1,4).health<=0)
  t.clock.tick(t.plan.deathHandoff)
  if(id==='spawn'){assert.notEqual(t.u(1,4).uid,old);assert.equal(t.plan.cues.find(c=>c.kind==='summon').start,t.plan.deathHandoff)}
  else assert.equal(t.u(1,4),null)
 }
 const a=setup(['u','u','u']),b=play(a,'mass'),t=timeline(a,b,'fracture',false,C)
 const deaths=t.plan.cues.filter(c=>c.fracture)
 assert.equal(deaths.length,3);assert.equal(new Set(deaths.map(c=>c.start)).size,1)
 assert.equal(FRACTURE_PARTS,4);assert.equal(FRACTURE_SPARKS,4)
 t.clock.tick(Infinity);assert.equal(t.frame().fighters,t.after.fighters)
})
test('Heavy fracture parts follow opposite impulses and deterministic dropped-frame poses',()=>{
 const a={x:0,y:20,r:30},b={x:0,y:0,r:30}
 const up=impactAxis(a,b),down=impactAxis(b,a)
 assert.equal(up.y,-1);assert.equal(down.y,1)
 const start=fragmentPose(0,0,up,17,30);assert.ok(start.x===0);assert.equal(start.y,0)
 const f=fragmentPose(.5,0,up,17,30),g=fragmentPose(.5,0,down,17,30)
 assert.ok(f.y<g.y);assert.deepEqual(f,fragmentPose(.5,0,up,17,30))
 assert.equal(fragmentPose(1,0,up,17,30).opacity,0)
})
