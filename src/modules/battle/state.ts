import { DEFAULT_RULES } from '../../shared/contracts/battle.ts'
import type { BattleEvent, BattleRules, BattleSetup, HandCard, Side, UnitView, Winner } from '../../shared/contracts/battle.ts'
import type { CardId, Catalog } from '../../shared/contracts/cards.ts'
type Mutable<T> = { -readonly [K in keyof T]: T[K] }
export type Unit = Mutable<UnitView> & { markedDeathDrawTurn?:number }
export interface Fighter {
  health:number; maxHealth:number; armor:number; mana:number; maxMana:number; turns:number; fatigue:number
  deck:CardId[]; hand:HandCard[]; board:(Unit|null)[]
}
export interface BattleState {
  playedThisTurn:boolean
  matchId:string; catalogVersion:string; rules:BattleRules; seed:number; nextUid:number
  revision:number; turn:number; active:Side; winner:Winner|null
  sides:[Fighter,Fighter]; events:BattleEvent[]
}
const bounded = (x:number,min:number,max:number)=>Number.isSafeInteger(x)&&x>=min&&x<=max
export function validateSetup(c:Catalog,config:BattleSetup):BattleRules{
  if(!config.matchId?.trim()||!config.catalogVersion?.trim()||!bounded(config.seed,0,0xffffffff))throw Error('Invalid match identity / seed')
  if(!Array.isArray(config.decks)||config.decks.length!==2||config.decks.some(d=>!Array.isArray(d)||d.length===0||d.length>100||d.some(id=>!Object.hasOwn(c,id)||!c[id]||(c[id]?.kind==='unit'&&c[id].token))))throw Error('Invalid decks')
  const rules:BattleRules={...DEFAULT_RULES,...config.rules,version:'vb3-core-v1'}
  if(!bounded(rules.heroHealth,1,1000)||!bounded(rules.openingHand,0,10)||!bounded(rules.maxMana,1,10)||!bounded(rules.handLimit,1,10)||rules.openingHand>rules.handLimit)throw Error('Invalid battle rules')
  return rules
}
export function fresh(deck:readonly CardId[],health:number):Fighter{
  return {health,maxHealth:health,armor:0,mana:0,maxMana:0,turns:0,fatigue:0,deck:[...deck],hand:[],board:Array.from({length:8},()=>null)}
}
