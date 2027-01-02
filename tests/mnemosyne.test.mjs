import test from 'node:test'
import assert from 'node:assert/strict'
import {memoryPosition,memorySteps,run,fullMatch,legal,apply,catalog,decks,memoryVariant} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'
const bot=s=>chooseOpponent(project(s,s.active),legal(s),catalog)
const [wave,first,second]=memorySteps.map(([cmd])=>cmd)
const birds=s=>s.sides[0].board.filter(u=>u?.cardId==='VB3-MNE-01')
test('All casualties leave before three fresh falcons appear. Rush excludes heroes',()=>{
 const s=run(memoryPosition(),wave)
 assert.equal(birds(s).length,3)
 assert.ok(birds(s).every(u=>u.health===1&&u.canAttack))
 assert.equal(s.sides[1].board[1].health,4)
 assert.equal(legal(s).filter(a=>a.kind==='attack'&&a.target.kind==='hero').length,0)
 const end=run(run(s,first),second)
 assert.equal(end.sides[1].health,22)
 assert.equal(end.sides[1].board[1],null)
 assert.equal(birds(end).length,1)
})
test('A shield saves the keeper so only the scholar leaves a falcon',()=>{
 const s=memoryPosition()
 s.sides[0].board[1].ward=true
 const after=run(s,wave)
 assert.equal(birds(after).length,1)
 assert.equal(after.sides[0].board[1].health,3)
 assert.equal(after.sides[0].board[1].ward,false)
})
test('Bot takes the sweep, skips an empty enemy board and recognises lethal echoes',()=>{
 const s=memoryPosition()
 const uid=s.sides[0].hand.find(c=>c.cardId===wave).uid
 assert.equal(bot(s).handUid,uid)
 s.sides[1].board.fill(null)
 s.sides[0].board.fill(null)
 assert.notEqual(bot(s).handUid,uid)
 const bird=run(s,'VB3-MNE-01:0')
 bird.sides[1].health=1
 assert.equal(bot(bird).handUid,uid)
 assert.equal(apply(bird,bot(bird)).winner,0)
})
test('Mnemosyne is ten pairs, Genesis remains distinct',()=>{
 const list=decks[memoryVariant]
 assert.equal(new Set(decks.slice(0,memoryVariant+1).flat()).size,70)
 assert.equal(list.length,20)
 for(const id of list)assert.equal(list.filter(c=>c===id).length,2)
 assert.equal(decks[4].includes(wave),false)
})
for(let i=0;i<memoryVariant;i++)for(const [a,b] of [[i,memoryVariant],[memoryVariant,i]]){
 test('Mnemosyne PvE '+a+' vs '+b,()=>{
  if(i===4)return assert.throws(()=>fullMatch(a,105,b),/Invalid faction pair/)
  let s=fullMatch(a,105,b)
  for(let n=0;s.winner===null&&n<500;n++)s=apply(s,bot(s))
  assert.notEqual(s.winner,null)
 })
}
