import test from 'node:test'
import assert from 'node:assert/strict'
import {frostPosition,frostLine,run,catalog,botTurn,botCommand,apply} from './fixtures/base01/scene.mjs'
import {startBattle,dispatch,getLegalActions,project} from '../src/modules/battle/index.ts'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {FROST_WAVE_MS,FROST_LOCK_MS,FROST_THAW_MS,FROST_SHARDS,isFrostCue,validFrostCue} from '../src/modules/battle-view/fx/frost.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'
const fx=(a,b,C=catalog,variant='frost',viewer=0,landing)=>planFeedback(project(b,viewer).events,landing,{before:project(a,viewer),after:project(b,viewer),catalog:C,frostVariant:variant})
const ice=p=>p.cues.filter(isFrostCue)
test('Seed 46 real PvE: three pirates with a gap, selected row only; no extra waiting beyond original contact',()=>{
 const a=frostPosition(),b=run(a,frostLine),p=fx(a,b)
 const old=fx(a,b,catalog,'classic')
 assert.equal(p.contact,old.contact);assert.equal(p.contact,220)
 assert.deepEqual(ice(p).map(c=>[c.kind,c.at,c.start,c.duration]),[
  ['frostRow','1:row:1',0,FROST_WAVE_MS],
  ['frostLock','1:4',220,FROST_LOCK_MS],['frostLock','1:6',220,FROST_LOCK_MS],['frostLock','1:7',220,FROST_LOCK_MS]])
 assert.deepEqual(old.cues.map(c=>c.kind),['bolt','freeze','freeze','freeze'])
 assert.equal(p.duration,560);assert.equal(FROST_SHARDS,5)
 assert.ok(b.sides[1].board.slice(0,4).every(u=>!u||u.frozenUntil===0))
 assert.equal(b.sides[1].board[5],null)
 let frame
 const clock=presentImpact(project(a,0),project(b,0),p,false,f=>frame=f)
 clock.tick(p.contact-1);assert.equal(frame.fighters[1].board[4].frozenUntil,0)
 clock.tick(p.contact);assert.ok(frame.fighters[1].board[4].frozenUntil>0);assert.equal(frame.pending,false)
 const reduced=presentImpact(project(a,0),project(b,0),p,true,f=>frame=f)
 assert.equal(frame.pending,false);assert.equal(frame.fighters[1].board[4].frozenUntil,b.sides[1].board[4].frozenUntil);reduced.cancel()
})
test('Actual opponent turn: all frozen cannot attack; same uids thaw exactly at end, not on another command',()=>{
 let a=run(frostPosition(),frostLine),b=run(a,'end')
 assert.equal(ice(fx(a,b)).length,0)
 const frozen=b.sides[1].board.filter(u=>u?.frozenUntil).map(u=>u.uid)
 assert.equal(frozen.length,3)
 assert.ok(!getLegalActions(catalog,b,1).some(c=>c.kind==='attack'&&frozen.includes(c.source.uid)))
 while(botTurn(b)){
  a=b;b=apply(b,botCommand(b))
  const p=fx(a,b)
  if(botTurn(b))assert.equal(ice(p).filter(c=>c.kind==='frostThaw').length,0)
  else{
   assert.deepEqual(ice(p).map(c=>c.uid),frozen)
   assert.ok(ice(p).every(c=>c.kind==='frostThaw'&&c.start===0&&c.duration===FROST_THAW_MS))
   assert.ok(frozen.every(uid=>p.frostState.get('1:'+b.sides[1].board.findIndex(u=>u?.uid===uid)).frozen===false))
   assert.equal(b.active,0);assert.ok(!getLegalActions(catalog,b,0).some(c=>c.kind==='attack'&&frozen.includes(c.source.uid)))
   let frame;presentImpact(project(a,0),project(b,0),p,false,f=>frame=f);assert.equal(frame.pending,false)
  }
 }
})
test('Real Ice Familiar with one target: same landing/contact as old, no row wave',()=>{
 const a=frostPosition(),b=run(a,'205:0:e4'),p=fx(a,b,catalog,'frost',0,{uid:b.sides[0].board[0].uid,slot:0,handUid:a.sides[0].hand.find(h=>h.cardId==='VB2-205').uid})
 assert.deepEqual(ice(p).map(c=>[c.kind,c.at]),[['frostLock','1:4']])
 assert.equal(p.contact,fx(a,b,catalog,'classic',0,{uid:b.sides[0].board[0].uid,slot:0,handUid:1}).contact)
 assert.equal(b.sides[1].board[6].frozenUntil,0)
})
const base=id=>({id,name:id,artId:id,faction:'fixture',rarity:'common',cost:0,text:''})
const u=(id,extra={})=>({...base(id),kind:'unit',attack:2,health:2,abilities:[],...extra})
const sp=(id,aim,effect)=>({...base(id),kind:'spell',aim,effect})
const frost={kind:'freeze',scope:'chosen'},damage={kind:'damage',scope:'chosen',amount:9}
const C=createCatalog([u('unit'),u('ward',{keywords:['ward']}),u('token',{token:true}),u('spawn',{abilities:[{on:'death',effect:{kind:'summon',cardId:'token',count:1}}]}),
 sp('row','enemyRow',{kind:'freeze',scope:'chosenRow'}),sp('kill','enemyUnit',damage),sp('freeze-kill','enemyUnit',{kind:'sequence',effects:[frost,damage]})])
const go=(s,p)=>{const a=getLegalActions(C,s,s.active).find(p);assert.ok(a);const result=dispatch(C,s,a);assert.ok(result.ok,result.reason);return result.state}
const end=s=>go(s,a=>a.kind==='end')
function play(s,id,slot,target){
 const h=s.sides[s.active].hand.find(h=>h.cardId===id);assert.ok(h,id)
 return go(s,a=>a.kind==='play'&&a.handUid===h.uid&&a.slot===slot&&(!target||a.target?.side===target.side&&(target.kind==='row'?a.target?.row===target.row:a.target?.slot===target.slot)))
}
function setup(actor,row,spawn=false){
 const decks=[['row','row','kill','freeze-kill',...Array(15).fill('unit')],[spawn?'spawn':'unit','ward','unit',...Array(15).fill('unit')]]
 if(actor===1)decks.reverse()
 let s=startBattle(C,{matchId:'frost-fixture',catalogVersion:'test',decks,seed:46,shuffle:false})
 if(actor===0)s=end(s)
 s=play(s,spawn?'spawn':'unit',row*4)
 s=play(s,'ward',row*4+2)
 s=play(s,'unit',(1-row)*4)
 return end(s)
}
test('Both rows and both sides; repeated freeze on ward preserves shield and one cue per uid',()=>{
 for(const actor of [0,1])for(const row of [0,1]){
  const a=setup(actor,row),target={kind:'row',side:1-actor,row}
  const b=play(a,'row',undefined,target),c=play(b,'row',undefined,target)
  const p=fx(a,b,C),q=fx(b,c,C)
  for(const plan of [p,q]){
   assert.deepEqual(ice(plan).map(x=>x.at),[(1-actor)+':row:'+row,(1-actor)+':'+row*4,(1-actor)+':'+(row*4+2)])
   assert.equal(new Set(ice(plan).filter(x=>x.uid!==undefined).map(x=>x.uid)).size,2)
  }
  assert.equal(c.sides[1-actor].board[row*4+2].ward,true)
  assert.equal(c.sides[1-actor].board[(1-row)*4].frozenUntil,0)
 }
})
test('Frozen unit death and same slot replacement: no thaw, no stale lock, fracture handles old uid',()=>{
 const a=setup(0,1,true),b=play(a,'row',undefined,{kind:'row',side:1,row:1})
 const old=b.sides[1].board[4].uid
 const oldLock=ice(fx(a,b,C)).find(c=>c.uid===old)
 const c=play(b,'kill',undefined,{kind:'unit',side:1,slot:4})
 const p=fx(b,c,C)
 assert.notEqual(c.sides[1].board[4].uid,old);assert.equal(c.sides[1].board[4].frozenUntil,0)
 assert.equal(ice(p).length,0);assert.equal(validFrostCue(oldLock,p.frostState),false)
 assert.ok(p.cues.some(c=>c.kind==='summon'))
 const d=play(a,'freeze-kill',undefined,{kind:'unit',side:1,slot:4})
 assert.equal(ice(fx(a,d,C)).length,0)
 const noReplacement=setup(0,0),f=play(noReplacement,'row',undefined,{kind:'row',side:1,row:0})
 const dead=play(f,'kill',undefined,{kind:'unit',side:1,slot:0})
 const r=fx(f,dead,C);assert.equal(ice(r).length,0)
 assert.ok(r.cues.some(c=>c.kind==='death'&&c.fracture))
})

test('An empty legal row cast still traces only that row, without invented frost targets',()=>{
 const decks=[['row',...Array(15).fill('unit')],Array(16).fill('unit')]
 const a=startBattle(C,{matchId:'empty-row',catalogVersion:'test',decks,seed:46,shuffle:false})
 const action=getLegalActions(C,a,0).find(c=>c.kind==='play'&&c.target?.kind==='row'&&c.target.row===1)
 assert.ok(action)
 const result=dispatch(C,a,action);assert.ok(result.ok)
 assert.deepEqual(ice(fx(a,result.state,C)).map(c=>[c.kind,c.at]),[['frostRow','1:row:1']])
})
