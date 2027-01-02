import test from 'node:test'
import assert from 'node:assert/strict'
import {ashPosition,ashSteps,run,fullMatch,legal,apply,catalog,decks,ashVariant} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'
import {planFeedback} from '../src/modules/battle-view/fx/plan.ts'
import {presentImpact} from '../src/modules/battle-view/fx/impact.ts'
import {ECLIPSE_CONTACT} from '../src/modules/battle-view/fx/eclipse.ts'
const bot=s=>chooseOpponent(project(s,s.active),legal(s),catalog)
const [imp,gate,wave]=ashSteps.map(([cmd])=>cmd)
const ready=()=>run(ashPosition(),imp+' '+gate)
const imps=s=>s.sides[0].board.filter(u=>u?.cardId==='VB3-ASH-01')
function fx(s,next){
 const before=project(s,0),after=project(next,0)
 return planFeedback(after.events,undefined,{before,after,catalog})
}
test('Three imps, three soul trails. Damage lands with the eclipse',()=>{
 const start=run(ashPosition(),imp),s=run(start,gate)
 assert.equal(fx(start,s).cues.filter(c=>c.gate).length,2)
 assert.equal(imps(s).length,3)
 const next=run(s,wave),plan=fx(s,next)
 assert.equal(next.sides[0].health,24)
 assert.equal(next.sides[0].board[5].health,4)
 assert.equal(next.sides[1].board[2].health,2)
 assert.equal(imps(next).length,0)
 assert.equal(plan.cues.filter(c=>c.kind==='soul').length,3)
 let frame
 const impact=presentImpact(project(s,0),project(next,0),plan,false,v=>frame=v)
 impact.tick(ECLIPSE_CONTACT-1)
 assert.equal(frame.fighters[1].health,24)
 impact.tick(ECLIPSE_CONTACT)
 assert.equal(frame.fighters[1].health,18)
})
test('Ward saves an imp. Armour absorbs the first two points',()=>{
 const s=ready()
 imps(s)[0].ward=true
 s.sides[1].armor=2
 const next=run(s,wave)
 assert.equal(imps(next).length,1)
 assert.equal(next.sides[1].health,22)
 assert.equal(fx(s,next).cues.filter(c=>c.kind==='soul').length,2)
})
test('Guard replacements arrive after the wave and never inherit casualties',()=>{
 const s=ready()
 s.sides[0].board[5].health=1
 const next=run(s,wave)
 assert.equal(imps(next).length,2)
 assert.ok(imps(next).every(u=>u.health===1))
 assert.equal(next.sides[1].health,18)
 assert.equal(fx(s,next).cues.filter(c=>c.kind==='soul').length,3)
})
test('The bot sets up the gate, recognises lethal and never casts into a full board',()=>{
 const s=ashPosition()
 const pick=s=>s.sides[0].hand.find(h=>h.uid===bot(s).handUid)?.cardId
 assert.equal(pick(s),gate)
 const finish=ready()
 finish.sides[1].health=6
 assert.equal(pick(finish),wave)
 assert.equal(apply(finish,bot(finish)).winner,0)
 const board=s.sides[0].board
 for(let i=0;i<board.length;i++)if(!board[i])board[i]={...board[5],uid:s.nextUid++}
 assert.notEqual(pick(s),gate)
 assert.equal(run(s,gate).events.filter(e=>e.kind==='summon').length,0)
})
test('Ten pairs and 78 unique cards. Blood Ritual stays separate',()=>{
 const list=decks[ashVariant]
 assert.equal(new Set(decks.slice(0,ashVariant+1).flat()).size,78)
 assert.equal(list.length,20)
 for(const id of list)assert.equal(list.filter(c=>c===id).length,2)
 assert.ok(decks[6].every(id=>id.startsWith('VB2-')))
})
for(let i=0;i<ashVariant;i++)for(const [a,b] of [[i,ashVariant],[ashVariant,i]]){
 test('Ash PvE '+a+' vs '+b,()=>{
  if(i===6)return assert.throws(()=>fullMatch(a,105,b),/Invalid faction pair/)
  let s=fullMatch(a,105,b)
  for(let n=0;s.winner===null&&n<500;n++)s=apply(s,bot(s))
  assert.notEqual(s.winner,null)
 })
}
