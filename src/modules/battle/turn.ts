import { barrage,loss,revive } from './legends.ts'
import { SLOTS, other } from '../../shared/contracts/battle.ts'
import type { Side } from '../../shared/contracts/battle.ts'
import type { Catalog } from '../../shared/contracts/cards.ts'
import { emit } from './events.ts'
import { trigger } from './effects.ts'
import type { Resolution } from './effects.ts'
import { draw, finish } from './mutations.ts'
import { unitAt, unitRef, units } from './targets.ts'
import type { BattleState } from './state.ts'
export function sweep(c:Catalog,b:BattleState,budget:Resolution):void{
  // Idle II: remove all simultaneous casualties before running death abilities.
  // A replaced slot is a different uid and cannot inherit an earlier event.
  while(true){
    const dead=[]
    for(const side of [0,1] as const)for(const slot of SLOTS){
      const u=b.sides[side].board[slot]
      if(u&&u.health<=0){
        const target=unitRef(side,slot,u);b.sides[side].board[slot]=null
        dead.push({cardId:u.cardId,target,marked:u.marked});emit(b,{kind:'death',side,cardId:u.cardId,target})
      }
    }
    if(!dead.length)break
    for(const d of dead)loss(c,b,d.target.side,d.cardId,budget)
    // Simultaneous casualties are absent before any living observer can draw.
    for(const side of [0,1] as const){
      if(!dead.some(d=>d.marked&&d.target.side!==side))continue
      for(const source of units(b,side)){
        const u=unitAt(b,source)!,card=c[u.cardId]
        if(card?.kind!=='unit'||card.onMarkedEnemyDeath!=='drawOncePerTurn'||u.markedDeathDrawTurn===b.turn)continue
        u.markedDeathDrawTurn=b.turn
        draw(c,b,side)
      }
    }
    for(const {cardId,target} of dead)trigger({catalog:c,state:b,side:target.side,source:target,budget},cardId,'death')
  }
  finish(b,b.active,'lethal')
}
function listeners(c:Catalog,b:BattleState,side:Side,budget:Resolution,on:'turnStart'|'turnEnd'|'enemyTurnEnd'){
  for(const source of units(b,side)){
    const u=unitAt(b,source);if(!u||u.health<=0)continue
    const card=c[u.cardId]
    if(card?.kind==='unit'){
      if(on==='turnStart'&&card.legend==='heart')barrage(c,b,source,()=>sweep(c,b,budget))
      if(b.winner!==null)break
      if(on==='turnEnd'&&card.legend==='memory')revive(c,b,side)
    }
    if(on==='enemyTurnEnd'&&(card?.kind!=='unit'||!card.abilities.some(a=>a.on===on)))continue
    trigger({catalog:c,state:b,side,source,budget},u.cardId,on);sweep(c,b,budget)
    if(b.winner!==null)break
  }
}
export function begin(c:Catalog,b:BattleState,side:Side,budget:Resolution,drawCard=true){
  b.active=side;b.playedThisTurn=false;b.turn++;const f=b.sides[side]
  delete f.firstLoss;delete f.huntUsed;delete f.comboUsed;delete f.debtCount
  f.turns++;f.maxMana=Math.min(b.rules.maxMana,f.maxMana+1);f.mana=f.maxMana
  for(const u of f.board)if(u){u.canAttack=true;u.heroRestricted=false;delete u.attacksUsed}
  emit(b,{kind:'turn',side,turn:b.turn,mana:f.mana})
  if(drawCard)draw(c,b,side)
  sweep(c,b,budget)
  if(b.winner===null)listeners(c,b,side,budget,'turnStart')
}
export function end(c:Catalog,b:BattleState,side:Side,budget:Resolution){
  listeners(c,b,side,budget,'turnEnd')
  // Opponent end-of-turn reactions see frozen units before thaw. A final
  // blow or lethal active-side ability stops further listeners.
  if(b.winner===null)listeners(c,b,other(side),budget,'enemyTurnEnd')
  const f=b.sides[side]
  if(f.temporaryMana){f.mana-=f.temporaryMana;delete f.temporaryMana}
  for(const u of b.sides[side].board)if(u&&u.frozenUntil&&b.sides[side].turns>=u.frozenUntil)u.frozenUntil=0
  if(b.winner===null)begin(c,b,other(side),budget)
}
