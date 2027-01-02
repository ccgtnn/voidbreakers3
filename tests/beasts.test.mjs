import test from 'node:test'
import assert from 'node:assert/strict'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {startBattle,dispatch,getLegalActions} from '../src/modules/battle/index.ts'
const unit={kind:'unit',id:'ally',name:'ally',artId:'ally',text:'',faction:'fixture',rarity:'common',cost:0,attack:1,health:1,abilities:[]}
const beast={...unit,id:'cub',beast:true}
const buff={kind:'buffStats',scope:'otherBeasts',attack:1,health:1}
const alpha={...beast,id:'alpha',abilities:[{on:'deploy',effect:buff}]}
test('Only units can be beasts and only unit buffs can target the rest of a pack',()=>{
 for(const card of [{...unit,beast:'yes'},{...beast,kind:'spell',effect:{kind:'draw',count:1}},
  {...unit,kind:'spell',effect:buff},{...unit,abilities:[{on:'deploy',effect:{kind:'damage',scope:'otherBeasts',amount:2}}]}])
  assert.throws(()=>createCatalog([card]))
})
test('The pack excludes the source, non-beasts and opposing beasts',()=>{
 const c=createCatalog([unit,beast,alpha]),d=['cub','ally','alpha',...Array(8).fill('cub')]
 let s=startBattle(c,{decks:[d,d],seed:2,shuffle:false,matchId:'pack',catalogVersion:'test'})
 for(const i of [0,1,null,0,null,2]){
  const cmd=getLegalActions(c,s,s.active).find(a=>i===null?a.kind==='end':a.kind==='play'&&a.slot===i&&a.handUid===s.sides[s.active].hand[0].uid)
  const r=dispatch(c,s,cmd)
  assert.ok(r.ok);s=r.state
 }
 assert.deepEqual(s.sides[0].board.slice(0,3).map(u=>u.attack),[2,1,1])
 assert.equal(s.sides[1].board[0].attack,1)
})
