import test from 'node:test'
import assert from 'node:assert/strict'
import {stormPosition,fullMatch,apply,run,legal,catalog,botCommand} from './fixtures/base01/scene.mjs'
import {chooseOpponent} from '../src/app/battle/opponent.ts'
import {project} from '../src/modules/battle/index.ts'

const bot=s=>chooseOpponent(project(s,s.active),legal(s),catalog)
function position(mana,...cards){
 const s=stormPosition(),us=s.sides[0]
 us.mana=us.maxMana=mana
 us.hand=cards.map(cardId=>({cardId,uid:s.nextUid++}))
 us.board.fill(null)
 return s
}
test('College sees two-spell lethal through taunt and counts armor',()=>{
 const s=position(6,'VB2-042','VB2-041')
 s.sides[1].health=8
 s.sides[1].armor=1
 const first=bot(s)
 assert.equal(first.target.kind,'hero')
 const next=apply(s,first)
 assert.equal(apply(next,bot(next)).winner,0)
 s.sides[1].armor=2
 assert.equal(bot(s).target.kind,'unit')
 s.sides[1].armor=1
 s.sides[0].mana=5
 assert.equal(bot(s).target.kind,'unit')
})
test('A ready attacker only contributes lethal if the hero is a legal target',()=>{
 const s=position(2,'VB2-041')
 s.sides[0].board[1]=stormPosition().sides[0].board[1]
 s.sides[1].health=6
 assert.equal(bot(s).target.kind,'unit')
 s.sides[1].board.fill(null,1,3)
 const next=apply(s,bot(s))
 assert.equal(apply(next,bot(next)).winner,0)
})
test('Choose a populated rear row, skip wasted freeze and avoid blasting a ward',()=>{
 const s=position(3,'VB2-034')
 const enemy=s.sides[1].board
 enemy.fill(null,0,4)
 assert.equal(bot(s).target.row,1)
 enemy[5].frozenUntil=2
 s.sides[0].hand[0].cardId='VB2-024'
 assert.equal(bot(s).kind,'end')
 enemy[5].ward=true
 s.sides[0].hand[0].cardId='VB2-041'
 assert.equal(bot(s).target.kind,'hero')
})
test('Hold thunder for wounds, but take a one-health kill',()=>{
 const s=position(3,'VB3-AIR-04')
 s.sides[1].board.fill(null,0,4)
 assert.equal(bot(s).kind,'end')
 s.sides[1].board[5].health=1
 assert.equal(bot(s).target.row,1)
})
test('Real PvE deal 53: courier wounds crab and thunder finishes it for five mana',()=>{
 let s=fullMatch(5,53,9,0)
 while(s.turn<9)s=s.active?apply(s,botCommand(s)):run(s,'end')
 s=run(s,'76:0 end')
 for(const [id,health] of [['VB3-AIR-01',3],['VB3-AIR-04',0]]){
  const a=botCommand(s)
  assert.equal(s.sides[1].hand.find(h=>h.uid===a.handUid).cardId,id)
  s=apply(s,a)
  assert.equal(s.sides[0].board[0]?.health??0,health)
 }
 assert.equal(s.sides[1].mana,0)
})
