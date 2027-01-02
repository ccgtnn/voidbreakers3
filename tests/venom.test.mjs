import test from 'node:test'
import assert from 'node:assert/strict'
import {venomPosition,venomSteps,run,fullMatch,legal,apply,catalog,decks,venomVariant} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
const bot=s=>chooseOpponent(project(s,s.active),legal(s),catalog)
const [dart,bite,cobra]=venomSteps.map(([cmd])=>cmd)
const foe=s=>s.sides[1].board[1]
test('Dart amplifies two contacts and the mist. Cobra hits only the hero',()=>{
 const s=venomPosition(),marked=run(s,dart),cut=run(marked,bite)
 assert.equal(foe(marked).marked,true)
 assert.deepEqual(cut.events.filter(e=>e.kind==='damage').map(e=>e.amount),[2,2])
 const before=project(marked,0),after=project(cut,0)
 const hits=planFeedback(after.events,undefined,{before,after,catalog}).cues.filter(c=>c.kind==='huntShot')
 assert.equal(hits.length,2)
 assert.ok(hits[1].start>hits[0].start)
 const end=run(run(cut,cobra),'end')
 assert.equal(foe(end),null)
 assert.equal(end.sides[1].health,22)
 assert.equal(end.sides[1].board[0].health,1)
 assert.equal(run(end,'end').sides[1].health,22)
})
test('No mark means two points. A ward absorbs just the first hit',()=>{
 const s=venomPosition()
 assert.equal(foe(run(s,bite)).health,4)
 foe(s).ward=true
 const cut=run(run(s,dart),bite)
 assert.equal(foe(cut).health,4)
 assert.equal(foe(cut).ward,false)
})
test('Freeze skips one attack turn. Mark persists without stacking',()=>{
 const s=run(venomPosition(),dart+' end')
 assert.ok(foe(s).frozenUntil)
 assert.ok(!legal(s).some(a=>a.kind==='attack'&&a.source.slot===1))
 const next=run(s,'end')
 assert.equal(foe(next).frozenUntil,0)
 assert.equal(foe(next).marked,true)
 const again=run(next,dart)
 assert.equal(again.events.filter(e=>e.kind==='mark').length,0)
})
test('Bot opens on the big threat and favours a lethal cobra',()=>{
 const s=venomPosition()
 const pick=state=>state.sides[0].hand.find(h=>h.uid===bot(state).handUid)?.cardId
 assert.equal(pick(s),'VB3-VEN-03')
 assert.equal(bot(s).target.slot,1)
 assert.equal(pick(apply(s,bot(s))),'VB3-VEN-04')
 s.sides[1].health=2
 assert.equal(pick(s),'VB3-VEN-01')
 assert.equal(run(apply(s,bot(s)),'end').winner,0)
})
test('Amber Venom is ten pairs. Sand Blades is unchanged',()=>{
 const list=decks[venomVariant]
 assert.equal(new Set(decks.slice(0,venomVariant+1).flat()).size,74)
 assert.equal(list.length,20)
 for(const id of list)assert.equal(list.filter(c=>c===id).length,2)
 assert.ok(decks[5].every(id=>id.startsWith('VB2-')))
})
for(let i=0;i<venomVariant;i++)for(const [a,b] of [[i,venomVariant],[venomVariant,i]]){
 test('Venom PvE '+a+' vs '+b,()=>{
  if(i===5)return assert.throws(()=>fullMatch(a,105,b),/Invalid faction pair/)
  let s=fullMatch(a,105,b)
  for(let n=0;s.winner===null&&n<500;n++)s=apply(s,bot(s))
  assert.notEqual(s.winner,null)
 })
}
