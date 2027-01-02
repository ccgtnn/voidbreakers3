import test from 'node:test'
import assert from 'node:assert/strict'
import {stormPosition,stormSteps,run,fullMatch,legal,apply,catalog,decks,sunVariant,stormVariant} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'

const [squall,storm]=stormSteps.map(([command])=>command)
const bot=s=>chooseOpponent(project(s,s.active),legal(s),catalog)

test('Squall hits one row. Ward stops damage but not freeze. Thunder checks health separately',()=>{
 const s=stormPosition(),rear=s.sides[1].board[5]
 const chilled=run(s,squall)
 assert.deepEqual(chilled.sides[1].board.slice(0,3).map(u=>[u.health,u.ward,u.frozenUntil>0]),[[1,false,true],[2,false,true],[4,false,true]])
 assert.deepEqual(chilled.sides[1].board[5],rear)
 const after=run(chilled,storm)
 assert.deepEqual(after.events.filter(e=>e.kind==='damage').map(e=>e.amount),[3,3,1])
 assert.deepEqual(after.sides[1].board.slice(0,3).map(u=>u?.health??null),[null,null,3])
 assert.deepEqual(after.sides[1].board[5],rear)
 const fx=planFeedback(after.events)
 assert.deepEqual(fx.cues.filter(c=>c.kind==='thunder').map(c=>[c.at,c.strong]),[['1:0',true],['1:1',true],['1:2',false]])
 assert.equal(fx.contact,200)
 assert.equal(run(s,storm).sides[1].board[1].health,2)
})

test('Bot sets up the populated row, then capitalizes on the wounds',()=>{
 const s=stormPosition()
 const first=bot(s)
 assert.equal(first.target.row,0)
 assert.equal(s.sides[0].hand.find(c=>c.uid===first.handUid).cardId,'VB3-AIR-03')
 const chilled=apply(s,first),second=bot(chilled)
 assert.equal(second.target.row,0)
 assert.equal(chilled.sides[0].hand.find(c=>c.uid===second.handUid).cardId,'VB3-AIR-04')
})
test('Death of the ram freezes living enemies, not allies',()=>{
 const s=stormPosition()
 s.sides[0].board[1].health=1
 const after=run(s,'end hit:1:e1')
 assert.equal(after.sides[0].board[1],null)
 assert.ok(after.sides[1].board.filter(Boolean).every(u=>u.frozenUntil>0))
 assert.equal(after.sides[0].board[5].frozenUntil,0)
})
test('Ten lists, eight factions, no College mirror',()=>{
 assert.equal(decks[stormVariant].length,20)
 assert.equal(new Set(decks.slice(0,stormVariant+1).flat()).size,58)
 assert.throws(()=>fullMatch(1,1,stormVariant))
 assert.throws(()=>fullMatch(stormVariant,1,1))
 assert.ok(fullMatch(sunVariant,1))
})
for(const i of [0,2,3,4,5,6,7,sunVariant])for(const [a,b] of [[i,stormVariant],[stormVariant,i]]){
 test('Storm PvE '+a+' vs '+b,()=>{
  let s=fullMatch(a,83,b)
  for(let n=0;s.winner===null&&n<500;n++)s=apply(s,bot(s))
  assert.notEqual(s.winner,null)
 })
}
