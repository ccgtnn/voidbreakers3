import test from 'node:test'
import assert from 'node:assert/strict'
import data from './fixtures/base01/data.json' with {type:'json'}
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {startBattle,dispatch,getLegalActions,project} from '../src/modules/battle/index.ts'
import {catalog as fixtureCatalog,fullMatch,apply,botCommand,botTurn,run} from './fixtures/base01/scene.mjs'

const id=n=>'VB2-'+n
const base=(id,kind)=>({id,kind,name:id,artId:id,faction:'test',rarity:'common',cost:0,text:''})
const unit=(id,attack,health,extra={})=>({...base(id,'unit'),attack,health,abilities:[],...extra})
const spell=(id,effect,aim)=>({...base(id,'spell'),effect,...(aim?{aim}:{})})
const damage=(amount,scope='chosen')=>({kind:'damage',scope,amount})
const testCards=[
 unit('victim',3,12),unit('small',1,2),unit('big',7,12),unit('zero',0,12),unit('shield',3,12,{keywords:['ward']}),
 unit('armor',2,12,{abilities:[{on:'deploy',effect:{kind:'armor',scope:'source',amount:2}}]}),
 unit('last',2,2,{abilities:[{on:'death',effect:damage(2,'enemyHero')}]}),
 spell('kill',damage(30),'enemyUnit'),spell('one',damage(1),'enemyUnit'),
 spell('mass',damage(30,'enemyUnits')),spell('row',damage(1,'chosenRow'),'enemyRow'),
 spell('grow',{kind:'buffStats',scope:'chosen',attack:5,health:1},'allyUnit'),
 spell('draw5',{kind:'draw',count:5}),unit('filler',1,1)
]
const C=createCatalog([...Object.values(fixtureCatalog),...testCards])
function legal(s){return getLegalActions(C,s,s.active)}
function go(s,a){assert.ok(a,'missing legal command');const r=dispatch(C,s,a);assert.ok(r.ok,r.reason);return r.state}
function play(s,n,slot,targetSlot,targetSide=1-s.active){
 const hand=s.sides[s.active].hand.find(h=>h.cardId===n)
 assert.ok(hand,'missing '+n)
 return go(s,legal(s).find(a=>a.kind==='play'&&a.handUid===hand.uid&&a.slot===slot&&
  (targetSlot===undefined?!a.target:a.target?.slot===targetSlot&&a.target?.side===targetSide)))
}
function end(s){return go(s,legal(s).find(a=>a.kind==='end'))}
function attack(s,source,target){return go(s,legal(s).find(a=>a.kind==='attack'&&a.source.slot===source&&a.target.kind==='unit'&&a.target.slot===target))}
function ready(left,right,{rounds=10,handLimit=10,tail=35,openingHand=9}={}){
 let s=startBattle(C,{matchId:'flawless',catalogVersion:'test',seed:15,shuffle:false,rules:{heroHealth:100,openingHand,handLimit},
  decks:[left.concat(Array(tail).fill('filler')),right.concat(Array(tail).fill('filler'))]})
 for(let n=1;n<rounds;n++){s=end(s);s=end(s)}
 return s
}
const events=(s,kind)=>s.events.filter(e=>e.kind===kind)
const hits=s=>events(s,'damage').map(e=>e.amount)
const u=(s,side,slot)=>s.sides[side].board[slot]
const plays=(s,n)=>legal(s).filter(a=>a.kind==='play'&&s.sides[s.active].hand.find(h=>h.uid===a.handUid)?.cardId===n)
const drawCount=(s,side)=>s.events.filter(e=>e.side===side&&['draw','burn','fatigue'].includes(e.kind)).length
function markAndHit(victim,marked=true){let s=ready([id(189),id(220)], [victim]);s=end(s);s=play(s,victim,0);s=end(s)
 if(marked)s=play(s,id(189),undefined,0)
 return play(s,id(220),undefined,0)
}

test('Flawless: exact eighth list, 8 x 20, exactly 50 unique non-token IDs',()=>{
 assert.deepEqual(data.decks[7],'189 189 190 190 193 193 196 220 220 067 067 071 071 075 075 085 085 237 237 076'.split(' ').map(id))
 assert.equal(data.decks.length,8);assert.ok(data.decks.every(d=>d.length===20))
 const ids=new Set(data.decks.flat());assert.equal(ids.size,50);for(const k of ids)assert.ok(!fixtureCatalog[k].token)
})
test('Validation: mark, marked-only destroy and observer are typed and constrained',()=>{
 const mark=fixtureCatalog[id(189)],hunter=fixtureCatalog[id(196)],collector=fixtureCatalog[id(193)]
 for(const aim of ['allyUnit','enemyCharacter',undefined])assert.throws(()=>createCatalog([{...mark,aim}]),/mark requires|chosen/)
 for(const aim of ['enemyUnit','allyUnit',undefined])assert.throws(()=>createCatalog([{...hunter,aim}]),/marked destruction|chosen/)
 assert.throws(()=>createCatalog([{...hunter,abilities:[{on:'deploy',effect:{kind:'destroyMarked',scope:'chosen',maxHeroDamage:0}}]}]),/marked destruction/)
 assert.throws(()=>createCatalog([{...collector,onMarkedEnemyDeath:'invalid'}]),/marked enemy death/)
 assert.throws(()=>createCatalog([{...mark,onMarkedEnemyDeath:'drawOncePerTurn'}]),/marked enemy death/)
})
test('No targets: 189 cannot play, 190 and 196 may deploy body without target',()=>{
 let s=ready([id(189),id(190),id(196)],[])
 assert.equal(plays(s,id(189)).length,0)
 s=play(s,id(190),0);assert.equal(u(s,0,0).marked,false)
 s=play(s,id(196),1);assert.deepEqual([u(s,0,1).attack,u(s,0,1).health],[5,5])
})
test('Mark is public, repeat refreshes draw but not damage, wrong targets reject atomically',()=>{
 let s=ready([id(190),id(189),id(189),'one'],['victim'])
 s=end(s);s=play(s,'victim',0);s=end(s);s=play(s,id(190),0,0)
 assert.equal(u(s,1,0).marked,true)
 for(const side of [0,1]){
  const v=project(s,side);assert.equal(v.fighters[1].board[0].marked,true)
  const mark=events(v,'mark')[0];assert.equal(mark.before.marked,false);assert.equal(mark.after.marked,true)
 }
 let charge=plays(s,id(189))[0]
 for(const target of [undefined,{kind:'hero',side:1},{kind:'unit',side:0,slot:0,uid:u(s,0,0).uid},{...charge.target,uid:999}]){
  const before=structuredClone(s),r=dispatch(C,s,{...charge,target})
  assert.equal(r.reason,'illegal_command');assert.strictEqual(r.state,s);assert.deepEqual(s,before)
 }
 s=play(s,id(189),undefined,0);assert.equal(drawCount(s,0),1);assert.equal(events(s,'mark').length,0)
 s=play(s,id(189),undefined,0);assert.equal(drawCount(s,0),1);assert.equal(events(s,'mark').length,0)
 s=play(s,'one',undefined,0);assert.deepEqual(hits(s),[2])
})
test('Triple shot: three hits, mark once per hit, ward absorbs, armor normal',()=>{
 let s=markAndHit('victim');assert.deepEqual(hits(s),[2,2,2]);assert.equal(u(s,1,0).health,6)
 s=markAndHit('shield');assert.deepEqual(hits(s),[2,2]);assert.equal(events(s,'wardBreak').length,1);assert.equal(u(s,1,0).health,8)
 s=markAndHit('victim',false);assert.deepEqual(hits(s),[1,1,1]);assert.equal(u(s,1,0).health,9)
 s=markAndHit('armor');assert.deepEqual(hits(s),[2,2,2]);assert.equal(u(s,1,0).health,8);assert.equal(u(s,1,0).armor,0)
 s=markAndHit('small');assert.deepEqual(hits(s),[2]);assert.equal(events(s,'death').length,1);assert.equal(u(s,1,0),null)
})
test('189 then 220 for four mana vs reversed order; new unit in same slot is unmarked',()=>{
 let s=ready([id(189),id(220),'kill'],['victim','small'],{rounds:3})
 s=end(s);s=play(s,'victim',0);s=end(s);assert.equal(s.sides[0].mana,4)
 const first=play(play(s,id(189),undefined,0),id(220),undefined,0)
 const reverse=play(play(s,id(220),undefined,0),id(189),undefined,0)
 assert.equal(first.sides[0].mana,0);assert.equal(reverse.sides[0].mana,0)
 assert.equal(u(first,1,0).health,6);assert.equal(u(reverse,1,0).health,9)
 let dead=play(first,'kill',undefined,0);const old=u(first,1,0).uid
 dead=end(dead);dead=play(dead,'small',0)
 assert.notEqual(u(dead,1,0).uid,old);assert.equal(u(dead,1,0).marked,false)
})
test('Damage bonus applies to combat, retaliation, row and mass; zero hit unchanged',()=>{
 let s=ready([id(190),id(189),'victim','row'],[id(190),'victim','zero'])
 s=play(s,'victim',0);s=end(s);s=play(s,'victim',0);s=play(s,'zero',1)
 s=play(s,id(190),2,0);s=end(s);s=play(s,id(189),undefined,0);s=play(s,id(190),1,1)
 const combat=attack(s,0,0);assert.deepEqual(hits(combat),[4,4])
 const rowPlay=legal(s).find(a=>a.kind==='play'&&a.target?.kind==='row'&&a.target.row===0)
 const row=go(s,rowPlay);assert.deepEqual(hits(row),[2,2,1])
 const z=attack(s,0,1);assert.deepEqual(hits(z),[4]);assert.equal(u(z,0,0).health,12)
})
test('Two collectors each draw once for simultaneous deaths, new turn including enemy turn resets',()=>{
 let s=ready([id(193),id(193),id(189),id(189),id(190),id(190),'mass','kill'],['small','small','small','small'])
 s=play(s,id(193),0);s=play(s,id(193),1);s=end(s)
 s=play(s,'small',0);s=play(s,'small',1);s=play(s,'small',2);s=play(s,'small',3);s=end(s)
 s=play(s,id(189),undefined,0);s=play(s,id(189),undefined,1);s=play(s,id(190),2,2);s=play(s,id(190),3,3)
 // A single kill and then a mass kill within this turn cannot draw twice.
 let single=play(s,'kill',undefined,0);assert.equal(drawCount(single,0),2)
 const repeated=play(single,'mass');assert.equal(drawCount(repeated,0),0);assert.equal(events(repeated,'death').length,3)
 const simultaneous=play(s,'mass');assert.equal(drawCount(simultaneous,0),2);assert.equal(events(simultaneous,'death').length,4)
 assert.ok(simultaneous.events.findIndex(e=>['draw','burn'].includes(e.kind))>simultaneous.events.findLastIndex(e=>e.kind==='death'))
 // Enemy attacks their own marked-body death with retaliation; both live observers draw on enemy turn.
 single=end(single);single=attack(single,1,0);assert.equal(drawCount(single,0),2)
 assert.equal(u(single,1,1),null)
 assert.ok(project(single,0).fighters[0].board.every(v=>!v||!('markedDeathDrawTurn' in v)))
})
test('Dead collector does not observe simultaneous casualty; other observer survives',()=>{
 let s=ready([id(193),id(193),id(189)],['small','grow'])
 s=play(s,id(193),0);s=play(s,id(193),1);s=end(s);s=play(s,'small',0);s=play(s,'grow',undefined,0,1)
 s=end(s);s=play(s,id(189),undefined,0);s=end(s)
 // Enemy 6/3 marked, collector 3/3: both die in the same attack.
 const next=attack(s,0,0)
 assert.equal(u(next,0,0),null);assert.equal(u(next,1,0),null);assert.equal(drawCount(next,0),1)
})
test('Veylor targets exclusively marked live enemy; shield bypass, current attack cap, death ability exactly once',()=>{
 for(const [victim,amount] of [['victim',3],['big',5],['shield',3],['zero',0],['last',2]]){
  let s=ready([id(189),id(196),id(193)],[victim,'victim'])
  s=play(s,id(193),0);s=end(s);s=play(s,victim,0);s=play(s,'victim',1);s=end(s)
  s=play(s,id(189),undefined,0)
  const choices=plays(s,id(196));assert.ok(choices.length);assert.ok(choices.every(a=>a.target?.slot===0))
  const bad=dispatch(C,s,{...choices[0],target:{kind:'unit',side:1,slot:1,uid:u(s,1,1).uid}})
  assert.equal(bad.reason,'illegal_command');assert.strictEqual(bad.state,s)
  const next=play(s,id(196),1,0);assert.equal(u(next,1,0),null);assert.equal(u(next,1,1).health,12)
  assert.equal(events(next,'death').length,1);assert.equal(events(next,'wardBreak').length,0)
  assert.equal(next.sides[1].health,s.sides[1].health-amount)
  assert.equal(next.sides[0].health,s.sides[0].health-(victim==='last'?2:0))
  assert.equal(drawCount(next,0),1)
 }
 // Actual attack modified by a command; cap must use current attack not printed value.
 let s=ready([id(189),id(196)],['small','grow'])
 s=end(s);s=play(s,'small',0);s=play(s,'grow',undefined,0,1);s=end(s)
 s=play(s,id(189),undefined,0);const result=play(s,id(196),0,0);assert.equal(s.sides[1].health-result.sides[1].health,5)
})
test('Collector burn and fatigue count as one attempted draw, reset on next turn',()=>{
 // Generate the full hand with real draw on a turn when the opponent will kill a marked unit.
 let s=ready([id(193),id(189),id(189),'draw5'],['small','small'],{rounds:5})
 s=play(s,id(193),0);s=end(s);s=play(s,'small',0);s=play(s,'small',1);s=end(s)
 s=play(s,id(189),undefined,0);s=play(s,id(189),undefined,1);s=play(s,'draw5')
 assert.equal(s.sides[0].hand.length,10)
 s=end(s);const burn=attack(s,0,0);assert.equal(events(burn,'burn').length,1)
 const repeated=attack(burn,1,0);assert.equal(drawCount(repeated,0),0)
 // No cards remaining; fatigue draw hits the observer's hero, while marked enemy death counts only once.
 let f=ready([id(193),id(189),id(189),'kill','kill'],['small','small'],{tail:0,openingHand:5,rounds:4})
 f=play(f,id(193),0);f=end(f);f=play(f,'small',0);f=play(f,'small',1);f=end(f)
 f=play(f,id(189),undefined,0);f=play(f,id(189),undefined,1);f=play(f,'kill',undefined,0)
 assert.equal(events(f,'fatigue').filter(e=>e.side===0).length,1)
 f=play(f,'kill',undefined,1);assert.equal(drawCount(f,0),0)
})

test('Normal PvE seed 46 vs Arcanum: 189 -> 220 at four mana deals 2+2+2',()=>{
 let s=fullMatch(7,46,4)
 for(let i=0;i<3;i++){s=run(s,'end');while(botTurn(s))s=apply(s,botCommand(s))}
 assert.equal(s.sides[0].mana,4);assert.equal(u(s,1,0).health,6)
 const first=run(s,'189::e0 220::e0')
 assert.deepEqual(hits(first),[2,2,2]);assert.equal(u(first,1,0),null)
 const reverse=run(s,'220::e0 189::e0')
 assert.equal(u(reverse,1,0).health,3);assert.equal(u(reverse,1,0).marked,true)
})
