import test from 'node:test'
import assert from 'node:assert/strict'
import {packPosition,packSteps,run,fullMatch,legal,apply,catalog,decks,packVariant,factionOf} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
const bot=s=>chooseOpponent(project(s,s.active),legal(s),catalog)
const [pair,tamer,hit]=packSteps.map(([cmd])=>cmd)
const stats=s=>s.sides[0].board.filter(Boolean).map(u=>[u.attack,u.health])
function fx(s,next){
 const before=project(s,0),after=project(next,0)
 return planFeedback(after.events,undefined,{before,after,catalog})
}
test('Twin lynxes rush units, tamer strengthens the animals, alpha excludes itself',()=>{
 const s=packPosition(),twins=run(s,pair)
 assert.equal(fx(s,twins).cues.filter(c=>c.pack&&c.kind==='summon').length,2)
 const attacks=legal(twins).filter(c=>c.kind==='attack'&&c.source.slot<2)
 assert.ok(attacks.length&&attacks.every(a=>a.target.kind==='unit'))
 const ready=run(twins,tamer)
 assert.equal(fx(twins,ready).cues.filter(c=>c.kind==='packCall').length,3)
 assert.deepEqual(stats(ready),[[2,3],[2,3],[2,2],[5,5]])
 const pounce=run(ready,hit)
 assert.equal(fx(ready,pounce).cues.filter(c=>c.kind==='claws').length,1)
 const end=run(pounce,'end')
 assert.equal(fx(pounce,end).cues.filter(c=>c.kind==='howl').length,1)
 assert.deepEqual(stats(end),[[3,2],[3,3],[2,2],[5,5]])
 assert.deepEqual(stats(run(end,'end')),stats(end))
})
test('Only beast cards receive the pack bonus. One free slot gives one lynx',()=>{
 for(const id of ['067','076','085'])assert.equal(catalog['VB2-'+id].beast,true)
 assert.equal(catalog['VB2-071'].beast,undefined)
 const s=packPosition(),board=s.sides[0].board
 for(let i=0;i<7;i++)if(!board[i])board[i]={...board[5],uid:s.nextUid++}
 const one=run(s,pair)
 assert.equal(one.events.filter(e=>e.kind==='summon').length,1)
 assert.equal(run(one,pair).events.filter(e=>e.kind==='summon').length,0)
})
test('Bot plays the pair before the tamer and reserves her slot',()=>{
 let s=packPosition()
 for(const id of [pair,tamer.split(':')[0]]){
  const cmd=bot(s)
  assert.equal(s.sides[0].hand.find(h=>h.uid===cmd.handUid)?.cardId,id)
  s=apply(s,cmd)
 }
})
test('Eight factions have two decks each, with 82 cards and original trophy deck intact',()=>{
 assert.equal(new Set(decks.flat()).size,82)
 assert.deepEqual(Array.from({length:8},(_,i)=>decks.filter((_,j)=>factionOf(j)===i).length),Array(8).fill(2))
 assert.ok(decks.every(d=>d.length===20))
 assert.ok(decks[7].every(id=>id.startsWith('VB2-')))
})
for(let i=0;i<packVariant;i++)for(const [a,b] of [[i,packVariant],[packVariant,i]]){
 test('Pack PvE '+a+' vs '+b,()=>{
  if(i===7)return assert.throws(()=>fullMatch(a,105,b),/Invalid faction pair/)
  let s=fullMatch(a,105,b)
  for(let n=0;s.winner===null&&n<500;n++)s=apply(s,bot(s))
  assert.notEqual(s.winner,null)
 })
}
