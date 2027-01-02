// Only test data. All changes to the match go through the public engine.
import {coin} from '../../../src/shared/contracts/coin.ts'
import {startBattle,dispatch,getLegalActions,project} from '../../../src/modules/battle/index.ts'
import {chooseOpponent} from '../../../src/app/battle/opponent.ts'
import {createCatalog} from '../../../src/shared/contracts/catalog.ts'
import {starterCatalog} from '../../../src/modules/cards/index.ts'
import data from './data.json' with {type:'json'}

import {fanatics,fanaticsDeck} from './fanatics.mjs'
import {tempest,tempestDeck} from './tempest.mjs'
import {mammoths,mammothDeck} from './mammoths.mjs'
import {symbiosis,symDeck} from './symbiosis.mjs'
import {memories,memoryDeck} from './mnemosyne.mjs'
import {venom,venomDeck} from './venom.mjs'
import {ashes,ashDeck} from './eclipse.mjs'
import {pack,packDeck} from './pack.mjs'
export const decks=[...data.decks,fanaticsDeck,tempestDeck,mammothDeck,symDeck,memoryDeck,venomDeck,ashDeck,packDeck]
export const sunVariant=data.decks.length
export const stormVariant=sunVariant+1
export const mammothVariant=stormVariant+1
export const symVariant=mammothVariant+1
export const memoryVariant=symVariant+1
export const venomVariant=memoryVariant+1
export const ashVariant=venomVariant+1
export const packVariant=ashVariant+1
const parentFaction=new Map([[sunVariant,0],[stormVariant,1],[mammothVariant,2],[symVariant,3],[memoryVariant,4],[venomVariant,5],[ashVariant,6],[packVariant,7]])
export const factionOf=i=>parentFaction.get(i)??i
const required=new Set([...data.decks.flat(),'VB2-TOKEN-HOUND-PIRATE'])
const shared=Array.from(required,id=>starterCatalog[id]).filter(Boolean)
export const catalog=createCatalog([coin,...data.cards,...shared,...fanatics,...tempest,...mammoths,...symbiosis,...memories,...venom,...ashes,...pack])
export const positions=data.positions
const cardId=n=>String(n).startsWith('VB3-')?n:'VB2-'+String(n).padStart(3,'0')
export const legal=s=>getLegalActions(catalog,s,s.active)
export function apply(s,command){
 const result=dispatch(catalog,s,command)
 if(!result.ok)throw Error(result.reason)
 return result.state
}
export function match(s,code){
 const [id,slot,t]=code.split(':')
 return legal(s).find(a=>{
  if(id==='end')return a.kind==='end'
  if(id==='hit'){
   if(a.kind!=='attack'||a.source.slot!==Number(slot))return false
  }else if(a.kind!=='play'||a.slot!==(slot?Number(slot):undefined)||
   s.sides[s.active].hand.find(h=>h.uid===a.handUid)?.cardId!==cardId(id))return false
  const v=a.target
  if(!t)return !v
  if(!v||v.side!==(t[0]==='a'?s.active:1-s.active))return false
  if(t[1]==='r')return v.kind==='row'&&v.row===Number(t[2])
  return t[1]==='h'?v.kind==='hero':v.kind==='unit'&&v.slot===Number(t[1])
 })
}
export function run(state,line){
 for(const code of line.split(' ')){
  const action=match(state,code)
  if(!action)throw Error('Illegal replay command '+code)
  state=apply(state,action)
 }
 return state
}
export function newSeed(previous){
 const value=crypto.getRandomValues(new Uint32Array(1))[0]
 return value===previous?(value+1)>>>0:value
}

export function fullMatch(faction=0,seed=newSeed(),opponent=factionOf(faction)===0?1:0,coinOpeningFirst){
 if(factionOf(faction)===factionOf(opponent)||!decks[faction]||!decks[opponent])throw Error('Invalid faction pair')
 return startBattle(catalog,{matchId:'base01-full',catalogVersion:'base01-test',
  decks:[decks[faction],decks[opponent]],seed,shuffle:true,coinOpeningFirst})
}

export function position(index){
 return arranged(positions[index])
}
export function firePosition(){
 const {top,prefix}=positions[0]
 // Draw both copies of Fire Whirl without changing deck composition.
 return arranged({top:[top[0],top[1].map((id,i)=>i===4?34:id)],prefix},'base01-full')
}
export const fireSteps=[['end',400],['42::e4',430],['end',1150],['223:5:ar0',400],['end',1350],['34::er0',460],['end',1200],['end',420],['34::er0',430]]
export function wardPosition(){
 const {top,prefix}=positions[0]
 // Same legal decks, with Polar Night in the second draw position.
 return arranged({top:[top[0],top[1].map((id,i)=>i===1?24:id)],prefix},'base01-full')
}
export function armorPosition(){
 const top=[[13,15,67,71],[69,75,42,41]]
 const prefix='end end end 69:1 end end 75:2 end 13:1 end end end end end'
 return arranged({top,prefix},'base01-full',2)
}
export const armorSteps=[['42::e1',540],['hit:1:eh',1480],['hit:2:eh',1150],['end',1100],['15:2',360],['end',900],['41::eh',1170]]
export function healingPosition(){
 const top=[[67,69,76,62,210,77],[68,41,34,69]]
 const prefix='67:0 end 68:5 end 69:1 end 41::eh end 76:2 end 69:1 end end end end end end'
 return arranged({top,prefix},'base01-full',4)
}
export const healingSteps=[['34::er0',550],['end',1400],['62:5:a1',550],['210',1550],['77:6:ah',1450]]
export function trialPosition(){
 const top=[[67,'VB3-SUN-01','VB3-SUN-02','VB3-SUN-03','VB3-SUN-04'],[68,69]]
 return arranged({top,prefix:'67:0 end 68:5 end end 69:1 end VB3-SUN-01:1 end end VB3-SUN-02:4 end end'},'base01-full',sunVariant)
}
export const trialSteps=[['VB3-SUN-04::ar0',900],['VB3-SUN-03::a1',1850],['hit:1:e1',1550]]
export function stormPosition(){
 const top=[['VB3-AIR-01','VB3-AIR-02','VB3-AIR-03','VB3-AIR-04'],[67,69,76,'VB3-SUN-02']]
 const prefix='end 67:0 end VB3-AIR-01:5:e0 end 69:1 end end 76:5 end VB3-AIR-02:1 end VB3-SUN-02:2 end end end'
 return arranged({top,prefix},'base01-full',stormVariant,sunVariant)
}
export const stormSteps=[['VB3-AIR-03::er0',850],['VB3-AIR-04::er0',2100]]
export function mammothPosition(){
 const top=[['VB3-MAM-02','VB3-MAM-01','VB3-MAM-03','VB3-MAM-04'],[68,69,75,87]]
 const prefix='end 68:4 end end 69:0 end end 75:1 end end end end end end 87:2 end VB3-MAM-02:1 end end end end'
 return arranged({top,prefix},'base01-full',mammothVariant)
}
export const mammothSteps=[['VB3-MAM-01:5',620],['VB3-MAM-03::er0',1560],['VB3-MAM-04::eh',1730]]
function arranged({top,prefix},matchId='base01',player=0,enemy=1){
 const ordered=[decks[player],decks[enemy]].map((list,i)=>{
  const tail=list.slice(),head=top[i].map(cardId)
  for(const id of head){
   const at=tail.indexOf(id)
   if(at<0)throw Error('Missing '+id)
   tail.splice(at,1)
  }
  return head.concat(tail)
 })
 return run(startBattle(catalog,{matchId,catalogVersion:'base01-test',decks:ordered,seed:15,shuffle:false}),prefix)
}

export const isFull=state=>state.matchId==='base01-full'
export const botTurn=state=>isFull(state)&&state.active===1&&state.winner===null

export function botCommand(state){
 if(!botTurn(state))throw Error('Opponent is not active')
 const command=chooseOpponent(project(state,1),legal(state),catalog)
 if(!command)throw Error('No opponent command')
 return command
}

// BattleArena expects the human at side 0. Flip presentation only.
// Resolve back by identity so an old input cannot become a new command.
export function facing(state){
 if(isFull(state)){
  const actions=state.active===0&&state.winner===null?legal(state):[]
  return {view:project(state,0),legal:actions,original:a=>actions.includes(a)?a:undefined}
 }
 const side=state.active
 const relative=x=>x===0||x===1?x^side:x
 function orient(a){
  const item={...a,side:relative(a.side)}
  for(const key of ['source','target'])if(a[key])item[key]={...a[key],side:relative(a[key].side)}
  if('winner' in a)item.winner=relative(a.winner)
  return item
 }
 const v=project(state,side)
 const view={...v,viewer:0,active:0,winner:relative(v.winner),
  fighters:[v.fighters[side],v.fighters[1-side]],events:v.events.map(orient)}
 const commands=new Map(legal(state).map(a=>[orient(a),a]))
 return {view,legal:[...commands.keys()],original:a=>commands.get(a)}
}


// Recreate the tested normal PvE line without displaying preparation turns.
export function huntPosition(){
 let state=fullMatch(7,46,4)
 for(let i=0;i<3;i++){
  state=run(state,'end')
  while(botTurn(state))state=apply(state,botCommand(state))
 }
 return state
}

// Reuse the seed-46 normal PvE deal from FX-01. Prepare a genuine
// surviving exchange using existing legal plays and the same opponent.
export function meleePosition(){
 let state=fullMatch(7,46,4)
 for(const line of ['end','237:0 end','075:1 end']){
  state=run(state,line)
  while(botTurn(state))state=apply(state,botCommand(state))
 }
 return state
}
export const meleeLine='hit:1:e0'

export const deathPosition=()=>run(meleePosition(),'220::e1')
export const deathLine='hit:1:e1'

// College against Free Legions, seed 46. The earlier legal magic bolt removes
// the middle pirate, not the whole row. The bot played every preparation turn.
export function frostPosition(){
 let state=fullMatch(1,46,2)
 for(let i=0;i<4;i++){
  state=run(state,'end')
  while(botTurn(state))state=apply(state,botCommand(state))
 }
 return run(state,'041::e5')
}
export const frostLine='24::er1'

export function buffPosition(){
 const top=[[67,129,131,135],[68,69]]
 const prefix='67:1 end 68:5 end 129:4 end 69:1 end '+ 'end end '.repeat(4).trim()
 return arranged({top,prefix},'base01-full',3)
}
export const buffSteps=[['131:2:a1',650],['135',1950],['end',1300],['hit:1:e1',450],['hit:5:e1',1350],['34::er0',1350]]

export function symPosition(){
 const top=[['VB3-SYM-01','VB3-SYM-04','VB3-SYM-03','VB3-SYM-02'],[68,87]]
 const prefix='end 68:5 end end end VB3-SYM-01:1 end end end end end end'
 return arranged({top,prefix},'base01-full',symVariant)
}
export const symSteps=[['VB3-SYM-04::a1',650],['end',1300],['87:1',500],['end',1050],['VB3-SYM-03::a1',1250],['hit:1:e1',1350]]

export function memoryPosition(){
 const top=[['VB3-MNE-02','VB3-MNE-03','VB3-MNE-04','VB3-MNE-01'],[69,75,87]]
 const prefix='end end end 69:0 end VB3-MNE-02:0 end 75:2 end end end VB3-MNE-03:1 end end end 87:1 end'
 return arranged({top,prefix},'base01-full',memoryVariant)
}
export const memorySteps=[['VB3-MNE-04',1200],['hit:0:e1',2450],['hit:1:e1',1650]]

export function venomPosition(){
 const top=[['VB3-VEN-02','VB3-VEN-03','VB3-VEN-04','VB3-VEN-01'],[67,69,85]]
 const prefix='end 67:0 end end 69:2 end end end end end VB3-VEN-02:4 end 85:1 end'
 return arranged({top,prefix},'base01-full',venomVariant,0)
}
export const venomSteps=[['VB3-VEN-03::e1',750],['VB3-VEN-04::e1',1600],['VB3-VEN-01:5',1550],['end',1350]]

export function ashPosition(){
 const top=[['VB3-ASH-03','VB3-ASH-01','VB3-ASH-02','VB3-ASH-04'],[67,69,76]]
 const prefix='end 67:0 end end 69:1 end end 76:2 end end end VB3-ASH-03:5 end end end end'
 return arranged({top,prefix},'base01-full',ashVariant,0)
}
export const ashSteps=[['VB3-ASH-01:1',650],['VB3-ASH-02',1320],['VB3-ASH-04',1750]]

export function packPosition(){
 const top=[['VB3-PACK-04','VB3-PACK-03','VB3-PACK-02','VB3-PACK-01'],[68,75]]
 const prefix='end end end end end 75:1 end VB3-PACK-04:5 end 68:0 end'
 return arranged({top,prefix},'base01-full',packVariant,1)
}
export const packSteps=[['VB3-PACK-03',720],['VB3-PACK-02:4',1510],['hit:0:e0',1850],['end',1450]]
