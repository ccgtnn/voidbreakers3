import test from 'node:test'
import assert from 'node:assert/strict'
import {fullMatch,legal,apply,catalog} from './fixtures/base01/scene.mjs'
import {project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'

const bot=s=>chooseOpponent(project(s,s.active),legal(s),catalog)
function setup(mana,...ids){
 const s=fullMatch(5,1,0),us=s.sides[0]
 us.mana=us.maxMana=mana
 us.hand=ids.map(id=>({cardId:'VB2-'+id,uid:s.nextUid++}))
 return s
}
function choice(s){
 const cmd=bot(s)
 return s.sides[s.active].hand.find(h=>h.uid===cmd.handUid)?.cardId
}

test('Mirage as second player opens with a medic and deploys a 3/3 dancer',()=>{
 let s=fullMatch(0,1,5)
 while(s.turn<6)s=apply(s,s.active?bot(s):legal(s).find(a=>a.kind==='end'))
 while(bot(s).kind==='attack')s=apply(s,bot(s))
 assert.equal(choice(s),'VB2-068')
 s=apply(s,bot(s))
 assert.equal(choice(s),'VB2-143')
 const dancer=apply(s,bot(s)).sides[1].board.find(u=>u?.cardId==='VB2-143')
 assert.deepEqual([dancer.attack,dancer.health],[3,3])
})
test('Merchant draws two after a cheap opener',()=>{
 let s=setup(4,'145','067')
 assert.equal(choice(s),'VB2-067')
 s=apply(s,bot(s))
 assert.equal(apply(s,bot(s)).sides[0].hand.length,2)
})
test('Phase slash uses the combo but takes immediate lethal first',()=>{
 const s=setup(3,'146','068')
 assert.equal(choice(s),'VB2-068')
 const next=apply(s,bot(s))
 assert.equal(apply(next,bot(next)).sides[1].health,20)
 s.sides[1].health=1
 assert.equal(apply(s,bot(s)).winner,0)
})
test('Reserve mana and the last unit slot, never restart an active combo',()=>{
 const s=setup(2,'143','068')
 assert.equal(choice(s),'VB2-143')
 s.sides[0].mana=s.sides[0].maxMana=3
 s.playedThisTurn=true
 assert.equal(choice(s),'VB2-143')
 s.playedThisTurn=false
 const sample=setup(1,'067')
 const unit=apply(sample,bot(sample)).sides[0].board.find(Boolean)
 for(let i=0;i<s.sides[0].board.length-1;i++)s.sides[0].board[i]={...unit,uid:s.nextUid++,canAttack:false,attack:0}
 assert.equal(choice(s),'VB2-143')
})
