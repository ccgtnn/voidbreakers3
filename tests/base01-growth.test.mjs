import test from 'node:test'
import assert from 'node:assert/strict'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {project,startBattle} from '../src/modules/battle/index.ts'
import {eventFeedback} from '../src/modules/battle-view/eventFeedback.ts'
import {catalog,legal,run,match} from './fixtures/base01/scene.mjs'
import data from './fixtures/base01/data.json' with {type:'json'}

const spore='VB2-TOKEN-SPORE'
const eater=catalog['VB2-228']
const deck=['129','131','134','135','228','067','068','075','076','237'].flatMap(n=>['VB2-'+n,'VB2-'+n])
function setup(){
 return startBattle(catalog,{matchId:'growth',catalogVersion:'base01-test',seed:15,shuffle:false,
  decks:[['VB2-134','VB2-228','VB2-135','VB2-131',...deck],deck]})
}
// Both players pass to turn four, then the queen produces two spores.
function choice(){
 return run(setup(),'end end end end end end 134:4 end end')
}
test('Growth: exact deck, token references and deploy restrictions',()=>{
 assert.deepEqual(data.decks[3],deck)
 assert.throws(()=>createCatalog([eater]),/unknown token/)
 assert.throws(()=>createCatalog([eater,{...catalog[spore],token:undefined}]),/unknown token/)
 const effect=eater.abilities[0].effect
 for(const bad of [{attack:-1},{health:1.5},{cardId:''}]){
  assert.throws(()=>createCatalog([catalog[spore],{...eater,abilities:[{on:'deploy',effect:{...effect,...bad}}]}]))
 }
 assert.throws(()=>createCatalog([catalog[spore],{...eater,aim:'allyUnit'}]),/untargeted/)
 assert.throws(()=>createCatalog([catalog[spore],{...eater,abilities:[{on:'death',effect}]}]),/deploy/)
})

test('Growth: attack, buff the swarm or consume two living spores across rows',()=>{
 const s=choice(),board=s.sides[0].board
 assert.ok(match(s,'hit:0:eh'))
 assert.deepEqual(run(s,'135').sides[0].board.filter(Boolean).map(u=>u.attack),[3,3,4])
 const consumed=run(s,'228:7')
 const body=consumed.sides[0].board[7]
 assert.deepEqual([body.attack,body.health,body.maxHealth],[7,8,8])
 assert.deepEqual(consumed.events.map(e=>e.kind),['play','summon','buff','death','death'])
 const boosted=run(s,'131:2:a0')
 assert.equal(boosted.sides[0].board[0].attack,2)
 assert.equal(boosted.sides[0].board[2].attack,2)
 assert.equal(match(s,'131:2:a2'),undefined)
 board[5]=board[1];board[1]=null
 Object.assign(board[5],{attack:3,health:3,maxHealth:3,ward:true})
 function place(side,slot,cardId,health=1){
  s.sides[side].board[slot]={...board[0],cardId,uid:s.nextUid++,health}
 }
 place(1,0,spore)
 place(0,2,'VB2-TOKEN-HOUND-PIRATE')
 place(0,3,'VB2-TOKEN-IMPERIAL-SOLDIER')
 place(0,6,spore,0)
 const after=run(s,'228:7')
 assert.deepEqual(after,run(s,'228:7'))
 const [own,enemy]=after.sides
 assert.deepEqual(enemy.board,s.sides[1].board)
 assert.deepEqual(own.board.slice(2,5),board.slice(2,5))
 const u=own.board[7]
 assert.deepEqual([u.attack,u.health,u.maxHealth],[7,8,8])
 assert.deepEqual(after.events.map(e=>e.kind),['play','summon','buff','death','death','death'])
 assert.deepEqual(after.events.slice(3).map(e=>e.target.uid),[0,5,6].map(i=>board[i].uid))
 for(const viewer of [0,1]){
  const view=project(after,viewer)
  assert.deepEqual(view.events,after.events)
  const {log}=eventFeedback(view.events,catalog)
  assert.equal(log.filter(line=>line==='Погиб: Спора').length,3)
  assert.equal(log.filter(line=>line.includes('Усиление')).length,1)
 }
})
test('Growth: no spores, no pollination target, seven spores, full field and partial queen summon',()=>{
 const empty=run(setup(),'end end end end end end')
 const plain=run(empty,'228:0')
 const unit=plain.sides[0].board[0]
 assert.deepEqual([unit.attack,unit.health,unit.maxHealth],[3,4,4])
 assert.deepEqual(plain.events.map(e=>e.kind),['play','summon'])
 assert.equal(run(empty,'131:0').sides[0].board[0].attack,2)
 const s=choice(),board=s.sides[0].board
 for(const i of [2,3,5,6])board[i]={...board[0],uid:s.nextUid++}
 const partial=run(s,'end')
 assert.deepEqual(partial.events.filter(e=>e.kind==='summon').map(e=>e.target.slot),[7])
 const full=run(partial,'end')
 assert.equal(legal(full).some(a=>a.kind==='play'&&a.handUid===full.sides[0].hand.find(h=>h.cardId===eater.id).uid),false)
 board[4]={...board[0],uid:s.nextUid++}
 const big=run(s,'228:7')
 const u=big.sides[0].board[7]
 assert.deepEqual([u.attack,u.health,u.maxHealth],[17,18,18])
 assert.equal(big.events.filter(e=>e.kind==='death').length,7)
})
test('Growth: mushroom death summons one spore',()=>{
 const s=run(setup(),'end 129:4 end 129:0 end hit:4:e0')
 assert.deepEqual(s.sides.map((f,side)=>f.board[side===0?0:4]?.cardId),[spore,spore])
 assert.equal(s.events.filter(e=>e.kind==='summon').length,2)
})
