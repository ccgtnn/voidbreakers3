import test from 'node:test'
import assert from 'node:assert/strict'
import {pveCatalog as c} from '../src/modules/cards/index.ts'
import {startBattle,dispatch,getLegalActions} from '../src/modules/battle/index.ts'
import {coveringSlot} from '../src/shared/contracts/battle.ts'
const filler='VB2-067', queen='VB2-134', marine='VB2-237', taunt='VB2-069'
const bolt='VB2-041',fire='VB2-034',titan='VB2-087'
const front=s=>s===0?0:4, rear=s=>s===0?4:0
const deck=(...ids)=>[...ids,...Array(18).fill(filler)]
const legal=s=>getLegalActions(c,s,s.active)
const apply=(s,a)=>{assert.ok(a,'command missing');const r=dispatch(c,s,a);assert.ok(r.ok,r.reason);return r.state}
const end=s=>apply(s,legal(s).find(a=>a.kind==='end'))
const choose=(s,id,slot,target)=>legal(s).find(a=>a.kind==='play'&&a.handUid===s.sides[s.active].hand.find(h=>h.cardId===id)?.uid&&a.slot===slot&&JSON.stringify(a.target)===JSON.stringify(target))
const play=(s,id,slot,target)=>apply(s,choose(s,id,slot,target))
const ref=(s,side,slot)=>({kind:'unit',side,slot,uid:s.sides[side].board[slot].uid})
const attack=(s,slot,target)=>legal(s).find(a=>a.kind==='attack'&&a.source.slot===slot&&JSON.stringify(a.target)===JSON.stringify(target))
function setup(actor,cover,rearCard,placedFront=true){
 const target=1-actor, decks=[]
 decks[actor]=deck(marine,marine,bolt,fire,titan)
 decks[target]=deck(filler,rearCard,filler)
 let s=startBattle(c,{matchId:'m06',catalogVersion:'m06-test',seed:482,decks,shuffle:false,rules:{cover}})
 while(s.active!==target||s.sides[target].mana<8)s=end(s)
 if(placedFront)s=play(s,filler,front(target))
 s=play(s,rearCard,rear(target))
 if(rearCard!==queen)s=play(s,filler,rear(target)+1)
 s=end(s)
 s=play(s,marine,front(actor))
 s=play(s,marine,front(actor)+1)
 return s
}
for(const actor of [0,1]){
 const foe=1-actor
 test('M06 side '+actor+': exposed columns and removal of front unit unlocks rear target',()=>{
  const baseline=setup(actor,false,filler),s=setup(actor,true,filler)
  const rearTarget=ref(s,foe,rear(foe)),frontTarget=ref(s,foe,front(foe)),otherTarget=ref(s,foe,rear(foe)+1)
  assert.ok(attack(baseline,front(actor),ref(baseline,foe,rear(foe))))
  assert.equal(attack(s,front(actor),rearTarget),undefined)
  assert.ok(attack(s,front(actor),otherTarget))
  const forged={...attack(s,front(actor),frontTarget),target:rearTarget}
  assert.equal(dispatch(c,s,forged).reason,'illegal_command')
  const next=apply(s,attack(s,front(actor),frontTarget))
  assert.equal(next.sides[foe].board[front(foe)],null)
  assert.ok(attack(next,front(actor)+1,rearTarget))
 })
 test('M06 side '+actor+': covered taunt requires its front protector, not an unrelated target',()=>{
  const s=setup(actor,true,taunt)
  assert.deepEqual(legal(s).filter(a=>a.kind==='attack'&&a.source.slot===front(actor)).map(a=>a.target),[ref(s,foe,front(foe))])
  const n=apply(s,attack(s,front(actor),ref(s,foe,front(foe))))
  assert.deepEqual(legal(n).filter(a=>a.kind==='attack').map(a=>a.target),[ref(n,foe,rear(foe))])
 })
 test('M06 side '+actor+': real Spore Queen protected by auto-spawned spore, spells and row effects bypass it',()=>{
  const s=setup(actor,true,queen,false),rearTarget=ref(s,foe,rear(foe))
  assert.equal(s.sides[foe].board[front(foe)].cardId,'VB2-TOKEN-SPORE')
  assert.equal(coveringSlot(foe,rear(foe),s.sides[foe].board),front(foe))
  assert.equal(attack(s,front(actor),rearTarget),undefined)
  assert.ok(choose(s,bolt,undefined,rearTarget))
  const hit=play(s,bolt,undefined,rearTarget)
  assert.equal(hit.sides[foe].board[rear(foe)].health,2)
  const baseline=setup(actor,false,queen,false)
  assert.ok(attack(baseline,front(actor),ref(baseline,foe,rear(foe))))
  const rowTarget={kind:'row',side:foe,row:Math.floor(rear(foe)/4)}
  const swept=play(s,fire,undefined,rowTarget)
  assert.ok(swept.sides[foe].board[rear(foe)].health<5)
  const unblocked=apply(s,attack(s,front(actor),ref(s,foe,front(foe))))
  assert.ok(attack(unblocked,front(actor)+1,rearTarget))
  assert.equal(attack(s,front(actor),{kind:'hero',side:foe}),undefined,'rush cannot attack hero')
  const ready=end(end(s))
  assert.ok(attack(ready,front(actor),{kind:'hero',side:foe}),'cover itself does not protect hero')
 })
}
test('M06 rejects invalid cover flag; default preserved',()=>{
 const setup={matchId:'test',catalogVersion:'test',decks:[deck(filler),deck(filler)],seed:1}
 assert.equal(startBattle(c,setup).rules.cover,undefined)
 assert.throws(()=>startBattle(c,{...setup,rules:{cover:'true'}}),/Invalid cover rule/)
})
