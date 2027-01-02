import {other,rowOf} from '../../shared/contracts/battle.ts'
import type {Side,UnitTarget} from '../../shared/contracts/battle.ts'
import type {Catalog,UnitCard} from '../../shared/contracts/cards.ts'
import type {BattleState} from './state.ts'
import {applyEffect} from './effects.ts'
import type {Resolution} from './effects.ts'
import {autoSummonSlot,hero,units,unitAt} from './targets.ts'
import {damage,summon} from './mutations.ts'
import {advanceSeed} from './random.ts'

export function observer(c:Catalog,b:BattleState,side:Side,legend:NonNullable<UnitCard['legend']>){
 return units(b,side).find(t=>{
  const card=c[unitAt(b,t)!.cardId]
  return card?.kind==='unit'&&card.legend===legend
 })
}

// All simultaneous casualties have already left the board.
export function loss(c:Catalog,b:BattleState,side:Side,id:string,budget:Resolution){
 const f=b.sides[side],card=c[id]
 if(id==='VB2-TOKEN-SPORE')for(const t of units(b,side)){
  const u=unitAt(b,t)!,def=c[u.cardId]
  if(def?.kind==='unit'&&def.legend==='heart')u.charges=(u.charges??0)+1
 }
 if(side!==b.active)return
 if(card?.kind==='unit'&&!card.token&&card.cost<=3)f.firstLoss??=id
 if((f.debtCount??0)>=3||f.health<=0||b.sides[other(side)].health<=0)return
 const source=observer(c,b,side,'debt')
 if(!source)return
 f.debtCount=(f.debtCount??0)+1
 damage(c,b,hero(side),1,source)
 if(f.health>0&&b.sides[other(side)].health>0)
  applyEffect({catalog:c,state:b,side,source,budget},{kind:'temporaryMana'})
}
export function revive(c:Catalog,b:BattleState,side:Side){
 const id=b.sides[side].firstLoss,slot=autoSummonSlot(b,side)
 if(id&&slot!==undefined)unitAt(b,summon(c,b,side,id,slot))!.health=1
}
export function barrage(c:Catalog,b:BattleState,source:UnitTarget,resolve:()=>void){
 const heart=unitAt(b,source)!,enemy=other(source.side)
 if((heart.charges??0)<6)return
 heart.charges!-=6
 for(let i=0;i<30&&b.winner===null;i++){
  const pool=[hero(enemy),...units(b,enemy)]
  const target=pool[advanceSeed(b,pool.length)]!
  damage(c,b,target,1,source)
  if(target.kind==='hero'?b.sides[enemy].health<=0:unitAt(b,target)!.health<=0)resolve()
 }
}
export function hunt(c:Catalog,b:BattleState,source:UnitTarget,target:UnitTarget,budget:Resolution){
 const side=source.side,f=b.sides[side],u=unitAt(b,source),enemy=unitAt(b,target)
 if(!u||u.health<=0||!enemy?.marked||f.huntUsed)return
 const card=c[u.cardId]
 if(card?.kind!=='unit'||!card.beast)return
 const leader=observer(c,b,side,'fang')
 if(!leader)return
 f.huntUsed=true
 const ctx={catalog:c,state:b,side,source:leader,budget}
 applyEffect({...ctx,target:source},{kind:'grantFlurry',scope:'chosen'})
 if(enemy.health>0)return
 const candidates=units(b,target.side).filter(t=>rowOf(t.slot)!==rowOf(target.slot)&&!unitAt(b,t)!.marked)
 if(candidates.length)applyEffect({...ctx,target:candidates[advanceSeed(b,candidates.length)]},{kind:'markEnemy',scope:'chosen'})
}
