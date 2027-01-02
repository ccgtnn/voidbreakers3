import test from 'node:test'
import { deployment, LANDING_MS } from '../src/modules/battle-view/fx/landing.ts'
import assert from 'node:assert/strict'
import { planFeedback,rasterSize,PIXEL_BUDGET } from '../src/modules/battle-view/fx/plan.ts'
import { startBattle,dispatch,project,getLegalActions } from '../src/modules/battle/index.ts'
import { starterCatalog as c,CARD_CATALOG_VERSION } from '../src/modules/cards/index.ts'
const make=(a,b)=>startBattle(c,{matchId:'fx',catalogVersion:CARD_CATALOG_VERSION,decks:[[...a,...Array(20).fill('VB2-067')],[...b,...Array(20).fill('VB2-067')]],seed:42,shuffle:false})
function step(s,predicate){const a=getLegalActions(c,s,s.active).find(predicate);assert.ok(a);const r=dispatch(c,s,a);assert.ok(r.ok);return r.state}
const end=s=>step(s,a=>a.kind==='end')
const plan=s=>planFeedback(project(s,0).events,undefined,{meleeVariant:'classic'})
test('attack follows public source and target; damage and death follow contact, even when unit removed',()=>{
 let s=make(['VB2-067'],['VB2-068'])
 s=step(s,a=>a.kind==='play'&&a.slot===0)
 s=end(s);s=step(s,a=>a.kind==='play'&&a.slot===0)
 s=end(s);s=step(s,a=>a.kind==='attack'&&a.target.kind==='unit')
 const first=plan(s),strike=first.cues.find(c=>c.kind==='strike')
 assert.equal(strike.from,'0:0');assert.equal(strike.at,'1:0');assert.equal(strike.uid,s.sides[0].board[0].uid)
 assert.ok(first.cues.filter(c=>c.kind==='impact').every(c=>c.start===175))
 s=end(s);s=step(s,a=>a.kind==='attack'&&a.target.kind==='unit')
 const p=plan(s),death=p.cues.find(c=>c.kind==='death'),events=project(s,0).events
 assert.ok(death);assert.equal(death.uid,events.find(e=>e.kind==='death').target.uid)
 assert.ok(death.start>p.cues.find(c=>c.kind==='impact').start)
 assert.equal(p.delays.get(events.find(e=>e.kind==='death').id),death.start)
})
test('spell travel to the real target; non-effective damage produces no false impact',()=>{
 const hero={kind:'hero',side:1},before={health:4,maxHealth:4,armor:2},after={...before,armor:0}
 const events=[{kind:'play',side:0,target:hero,cardId:'spell',handUid:4},{kind:'damage',side:0,target:hero,before,after,amount:2}].map((e,index)=>({...e,index,revision:1,id:'e'+index}))
 const p=planFeedback(events)
 assert.deepEqual(p.cues.map(c=>[c.kind,c.from,c.at,c.start]),[['bolt','hero:0','hero:1',0],['impact',undefined,'hero:1',220]])
 assert.equal(p.delays.get('e1'),220)
 assert.equal(planFeedback([{...events[1],after:before}]).cues.length,0)
})
test('summons are independent; idle and masked draw have no effects; maximum batch is bounded',()=>{
 let s=make(['VB2-006'],['VB2-067'])
 s=end(s);assert.equal(plan(s).cues.length,0)
 s=end(end(end(s)));s=step(s,a=>a.kind==='play'&&a.slot===undefined)
 const p=plan(s)
 assert.equal(p.cues.filter(c=>c.kind==='summon').length,3)
 assert.equal(new Set(p.cues.map(c=>c.at)).size,3)
 assert.deepEqual(p.cues.map(c=>c.start),[0,35,70])
 const many=planFeedback(Array.from({length:300},(_,i)=>({kind:'summon',revision:1,index:i,id:String(i),side:0,cardId:'unit',target:{kind:'unit',side:0,slot:i%8,uid:i}})))
 assert.equal(many.cues.length,24);assert.ok(many.duration<=720)
})
test('status effects stay on their destination and raster allocations stay bounded at any DPR',()=>{
 const target={kind:'unit',side:1,slot:7,uid:11}
 const effects=['ward','wardBreak','freeze','buff'].map((kind,index)=>({kind,id:'x'+index,side:0,index,revision:5,target,before:{attack:1,maxHealth:2},after:{attack:2,maxHealth:3}}))
 const p=planFeedback(effects)
 assert.deepEqual(p.cues.map(c=>[c.kind,c.at]),effects.map(e=>[e.kind,'1:7']))
 for(const [w,h,dpr] of [[320,740,3],[390,844,3],[420,800,2],[1024,2048,4]]){
  const r=rasterSize(w,h,dpr)
  assert.ok(r.width*r.height<=PIXEL_BUDGET);assert.ok(r.scale<=1.5)
 }
})


test('only the confirmed friendly deployment flies, and its payload waits for landing',()=>{
 const before={matchId:'flight',revision:6,hand:[{uid:7,cardId:'a'},{uid:8,cardId:'a'}]}
 const play={kind:'play',revision:7,index:0,id:'p',side:0,slot:1,handUid:8,cardId:'a',target:{kind:'hero',side:1}}
 const summon={kind:'summon',revision:7,index:1,id:'s',side:0,cardId:'a',target:{kind:'unit',side:0,slot:1,uid:15}}
 const extra={...summon,index:2,id:'e',target:{...summon.target,slot:0,uid:16}}
 const view={...before,revision:7,hand:[before.hand[0]],events:[play,summon,extra],
  fighters:[{board:[{uid:16,cardId:'a'},{uid:15,cardId:'a'}]}]}
 const transfer=deployment(before,view)
 assert.deepEqual(transfer,{handUid:8,slot:1,uid:15})
 const fx=planFeedback(view.events,transfer)
 assert.equal(fx.cues.find(c=>c.kind==='bolt').start,LANDING_MS)
 assert.equal(fx.delays.get('s'),LANDING_MS)
 assert.ok(fx.delays.get('e')>=LANDING_MS)
 for(const events of [[play,extra],[play,{...summon,revision:6}],[play,{...summon,side:1}],
  [play,{...summon,target:{...summon.target,uid:30}}],[{...play,side:1},summon]]){
  assert.equal(deployment(before,{...view,events}),undefined)
 }
 assert.equal(deployment(before,{...view,hand:before.hand}),undefined)
 assert.equal(deployment(before,{...view,matchId:'other'}),undefined)
 assert.equal(deployment(before,before),undefined)
})

test('a real summoning spell does not transfer a card to any slot',()=>{
 const start=end(end(end(end(make(['VB2-006'],['VB2-067'])))))
 const after=step(start,a=>a.kind==='play'&&a.slot===undefined)
 const view=project(after,0)
 assert.equal(view.events.filter(e=>e.kind==='summon').length,3)
 assert.equal(deployment(project(start,0),view),undefined)
})
