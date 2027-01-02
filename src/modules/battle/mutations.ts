import { other } from '../../shared/contracts/battle.ts'
import type { CharacterTarget, Side, Slot, UnitTarget } from '../../shared/contracts/battle.ts'
import type { CardId, Catalog } from '../../shared/contracts/cards.ts'
import { characterView, emit, unitView } from './events.ts'
import { hero, unitAt, unitRef, units } from './targets.ts'
import type { BattleState, Unit } from './state.ts'
export function buffStats(b:BattleState,t:UnitTarget,attack:number,health:number,source?:UnitTarget):void{
  const u=unitAt(b,t)
  if(!u||u.health<=0)return
  const before=unitView(u)
  u.attack+=attack;u.health+=health;u.maxHealth+=health
  emit(b,{kind:'buff',side:t.side,source,target:t,before,after:unitView(u)})
}
export function damage(c:Catalog,b:BattleState,t:CharacterTarget,amount:number,source?:UnitTarget,redirectArmor=false):void{
  const u=t.kind==='hero'?b.sides[t.side]:unitAt(b,t)
  if(!u||u.health<=0||amount<=0)return
  if(t.kind==='unit'){const unit=unitAt(b,t);if(unit?.marked)amount++;if(unit?.ward){
    const before=unitView(unit);unit.ward=false;emit(b,{kind:'wardBreak',side:t.side,source,target:t,before,after:unitView(unit)});return
  }}
  if(redirectArmor&&t.kind==='unit'){
    const absorbed=Math.min(amount,b.sides[t.side].armor)
    if(absorbed>0)damage(c,b,hero(t.side),absorbed,source)
    amount-=absorbed
    if(!amount)return
  }
  const before=characterView(u),absorbed=Math.min(u.armor,amount)
  u.armor-=absorbed;u.health-=amount-absorbed
  emit(b,{kind:'damage',side:t.side,source,target:t,amount,before,after:characterView(u)})
  if(t.kind!=='hero'||t.side!==b.active)return
  const lost=before.health-Math.max(0,u.health)
  if(lost<=0)return
  // Living allies resolve in slot order before the sweep. Reflection hits the inactive side.
  for(const ally of units(b,t.side)){
    const card=c[unitAt(b,ally)!.cardId]
    if(card?.kind!=='unit')continue
    switch(card.onOwnTurnHeroLoss){
      case 'growSelf':buffStats(b,ally,1,1,ally);break
      case 'reflectLoss':damage(c,b,hero(other(t.side)),lost,ally);break
    }
  }
}
export function heal(c:Catalog,b:BattleState,t:CharacterTarget,amount:number,source?:UnitTarget):void{
  const u=t.kind==='hero'?b.sides[t.side]:unitAt(b,t);if(!u||u.health<=0)return
  const before=characterView(u),restored=Math.min(amount,Math.max(0,u.maxHealth-u.health))
  if(restored<=0)return
  u.health+=restored;emit(b,{kind:'heal',side:t.side,source,target:t,amount:restored,before,after:characterView(u)})
  if(t.kind!=='unit')return
  const recipient=unitAt(b,t)!
  // Only living allies of the recipient contribute, even before the death sweep.
  for(const ally of units(b,t.side)){
    const card=c[unitAt(b,ally)!.cardId]
    if(card?.kind!=='unit'||!card.keywords?.includes('healGrowth'))continue
    const prior=unitView(recipient)
    recipient.health+=restored
    recipient.maxHealth+=restored
    emit(b,{kind:'buff',side:t.side,source:ally,target:t,before:prior,after:unitView(recipient)})
  }
}
export function armor(b:BattleState,t:CharacterTarget,amount:number,source?:UnitTarget):void{
  const u=t.kind==='hero'?b.sides[t.side]:unitAt(b,t);if(!u||u.health<=0)return
  const before=characterView(u);u.armor+=amount
  emit(b,{kind:'armor',side:t.side,source,target:t,amount,before,after:characterView(u)})
}
export function draw(c:Catalog,b:BattleState,side:Side):void{
  const f=b.sides[side],cardId=f.deck.shift()
  if(cardId===undefined){emit(b,{kind:'fatigue',side,amount:++f.fatigue});damage(c,b,hero(side),f.fatigue);return}
  if(f.hand.length>=b.rules.handLimit){emit(b,{kind:'burn',side});return}
  const uid=b.nextUid++;f.hand.push({uid,cardId});emit(b,{kind:'draw',side,cardId,handUid:uid})
}
export function summon(c:Catalog,b:BattleState,side:Side,id:CardId,slot:Slot):UnitTarget{
  const card=c[id]
  if(card?.kind!=='unit'||b.sides[side].board[slot]!==null)throw Error('Invalid summon')
  const rush=card.keywords?.includes('rush')??false,charge=card.keywords?.includes('charge')??false
  const u:Unit={uid:b.nextUid++,cardId:id,attack:card.attack,health:card.health,maxHealth:card.health,armor:0,ward:card.keywords?.includes('ward')??false,canAttack:rush||charge,heroRestricted:rush&&!charge,frozenUntil:0,marked:false,...(card.keywords?.includes('flurry')?{flurry:true}:{})}
  b.sides[side].board[slot]=u
  const target=unitRef(side,slot,u);emit(b,{kind:'summon',side,cardId:id,target});return target
}
export function finish(b:BattleState,side:Side,reason:'lethal'|'concede'):void{
  if(b.winner!==null)return
  if(reason==='concede')b.winner=other(side)
  else if(b.sides[0].health<=0||b.sides[1].health<=0)b.winner=b.sides[0].health<=0?(b.sides[1].health<=0?'draw':1):0
  if(b.winner!==null)emit(b,{kind:'finish',side,winner:b.winner,reason})
}
