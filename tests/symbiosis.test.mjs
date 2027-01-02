import test from 'node:test'
import assert from 'node:assert/strict'
import {symPosition,symSteps,run,fullMatch,legal,apply,catalog,decks,symVariant} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'
const bot=s=>chooseOpponent(project(s,s.active),legal(s),catalog)
const [shell,end,titan,,claw,hit]=symSteps.map(([cmd])=>cmd)
const stats=s=>{
 const u=s.sides[0].board[1]
 return [u.attack,u.health,u.ward]
}
test('Cocoon replaces itself. Only own upkeep grows the host. Ward absorbs retaliation',()=>{
 const start=symPosition(),safe=run(start,shell)
 assert.equal(safe.sides[0].hand.length,start.sides[0].hand.length)
 const enemy=run(safe,end)
 assert.deepEqual(stats(enemy),[4,6,true])
 const ready=run(run(enemy,titan),end)
 assert.deepEqual(stats(ready),[5,7,true])
 const result=run(run(ready,claw),hit)
 assert.deepEqual(stats(result),[7,8,false])
 assert.equal(result.sides[1].board[1],null)
})
test('Forest titan can rush a unit, never the hero on entry, then gains +2/+2',()=>{
 const s=run(symPosition(),'end end VB3-SYM-02:2')
 const attacks=legal(s).filter(a=>a.kind==='attack'&&a.source.slot===2)
 assert.ok(attacks.length&&attacks.every(a=>a.target.kind==='unit'))
 const u=run(s,'end end').sides[0].board[2]
 assert.deepEqual([u.attack,u.health],[8,9])
})
test('Bot finds lethal mutation and protects a growing host before trading',()=>{
 const s=symPosition()
 const chosen=bot(s)
 assert.equal(chosen.handUid,s.sides[0].hand.find(c=>c.cardId==='VB3-SYM-04').uid)
 s.sides[1].health=6
 const buff=apply(s,bot(s))
 assert.equal(apply(buff,bot(buff)).winner,0)
})
test('Symbiosis keeps ten pairs and the original faction restriction',()=>{
 const list=decks[symVariant]
 assert.equal(new Set(decks.slice(0,symVariant+1).flat()).size,66)
 assert.equal(list.length,20)
 assert.equal(new Set(list).size,10)
 for(const id of list)assert.equal(list.filter(c=>c===id).length,2)
})
for(let i=0;i<symVariant;i++)for(const [a,b] of [[i,symVariant],[symVariant,i]]){
 test('Symbiosis PvE '+a+' vs '+b,()=>{
  if(i===3)return assert.throws(()=>fullMatch(a,105,b),/Invalid faction pair/)
  let s=fullMatch(a,105,b)
  for(let n=0;s.winner===null&&n<500;n++)s=apply(s,bot(s))
  assert.notEqual(s.winner,null)
 })
}
