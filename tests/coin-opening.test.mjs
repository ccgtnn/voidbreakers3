import test from 'node:test'
import assert from 'node:assert/strict'
import {coin} from '../src/shared/contracts/coin.ts'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {startBattle,dispatch,project,getLegalActions} from '../src/modules/battle/index.ts'
const spell={...coin,id:'spend',cost:2,effect:{kind:'armor',scope:'ownHero',amount:1}}
const c=createCatalog([coin,spell])
const deck=Array(20).fill(spell.id)
const setup={matchId:'coin',catalogVersion:'test',decks:[deck,deck],seed:1,coinOpeningFirst:0}
const step=(s,id)=>{
 const a=getLegalActions(c,s,s.active).find(x=>id?x.kind==='play'&&s.sides[s.active].hand.find(h=>h.uid===x.handUid)?.cardId===id:x.kind==='end')
 const r=dispatch(c,s,a)
 assert.ok(r.ok)
 return r.state
}
for(const first of [0,1])test('Opening, privacy, spending, growth and replay / first '+first,()=>{
 const config={...setup,coinOpeningFirst:first}
 const start=startBattle(c,config)
 assert.deepEqual(start,startBattle(c,config))
 assert.equal(start.active,first)
 assert.equal(start.sides[first].hand.length,3)
 assert.equal(start.sides[first].mana,1)
 assert.deepEqual(start.sides.map(f=>f.deck.length),[17,17])
 assert.ok(!JSON.stringify(project(start,first)).includes(coin.id))
 const s=step(start),second=1-first
 assert.equal(s.sides[second].hand.length,5)
 assert.equal(s.sides[second].deck.length,16)
 assert.equal(s.sides[second].mana,1)
 const paid=step(s,coin.id)
 assert.equal(paid.playedThisTurn,true)
 assert.equal(paid.sides[second].mana,2)
 assert.equal(paid.sides[second].maxMana,1)
 assert.ok(!paid.sides[second].hand.some(h=>h.cardId===coin.id))
 assert.equal(step(paid,spell.id).sides[second].mana,0)
 assert.equal(step(paid).sides[second].mana,1)
 const saved=step(step(s)),later=step(saved,coin.id)
 assert.equal(later.sides[second].mana,3)
 assert.equal(step(step(later,spell.id)).sides[second].mana,1)
 assert.equal(step(step(later)).sides[second].maxMana,3)
})
test('Coin is not a deck card, and invalid or incomplete setups fail closed',()=>{
 for(const options of [{coinOpeningFirst:2},{rules:{handLimit:4}},{decks:[deck,[coin.id,...deck]]}]){
  assert.throws(()=>startBattle(c,{...setup,...options}))
 }
 assert.throws(()=>startBattle(createCatalog([spell]),setup))
 assert.throws(()=>createCatalog([{...coin,aim:'enemyHero'}]))
 assert.equal(startBattle(c,{...setup,coinOpeningFirst:undefined}).sides[0].hand.length,4)
})
