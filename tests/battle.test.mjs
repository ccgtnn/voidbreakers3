import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createCatalog } from '../src/shared/contracts/catalog.ts'
import { ROWS } from '../src/shared/contracts/battle.ts'
import { startBattle, dispatch, getLegalActions, project, validate } from '../src/modules/battle/index.ts'

const base=id=>({id, faction:'fixture',name:id,artId:id,rarity:'common',cost:0,text:''})
const unit=(id,opts={})=>({...base(id),kind:'unit',attack:2,health:2,abilities:[],...opts})
const spell=(id,effect,aim)=>({...base(id),kind:'spell',effect,...(aim?{aim}:{})})
const effect=(kind,scope,amount)=>({kind,scope,amount})
const token=unit('token',{token:true,attack:1,health:1})
const defs=[unit('basic'),unit('tank',{health:8,keywords:['taunt']}),unit('rush',{keywords:['rush']}),unit('charge',{keywords:['charge']}),unit('ward',{keywords:['ward']}),unit('expensive',{cost:8}),token,
 unit('deathling',{abilities:[{on:'death',effect:{kind:'summon',cardId:'token',count:1}}]}),
 unit('clock',{abilities:[{on:'turnEnd',effect:effect('armor','ownHero',2)},{on:'turnStart',effect:{kind:'buffStats',scope:'source',attack:1,health:1}}]}),
 spell('hit',effect('damage','chosen',2),'enemyCharacter'),spell('row',effect('damage','chosenRow',2),'enemyRow'),
 spell('ice',{kind:'freeze',scope:'chosen'},'enemyUnit'),spell('armor',effect('armor','ownHero',3)),spell('heal',effect('heal','ownHero',3)),
 spell('swarm',{kind:'summon',cardId:'token',count:3}),spell('draw',{kind:'draw',count:4}),spell('kill',effect('damage','enemyHero',1000)),spell('doubleKO',{kind:'sequence',effects:[effect('damage','enemyHero',1000),effect('damage','ownHero',1000)]})]
const c=createCatalog(defs)
const deck=(...ids)=>[...ids,...Array(12).fill('basic')]
const make=(a=deck(),b=deck(),opts={})=>startBattle(c,{matchId:'fixture',catalogVersion:'test-1',decks:[a,b],seed:42,shuffle:false,...opts})
const legal=(s,side=s.active)=>getLegalActions(c,s,side)
const commit=(s,cmd)=>{assert.ok(cmd,'expected legal command');const r=dispatch(c,s,cmd);assert.equal(r.ok,true,r.reason);return r.state}
const play=(s,id,slot,target)=>{const h=s.sides[s.active].hand.find(h=>h.cardId===id);assert.ok(h,id);return commit(s,legal(s).find(a=>a.kind==='play'&&a.handUid===h.uid&&a.slot===slot&&(!target||JSON.stringify(a.target)===JSON.stringify(target))))}
const end=s=>commit(s,legal(s).find(a=>a.kind==='end'))
const ref=(s,side,slot)=>({kind:'unit',side,slot,uid:s.sides[side].board[slot].uid})
const hero=side=>({kind:'hero',side})
const attacks=(s,slot)=>legal(s).filter(a=>a.kind==='attack'&&a.source.slot===slot)
const attack=(s,slot,target)=>commit(s,attacks(s,slot).find(a=>JSON.stringify(a.target)===JSON.stringify(target)))

test('catalog validates primitives, duplicate IDs and token references',()=>{
 assert.throws(()=>createCatalog([unit('x'),unit('x')]),/duplicate/)
 assert.throws(()=>createCatalog([spell('x',{kind:'invented'})]),/unsupported/)
 assert.throws(()=>createCatalog([spell('x',effect('damage','chosen',-1),'enemyUnit')]),/amount/)
 assert.throws(()=>createCatalog([spell('x',{kind:'summon',cardId:'missing',count:1})]),/unknown summon/)
 assert.throws(()=>createCatalog([spell('x',{kind:'freeze',scope:'chosen'},'enemyCharacter')]),/unit-only/)
 assert.throws(()=>createCatalog([spell('x',effect('damage','chosenRow',1),'enemyUnit')]),/row aim/)
 assert.ok(Object.isFrozen(c.basic));assert.ok(Object.isFrozen(c.basic.abilities))
})
test('setup rejects token decks, unknown cards, bad rules and seed',()=>{
 assert.throws(()=>make(['token']),/Invalid decks/);assert.throws(()=>make(['missing']),/Invalid decks/)
 assert.throws(()=>make(deck(),deck(),{seed:-1}),/seed/)
 assert.throws(()=>make(deck(),deck(),{rules:{openingHand:5,handLimit:3}}),/rules/)
})
test('two rows per side with four slots each; first turn draws and gets one mana',()=>{
 const s=make();assert.deepEqual(ROWS,[[0,1,2,3],[4,5,6,7]])
 assert.deepEqual(s.sides.map(f=>f.board.length),[8,8]);assert.equal(s.sides[0].mana,1)
 assert.deepEqual(s.sides.map(f=>f.hand.length),[4,3])
 assert.equal(s.turn,1);assert.equal(s.active,0)
})
test('seed replay is deterministic including all event IDs and deck order',()=>{
 const a=deck('hit','row','ice','tank','clock','charge'),b=deck('armor','deathling','rush')
 const x=make(a,b,{shuffle:true}),y=make(a,b,{shuffle:true})
 assert.deepEqual(x,y);assert.deepEqual(end(x),end(y))
 assert.notDeepEqual(x.sides[0].deck,make(a,b,{seed:123,shuffle:true}).sides[0].deck)
})
test('all advertised legal actions validate; rejected command leaves state and seed intact',()=>{
 const s=make(deck('hit','rush','expensive'));const before=structuredClone(s)
 for(const a of legal(s))assert.equal(validate(c,s,a),null)
 const wrong=dispatch(c,s,{kind:'end',side:1,revision:0});assert.equal(wrong.reason,'wrong_turn');assert.equal(wrong.state,s)
 const stale=dispatch(c,s,{kind:'end',side:0,revision:99});assert.equal(stale.reason,'stale_revision')
 const h=s.sides[0].hand.find(h=>h.cardId==='expensive')
 assert.equal(dispatch(c,s,{kind:'play',side:0,revision:0,handUid:h.uid,slot:0}).reason,'illegal_command')
 assert.deepEqual(s,before)
})
test('accepted commands are immutable and canonicalized, rejecting arbitrary target data from event stream',()=>{
 const s=make(deck('hit'));const before=structuredClone(s)
 const a=legal(s).find(a=>a.kind==='play'&&a.target?.kind==='hero')
 const n=commit(s,{...a,target:{...a.target,privatePayload:'not an event'}})
 assert.deepEqual(s,before);assert.notEqual(s,n);assert.equal(n.revision,1)
 assert.equal(n.events.find(e=>e.kind==='play').target.privatePayload,undefined)
 assert.deepEqual(n.events.map(e=>e.id),n.events.map((_,i)=>'fixture:1:'+i))
})
test('normal creature cannot attack on deployment; rush cannot target hero; charge can',()=>{
 let s=make(deck('basic','rush','charge'));s=play(s,'basic',0);s=play(s,'rush',1);s=play(s,'charge',4)
 assert.equal(attacks(s,0).length,0);assert.equal(attacks(s,1).length,0);assert.ok(attacks(s,4).some(a=>a.target.kind==='hero'))
 s=end(end(s));assert.ok(attacks(s,0).some(a=>a.target.kind==='hero'));assert.ok(attacks(s,1).some(a=>a.target.kind==='hero'))
})
test('taunt protects all rows and hero, but spell targeting is independent',()=>{
 let s=make(deck('charge','hit'),deck('tank','basic'));s=play(s,'charge',0);s=end(s);s=play(s,'tank',6);s=play(s,'basic',1);s=end(s)
 assert.deepEqual(attacks(s,0).map(a=>a.target),[ref(s,1,6)])
 assert.ok(legal(s).some(a=>a.kind==='play'&&a.target?.kind==='hero'))
})
test('full board rejects summons and occupied-slot play; mana grows and refills',()=>{
 let s=make(Array(20).fill('basic'),deck(),{rules:{openingHand:9}})
 for(let slot=0;slot<8;slot++)s=play(s,'basic',slot)
 assert.equal(legal(s).filter(a=>a.kind==='play').length,0);assert.equal(s.sides[0].board.filter(Boolean).length,8)
 s=end(end(s));assert.equal(s.sides[0].mana,2)
})
test('automatic summons fill mirrored front rows first, then rear; no replacement or overflow',()=>{
 const swarmDeck=deck('swarm','swarm','swarm','swarm')
 let s=make(swarmDeck,swarmDeck)
 for(const expected of [[[0,1,2],[4,5,6]],[[3,4,5],[7,0,1]],[[6,7],[2,3]],[[],[]]]){
  for(const side of [0,1]){
   assert.equal(s.active,side)
   const before=s.sides[side].board.map(u=>u?.uid)
   s=play(s,'swarm')
   assert.deepEqual(s.events.filter(e=>e.kind==='summon').map(e=>e.target.slot),expected[side])
   assert.ok(before.every((uid,slot)=>uid===undefined||s.sides[side].board[slot]?.uid===uid))
   s=end(s)
  }
 }
 assert.deepEqual(s.sides.map(f=>f.board.filter(Boolean).length),[8,8])
})
test('automatic summon skips an occupied front slot without changing manual placement',()=>{
 let s=make(deck('basic','swarm'),deck('basic','swarm'))
 for(const side of [0,1]){
  const occupied=side===0?1:5
  s=play(s,'basic',occupied)
  const uid=s.sides[side].board[occupied].uid
  s=play(s,'swarm')
  assert.deepEqual(s.events.filter(e=>e.kind==='summon').map(e=>e.target.slot),side===0?[0,2,3]:[4,6,7])
  assert.equal(s.sides[side].board[occupied].uid,uid)
  s=end(s)
 }
})
test('row damage targets only the selected row',()=>{
 let s=make(deck('row'),deck('basic','basic'));s=end(s);s=play(s,'basic',0);s=play(s,'basic',4);s=end(s)
 s=play(s,'row',undefined,{kind:'row',side:1,row:1});assert.ok(s.sides[1].board[0]);assert.equal(s.sides[1].board[4],null)
})
test('armor absorbs damage; healing is capped',()=>{
 let s=make(deck('armor','heal'),deck('hit','hit'));s=play(s,'armor');s=end(s);s=play(s,'hit',undefined,hero(0));assert.equal(s.sides[0].armor,1);assert.equal(s.sides[0].health,24)
 s=play(s,'hit',undefined,hero(0));assert.equal(s.sides[0].health,23);s=end(s);s=play(s,'heal');assert.equal(s.sides[0].health,24)
})
test('ward absorbs first hit and then is consumed',()=>{
 let s=make(deck('ward'),deck('hit','hit'));s=play(s,'ward',4);s=end(s);s=play(s,'hit',undefined,ref(s,0,4))
 assert.equal(s.sides[0].board[4].ward,false);assert.equal(s.sides[0].board[4].health,2);assert.ok(s.events.some(e=>e.kind==='wardBreak'))
 s=play(s,'hit',undefined,ref(s,0,4));assert.equal(s.sides[0].board[4],null)
})
test('freeze skips the next owner turn then clears',()=>{
 let s=make(deck('ice'),deck('charge'));s=end(s);s=play(s,'charge',0);s=end(s);s=play(s,'ice',undefined,ref(s,1,0));s=end(s)
 assert.equal(attacks(s,0).length,0);s=end(end(s));assert.ok(attacks(s,0).length)
})
test('simultaneous casualties removed before deathrattles and stale slot references cannot target replacement',()=>{
 let s=make(deck('deathling'),deck('deathling','hit'));s=play(s,'deathling',0);s=end(s);s=play(s,'deathling',4);s=end(s)
 const old=ref(s,1,4),ownOld=ref(s,0,0);s=attack(s,0,old)
 const e=s.events.map(e=>e.kind);assert.deepEqual(e.filter(k=>k==='death'||k==='summon'),['death','death','summon','summon'])
 assert.equal(s.sides[0].board[0].cardId,'token');assert.equal(s.sides[1].board[4].cardId,'token')
 assert.notEqual(ref(s,1,4).uid,old.uid);s=end(s)
 const h=s.sides[1].hand.find(h=>h.cardId==='hit')
 assert.equal(dispatch(c,s,{kind:'play',side:1,revision:s.revision,handUid:h.uid,target:ownOld}).reason,'illegal_command')
})
test('turn-start and turn-end effects execute exactly once',()=>{
 let s=make(deck('clock'));s=play(s,'clock',0);s=end(s);assert.equal(s.sides[0].armor,2)
 s=end(s);assert.equal(s.sides[0].board[0].attack,3);assert.equal(s.sides[0].board[0].health,3);assert.equal(s.sides[0].armor,2)
})
test('hand cap burns extra cards, fatigue grows after deck depletion',()=>{
 let s=make(deck('draw'),deck(),{rules:{handLimit:3,openingHand:2}});s=play(s,'draw');assert.equal(s.sides[0].hand.length,3);assert.equal(s.events.filter(e=>e.kind==='burn').length,3)
 let t=make(['basic'],['basic'],{rules:{openingHand:0}});t=end(end(t));assert.equal(t.sides[0].fatigue,1);assert.equal(t.sides[0].health,23)
 t=end(end(t));assert.equal(t.sides[0].fatigue,2);assert.equal(t.sides[0].health,21)
})
test('perspective exposes own cards, masks opposing draws and detaches all mutable data',()=>{
 const s=make(deck('hit'),deck('kill'));const p=project(s,0)
 assert.equal(p.hand[0].cardId,'hit');assert.ok(!('deck' in p.fighters[1]));assert.ok(!('hand' in p.fighters[1]))
 for(const e of p.events.filter(e=>e.kind==='draw'&&e.side===1)){assert.ok(!('cardId'in e));assert.ok(!('handUid'in e))}
 assert.ok(project(s,1).hand.some(h=>h.cardId==='kill'));p.hand[0].cardId='changed';p.fighters[0].board[0]={};p.rules.heroHealth=1
 assert.equal(s.sides[0].hand[0].cardId,'hit');assert.equal(s.sides[0].board[0],null);assert.equal(s.rules.heroHealth,24)
})
test('lethal, double KO and surrender terminate the match',()=>{
 const s=play(make(deck('kill')),'kill');assert.equal(s.winner,0);assert.equal(legal(s).length,0)
 assert.equal(dispatch(c,s,{kind:'end',side:0,revision:s.revision}).reason,'finished')
 assert.equal(play(make(deck('doubleKO')),'doubleKO').winner,'draw')
 const t=make();assert.equal(commit(t,legal(t,1).find(a=>a.kind==='concede')).winner,0)
})
test('resolution guard rolls back excessive event chains',()=>{
 const explosion=spell('explosion',{kind:'sequence',effects:Array.from({length:8},()=>({kind:'sequence',effects:Array.from({length:8},()=>({kind:'draw',count:10}))}))})
 const cat=createCatalog([...defs,explosion]);const s=startBattle(cat,{matchId:'guard',catalogVersion:'1',decks:[deck('explosion'),deck()],seed:1,shuffle:false})
 const cmd=getLegalActions(cat,s,0).find(a=>a.kind==='play'&&a.handUid===s.sides[0].hand[0].uid)
 const before=structuredClone(s),r=dispatch(cat,s,cmd)
 assert.equal(r.reason,'resolution_limit');assert.equal(r.state,s);assert.deepEqual(s,before)
})
test('headless battle source has no DOM, clocks, unseeded randomness or UI imports',()=>{
 const path='src/modules/battle/'
 for(const file of readdirSync(path).filter(x=>x.endsWith('.ts'))){
  const s=readFileSync(path+file,'utf8')
  assert.doesNotMatch(s,/\b(?:window|document)\.|\b(?:requestAnimationFrame|setTimeout|setInterval|Math\.random|Date\.now)\s*\(/,file)
  assert.doesNotMatch(s,/from\s+['"](?:vue|pixi|three)/,file)
 }
})
test('complete match replay from commands reaches same result without UI',()=>{
 const initial=()=>make(deck('charge','rush','deathling','hit','tank','ward'),deck('charge','clock','basic','row','hit','tank'),{shuffle:true})
 let state=initial();const commands=[]
 for(let i=0;i<400&&state.winner===null;i++){
  const actions=legal(state)
  const cmd=actions.find(a=>a.kind==='attack'&&a.target.kind==='hero')??actions.find(a=>a.kind==='attack')??actions.find(a=>a.kind==='play')??actions.find(a=>a.kind==='end')
  commands.push(cmd);state=commit(state,cmd)
 }
 assert.notEqual(state.winner,null)
 const replay=commands.reduce((s,a)=>commit(s,a),initial())
 assert.deepEqual(state,replay)
})
