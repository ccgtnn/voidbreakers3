import { coveringSlot, other, rowOf, SLOTS } from '../../shared/contracts/battle.ts'
import type { CharacterTarget, Side, Slot, Target, UnitTarget } from '../../shared/contracts/battle.ts'
import type { Aim, Catalog } from '../../shared/contracts/cards.ts'
import type { BattleState, Unit } from './state.ts'
export const hero=(side:Side):CharacterTarget=>({kind:'hero',side})
export const unitRef=(side:Side,slot:Slot,u:Unit):UnitTarget=>({kind:'unit',side,slot,uid:u.uid})
export function unitAt(b:BattleState,t:Target|undefined):Unit|undefined{
  if(t?.kind!=='unit')return
  const u=b.sides[t.side]?.board[t.slot]
  return u?.uid===t.uid?u:undefined
}
export function sameTarget(a:Target|undefined,b:Target|undefined):boolean{
  if(!a||!b)return a===b
  return a.kind===b.kind&&a.side===b.side&&(a.kind==='hero'||a.kind==='unit'&&b.kind==='unit'&&a.slot===b.slot&&a.uid===b.uid||a.kind==='row'&&b.kind==='row'&&a.row===b.row)
}
export function units(b:BattleState,side:Side):UnitTarget[]{
  return SLOTS.flatMap(slot=>{const u=b.sides[side].board[slot];return u&&u.health>0?[unitRef(side,slot,u)]:[]})
}
export const vacant=(b:BattleState,side:Side)=>SLOTS.filter(slot=>b.sides[side].board[slot]===null)
// The visible front row is 0–3 for side 0 and 4–7 for side 1.
export function autoSummonSlot(b:BattleState,side:Side):Slot|undefined{
  const free=vacant(b,side)
  const front=side===0?0:1
  return free.find(slot=>rowOf(slot)===front)??free[0]
}
export function aims(b:BattleState,side:Side,aim:Aim):Target[]{
  const enemy=other(side)
  if(aim==='markedEnemyUnit')return units(b,enemy).filter(t=>unitAt(b,t)!.marked)
  if(aim==='fullHealthEnemyUnit')return units(b,enemy).filter(t=>{
    const u=unitAt(b,t)!
    return u.health===u.maxHealth
  })
  if(aim==='enemyRow'||aim==='allyRow')return ([0,1] as const).map(row=>({kind:'row',side:aim==='enemyRow'?enemy:side,row}))
  const sides:Side[]=aim.startsWith('any')?[side,enemy]:[aim.startsWith('ally')?side:enemy]
  return sides.flatMap(s=>[...units(b,s),...(aim.endsWith('Character')?[hero(s)]:[])])
}
export function attackTargets(c:Catalog,b:BattleState,side:Side,source:UnitTarget):CharacterTarget[]{
  const u=unitAt(b,source)
  if(!u||source.side!==side||!u.canAttack||u.frozenUntil!==0||u.attack<=0||u.health<=0)return []
  const foes=units(b,other(side)),guards=foes.filter(t=>{const def=unitAt(b,t),card=def&&c[def.cardId];return card?.kind==='unit'&&card.keywords?.includes('taunt')})
  if(!b.rules.cover)return guards.length?guards:[...foes,...(!u.heroRestricted?[hero(other(side))]:[])]
  const enemy=other(side),board=b.sides[enemy].board
  // A covered taunt remains meaningful: its adjacent front guard must be cleared first.
  if(guards.length){
    const slots=new Set(guards.map(t=>coveringSlot(enemy,t.slot,board)??t.slot))
    return foes.filter(t=>slots.has(t.slot))
  }
  const exposed=foes.filter(t=>coveringSlot(enemy,t.slot,board)===undefined)
  return [...exposed,...(!u.heroRestricted?[hero(enemy)]:[])]
}
export function rowUnits(b:BattleState,t:Target|undefined):UnitTarget[]{
  return t?.kind==='row'?units(b,t.side).filter(u=>rowOf(u.slot)===t.row):[]
}
