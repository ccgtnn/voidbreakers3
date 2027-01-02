import assert from 'node:assert/strict'
import test from 'node:test'
import {apply,botCommand,fullMatch,run,facing,decks} from './fixtures/base01/scene.mjs'
import {coin} from '../src/shared/contracts/coin.ts'

test('Second-player bot spends Coin on a 3/3 Dancer and starts a series',()=>{
 const s=run(fullMatch(0,3,5,0),'end')
 assert.equal(facing(s).legal.length,0)
 const combo=apply(s,botCommand(s))
 assert.equal(combo.events[0].cardId,coin.id)
 const played=apply(combo,botCommand(combo))
 const u=played.sides[1].board.find(Boolean)
 assert.deepEqual([u.cardId,u.attack,u.health],['VB2-143',3,3])
})
test('Bot saves Coin when there is no payoff this turn',()=>{
 const s=run(fullMatch(0,27,5,0),'end')
 assert.ok(s.sides[1].hand.some(h=>h.cardId===coin.id))
 assert.equal(botCommand(s).kind,'end')
})
test('Human second, both first turns and replay with original 20-card decks',()=>{
 assert.ok(decks.every(d=>d.length===20&&!d.includes(coin.id)))
 function replay(){
  let s=fullMatch(5,4,0,1)
  assert.equal(facing(s).view.hand.length,4)
  while(s.active===1)s=apply(s,botCommand(s))
  assert.equal(facing(s).view.hand.length,5)
  return run(s,'VB3-COIN 143:1')
 }
 const result=replay()
 assert.deepEqual(replay(),result)
 assert.equal(result.sides[0].board[1].attack,3)
 assert.equal(result.sides[0].mana,0)
})
