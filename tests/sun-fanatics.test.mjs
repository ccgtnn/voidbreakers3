import test from 'node:test'
import assert from 'node:assert/strict'
import {trialPosition,trialSteps,run,fullMatch,legal,apply,catalog,decks,sunVariant} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'

test('Solar trial hits only the chosen row, shield absorbs the price, protection restores it',()=>{
 let s=trialPosition()
 const [trial,protect,attack]=trialSteps
 const rear=s.sides[0].board[4]
 const replies=legal(run(s,'end')).filter(a=>a.kind==='attack')
 assert.ok(replies.length&&replies.every(a=>a.target.side===0&&a.target.slot===4))
 s=run(s,trial[0])
 assert.deepEqual(s.events.map(e=>e.kind),['play','damage','wardBreak','buff','buff'])
 assert.deepEqual(s.sides[0].board[4],rear)
 const stats=s=>s.sides[0].board.slice(0,2).map(u=>[u.attack,u.health,u.ward])
 assert.deepEqual(stats(s),[[3,2,false],[5,1,false]])
 s=run(s,protect[0])
 assert.deepEqual(stats(s)[1],[5,3,true])
 s=run(s,attack[0])
 assert.equal(s.sides[1].board[1],null)
 assert.deepEqual(stats(s)[1],[5,3,false])
})
test('Trial cannot promote a dead fighter and AI avoids a fatal or empty row',()=>{
 const s=trialPosition()
 s.sides[0].board[1].ward=false
 s.sides[0].board[0].health=1
 const plays=legal(s).filter(a=>a.kind==='end'||a.target?.kind==='row'&&s.sides[0].hand.find(h=>h.uid===a.handUid)?.cardId==='VB3-SUN-04')
 assert.equal(chooseOpponent(project(s,0),plays,catalog).target.row,1)
 assert.equal(chooseOpponent(project(s,0),plays.filter(a=>a.target?.row!==1),catalog).kind,'end')
 const after=run(s,trialSteps[0][0])
 assert.equal(after.events.filter(e=>e.kind==='buff').length,0)
 assert.equal(after.sides[0].board[1],null)
})
test('Alternate list is a 20-card Sun deck with no faction mirrors',()=>{
 assert.equal(decks[sunVariant].length,20)
 assert.equal(new Set(decks[sunVariant]).size,10)
 assert.equal(new Set(decks.slice(0,sunVariant+1).flat()).size,54)
 assert.throws(()=>fullMatch(0,1,sunVariant))
 assert.throws(()=>fullMatch(sunVariant,1,0))
})
for(let i=1;i<=7;i++)for(const [a,b] of [[i,sunVariant],[sunVariant,i]]){
 test('Fanatics PvE '+a+' vs '+b,()=>{
  let s=fullMatch(a,71,b)
  for(let turn=0;s.winner===null&&turn<500;turn++)
   s=apply(s,chooseOpponent(project(s,s.active),legal(s),catalog))
  assert.notEqual(s.winner,null)
 })
}
