// Only test data. All changes to the match go through the public engine.
import {startBattle,dispatch,getLegalActions,project} from '../../../src/modules/battle/index.ts'
import {chooseOpponent} from '../../../src/app/battle/opponent.ts'
import {createCatalog} from '../../../src/shared/contracts/catalog.ts'
import {starterCatalog} from '../../../src/modules/cards/index.ts'
import data from './data.json' with {type:'json'}

const required=new Set([...data.decks.flat(),'VB2-TOKEN-HOUND-PIRATE'])
const shared=Array.from(required,id=>starterCatalog[id]).filter(Boolean)
export const catalog=createCatalog([...data.cards,...shared])
export const positions=data.positions
const cardId=n=>'VB2-'+String(n).padStart(3,'0')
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

export function fullMatch(faction=0,seed=newSeed(),opponent=faction===0?1:0){
 if(faction===opponent||!data.decks[faction]||!data.decks[opponent])throw Error('Invalid faction pair')
 return startBattle(catalog,{matchId:'base01-full',catalogVersion:'base01-test',
  decks:[data.decks[faction],data.decks[opponent]],seed,shuffle:true})
}

export function position(index){
 const {top,prefix}=positions[index]
 const decks=[data.decks[0],data.decks[1]].map((list,i)=>{
  const tail=list.slice(),head=top[i].map(cardId)
  for(const id of head){
   const at=tail.indexOf(id)
   if(at<0)throw Error('Missing '+id)
   tail.splice(at,1)
  }
  return head.concat(tail)
 })
 return run(startBattle(catalog,{matchId:'base01',catalogVersion:'base01-test',decks,seed:15,shuffle:false}),prefix)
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
