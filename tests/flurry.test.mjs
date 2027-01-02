import test from 'node:test'
import assert from 'node:assert/strict'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {startBattle,dispatch,getLegalActions,project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/modules/opponent/index.ts'
import {eventFeedback} from '../src/modules/battle-view/eventFeedback.ts'

// Two fresh Base 03 candidates in the test catalog only. Not collection cards.
const unit=(id,keywords=[],attack=2,health=3,extra={})=>({
 id,kind:'unit',faction:'fixture',name:id,artId:id,rarity:'common',cost:0,
 text:'',attack,health,keywords,abilities:[],...extra
})
const grant={id:'double',kind:'spell',faction:'fixture',name:'Двойной удар',artId:'double',
 rarity:'rare',cost:2,text:'Дайте союзнику Шквал.',aim:'allyUnit',effect:{kind:'grantFlurry',scope:'chosen'}}
const duel=unit('duelist',['flurry'],2,3,{name:'Дуэлянт рубежа',cost:3,text:'Шквал.'})
const cards=[duel,grant,unit('ordinary'),unit('rush',['rush','flurry']),unit('charge',['charge','flurry']),unit('guard',['taunt'],1,2),
 unit('killer',[],4,8),unit('ice',[],1,2,{abilities:[{on:'deploy',effect:{kind:'freeze',scope:'enemyUnits'}}]})]
const c=createCatalog(cards)
const fresh=(a=['duelist','double','double','ordinary','rush','charge'],b=['guard','killer','ice','ordinary'])=>{
 const s=startBattle(c,{matchId:'flurry',catalogVersion:'trial',seed:1,decks:[a.concat(Array(20).fill('ordinary')),b.concat(Array(20).fill('ordinary'))],shuffle:false,rules:{openingHand:6}})
 s.sides[0].mana=s.sides[0].maxMana=10; s.sides[1].maxMana=10
 return s
}
const legal=s=>getLegalActions(c,s,s.active)
const run=(s,action)=>{assert.ok(action,'expected a legal action');const result=dispatch(c,s,action);assert.ok(result.ok,result.reason);return result.state}
const end=s=>run(s,legal(s).find(a=>a.kind==='end'))
const play=(s,id,slot=0,targetSlot=0)=>run(s,legal(s).find(a=>a.kind==='play'&&s.sides[s.active].hand.find(h=>h.uid===a.handUid)?.cardId===id
 &&(c[id].kind==='unit'?a.slot===slot:a.target?.slot===targetSlot)))
const attacks=(s,slot=0)=>legal(s).filter(a=>a.kind==='attack'&&a.source.slot===slot)
const hit=(s,kind='hero',slot=0,targetSlot=0)=>run(s,attacks(s,slot).find(a=>a.target.kind===kind&&(kind==='hero'||a.target.slot===targetSlot)))

test('Innate Flurry does not wake a newly summoned unit; exactly two attacks each later turn',()=>{
 let s=play(fresh(),'duelist')
 assert.equal(attacks(s).length,0)
 assert.equal(project(s,0).fighters[0].board[0].flurry,true)
 s=end(end(s))
 const first=attacks(s)[0]
 s=run(s,first)
 assert.equal(project(s,0).fighters[0].board[0].attacksUsed,1)
 assert.equal(dispatch(c,s,first).ok,false)
 s=hit(s)
 assert.equal(attacks(s).length,0)
 assert.equal(s.sides[1].health,s.sides[1].maxHealth-4)
 assert.equal(dispatch(c,s,{...first,revision:s.revision}).ok,false)
 s=end(end(s))
 assert.equal(project(s,1).fighters[0].board[0].attacksUsed,0)
 assert.ok(attacks(s).length)
})

test('Grant after an ordinary attack permits just one more; duplicate grants neither stack nor refresh',()=>{
 let s=end(end(play(fresh(),'ordinary')))
 s=hit(s)
 assert.equal(attacks(s).length,0)
 assert.equal('attacksUsed' in project(s,0).fighters[0].board[0],false)
 s=play(s,'double')
 assert.equal(s.events.filter(e=>e.kind==='flurry').length,1)
 assert.match(eventFeedback(s.events,c).log.join(' '),/Шквал/)
 assert.equal(project(s,0).fighters[0].board[0].attacksUsed,1)
 s=hit(s)
 s=play(s,'double')
 assert.equal(s.events.some(e=>e.kind==='flurry'),false)
 assert.equal(attacks(s).length,0)
 assert.equal(s.sides[1].health,s.sides[1].maxHealth-4)
})

test('Grant to a fresh unit does not bypass summoning sickness',()=>{
 let s=play(fresh(),'ordinary')
 s=play(s,'double')
 assert.equal(attacks(s).length,0)
 s=end(end(s));s=hit(s);s=hit(s)
 assert.equal(attacks(s).length,0)
})

test('Rush remains unit-only for both attacks; Charge may attack the hero twice',()=>{
 let s=end(fresh());s=play(s,'guard');s=play(s,'ice',1);s=end(s)
 s=play(s,'rush')
 assert.ok(attacks(s).every(a=>a.target.kind==='unit'))
 s=hit(s,'unit');assert.ok(attacks(s).length)
 assert.ok(attacks(s).every(a=>a.target.kind==='unit'))
 s=hit(s,'unit',0,1);assert.equal(attacks(s).length,0)
 s=play(s,'charge',1);s=hit(s,'hero',1);s=hit(s,'hero',1)
 assert.equal(attacks(s,1).length,0)
})

test('Taunt is checked anew: destroy the guard first, choose a different second target',()=>{
 let s=play(fresh(),'duelist');s=end(s);s=play(s,'guard');s=end(s)
 assert.ok(attacks(s).every(a=>a.target.kind==='unit'))
 s=hit(s,'unit')
 assert.equal(s.sides[0].board[0].health,2)
 assert.ok(attacks(s).some(a=>a.target.kind==='hero'))
 s=hit(s);assert.equal(attacks(s).length,0)
})

test('Retaliation kills an attacker before it can strike again',()=>{
 let s=play(fresh(),'duelist');s=end(s);s=play(s,'killer');s=end(s)
 s=hit(s,'unit');assert.equal(s.sides[0].board[0],null);assert.equal(attacks(s).length,0)
})

test('Freeze prevents both attacks even with Flurry, and expires normally',()=>{
 let s=play(fresh(),'duelist');s=end(s);s=play(s,'ice');s=end(s)
 assert.equal(attacks(s).length,0)
 s=end(end(s));s=hit(s);s=hit(s);assert.equal(attacks(s).length,0)
})

test('Catalog rejects invalid keyword and non-unit scopes/aim for Flurry grant',()=>{
 for(const change of [{aim:'allyCharacter'},{aim:undefined},{effect:{kind:'grantFlurry',scope:'ownHero'}},{effect:{kind:'grantFlurry',scope:'source'}}])
  assert.throws(()=>createCatalog([{...grant,...change}]),/Invalid catalog/)
 assert.throws(()=>createCatalog([{...duel,keywords:['flurry','flurry']}]),/keywords/)
})

test('Bot recognizes both face attacks for lethal and follows fresh revisions',()=>{
 let s=end(end(play(fresh(),'duelist')))
 s.sides[1].health=4
 for(let i=0;i<2;i++){
  const a=chooseOpponent(project(s,0),legal(s),c)
  assert.equal(a.kind,'attack');assert.equal(a.target.kind,'hero')
  s=run(s,a)
 }
 assert.equal(s.winner,0)
})
