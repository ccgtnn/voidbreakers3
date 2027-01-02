import type { CharacterTarget, Side, Target, UnitTarget } from '../../shared/contracts/battle.ts'
import { other, rowOf, frontRow } from '../../shared/contracts/battle.ts'
import type { Catalog, Effect, EffectScope, Trigger } from '../../shared/contracts/cards.ts'
import { characterView, emit, ResolutionLimit, unitView } from './events.ts'
import { armor, buffStats, damage, draw, heal, summon } from './mutations.ts'
import { autoSummonSlot, hero, rowUnits, unitAt, units } from './targets.ts'
import type { BattleState } from './state.ts'
export interface Resolution { steps:number }
export interface EffectContext {
  catalog:Catalog; state:BattleState; side:Side; budget:Resolution; source?:UnitTarget; target?:Target
}
function resolveTargets(ctx:EffectContext,scope:EffectScope):CharacterTarget[]{
  const {state:b,side,source,target}=ctx
  switch(scope){
    case 'chosen': return target&&target.kind!=='row'?[target]:[]
    case 'source': return source?[source]:[]
    case 'ownHero': return [hero(side)]
    case 'enemyHero': return [hero(other(side))]
    case 'allyUnits': return units(b,side)
    case 'otherBeasts': return units(b,side).filter(t=>{
      const u=unitAt(b,t),card=u&&ctx.catalog[u.cardId]
      return u&&u.health>0&&u.uid!==source?.uid&&card?.kind==='unit'&&card.beast
    })
    case 'enemyUnits': return units(b,other(side))
    case 'enemyFrozenUnits': return units(b,other(side)).filter(t=>unitAt(b,t)!.frozenUntil!==0)
    case 'chosenRow': return rowUnits(b,target)
  }
}
// An aura applies only to damage effects of a spell aimed at an enemy row.
// A deploy/death/turn ability has a source and is not a spell.
function rowSpellBonus(ctx:EffectContext,scope:EffectScope):number{
 if(ctx.source||scope!=='chosenRow'||ctx.target?.kind!=='row'||ctx.target.side===ctx.side)return 0
 return units(ctx.state,ctx.side).reduce((sum,t)=>{
   if(rowOf(t.slot)!==frontRow(ctx.side))return sum
   const c=ctx.catalog[unitAt(ctx.state,t)!.cardId]
   return sum+(c?.kind==='unit'?c.frontRowSpellDamage??0:0)
 },0)
}
type Handler<K extends Effect['kind']>=(ctx:EffectContext,e:Extract<Effect,{kind:K}> extends never ? Effect & {kind:K} : Extract<Effect,{kind:K}>)=>void
// Separate data vocabulary from resolution; exact handler coverage checked by TS.
const handlers = {
  damage:(ctx:EffectContext,e:Extract<Effect,{scope:EffectScope;amount:number}>)=>{const extra=rowSpellBonus(ctx,e.scope);for(const t of resolveTargets(ctx,e.scope))damage(ctx.catalog,ctx.state,t,e.amount+extra,ctx.source)},
  heal:(ctx:EffectContext,e:Extract<Effect,{scope:EffectScope;amount:number}>)=>{for(const t of resolveTargets(ctx,e.scope))heal(ctx.catalog,ctx.state,t,e.amount,ctx.source)},
  armor:(ctx:EffectContext,e:Extract<Effect,{scope:EffectScope;amount:number}>)=>{for(const t of resolveTargets(ctx,e.scope))armor(ctx.state,t,e.amount,ctx.source)},
  armorShot:(ctx:EffectContext,e:Extract<Effect,{kind:'armorShot'}>)=>{
    const {catalog,state,side}=ctx
    const targets=resolveTargets(ctx,e.scope)
    if(!targets.length)return
    // One payment per volley, independent of shields, row size and overkill.
    const fighter=state.sides[side],spent=Math.min(fighter.armor,e.cap)
    if(spent){
      const before=characterView(fighter)
      fighter.armor-=spent
      emit(state,{kind:'armorSpent',side,target:{kind:'hero',side},amount:spent,before,after:characterView(fighter)})
    }
    const extra=rowSpellBonus(ctx,e.scope)
    for(const t of targets)damage(catalog,state,t,e.amount+spent+extra)
  },
  woundedDamage:(ctx:EffectContext,e:Extract<Effect,{kind:'woundedDamage'}>)=>{
    const extra=rowSpellBonus(ctx,e.scope)
    for(const t of resolveTargets(ctx,e.scope)){const u=t.kind==='hero'?ctx.state.sides[t.side]:unitAt(ctx.state,t)
      if(u)damage(ctx.catalog,ctx.state,t,(u.health<u.maxHealth?e.woundedAmount:e.amount)+extra,ctx.source)}
  },
  consumeTokens:(ctx:EffectContext,e:Extract<Effect,{kind:'consumeTokens'}>)=>{
    const {state,side,source}=ctx
    if(!source||!unitAt(state,source))return
    // Snapshot living allies once. The normal post-deploy sweep resolves deaths.
    const victims=units(state,side).map(t=>unitAt(state,t)!)
      .filter(u=>u.uid!==source.uid&&u.cardId===e.cardId)
    if(!victims.length)return
    for(const u of victims)u.health=0
    handlers.buffStats(ctx,{kind:'buffStats',scope:'source',
      attack:e.attack*victims.length,health:e.health*victims.length})
  },
  buffStats:(ctx:EffectContext,e:Extract<Effect,{kind:'buffStats'}>)=>{
    for(const t of resolveTargets(ctx,e.scope))if(t.kind==='unit')buffStats(ctx.state,t,e.attack,e.health,ctx.source)
  },
  freeze:(ctx:EffectContext,e:Effect & {kind:'freeze';scope:EffectScope})=>{
    for(const t of resolveTargets(ctx,e.scope)){if(t.kind!=='unit')continue;const u=unitAt(ctx.state,t);if(!u||u.health<=0)continue
      const before=unitView(u);u.frozenUntil=Math.max(u.frozenUntil,ctx.state.sides[t.side].turns+1)
      emit(ctx.state,{kind:'freeze',side:t.side,source:ctx.source,target:t,before,after:unitView(u)})}
  },
  grantWard:(ctx:EffectContext,e:Effect & {kind:'grantWard';scope:EffectScope})=>{
    for(const t of resolveTargets(ctx,e.scope)){if(t.kind!=='unit')continue;const u=unitAt(ctx.state,t);if(!u||u.health<=0||u.ward)continue
      const before=unitView(u);u.ward=true;emit(ctx.state,{kind:'ward',side:t.side,source:ctx.source,target:t,before,after:unitView(u)})}
  },
  grantFlurry:(ctx:EffectContext,e:Effect & {kind:'grantFlurry';scope:EffectScope})=>{
    for(const t of resolveTargets(ctx,e.scope)){
      if(t.kind!=='unit')continue
      const u=unitAt(ctx.state,t)
      if(!u||u.health<=0||u.flurry)continue
      const before=unitView(u)
      u.flurry=true
      // A spent ordinary attack counts. Never wake a newly summoned unit.
      // Freeze and rush restrictions remain in the normal legal-target path.
      if(u.attacksUsed===1&&t.side===ctx.state.active)u.canAttack=true
      emit(ctx.state,{kind:'flurry',side:t.side,source:ctx.source,target:t,before,after:unitView(u)})
    }
  },
  wardFormation:(ctx:EffectContext,e:Extract<Effect,{kind:'wardFormation'}>)=>{
    // The whole formation is snapshotted before spending any shields.
    const shielded=units(ctx.state,ctx.side).filter(t=>unitAt(ctx.state,t)!.ward)
    if([0,1].some(row=>shielded.filter(t=>rowOf(t.slot)===row).length<e.minPerRow))return
    for(const t of shielded){
      const u=unitAt(ctx.state,t)!
      const before=unitView(u)
      u.ward=false
      emit(ctx.state,{kind:'wardBreak',side:t.side,source:ctx.source,target:t,before,after:unitView(u)})
      if(e.attack||e.health)buffStats(ctx.state,t,e.attack,e.health,ctx.source)
      handlers.grantFlurry({...ctx,target:t},{kind:'grantFlurry',scope:'chosen'})
    }
  },
  markEnemy:(ctx:EffectContext,e:Extract<Effect,{kind:'markEnemy'}>)=>{
    const t=ctx.target
    if(t?.kind!=='unit'||t.side===ctx.side)return
    const u=unitAt(ctx.state,t)
    if(!u||u.health<=0||u.marked)return
    const before=unitView(u);u.marked=true
    emit(ctx.state,{kind:'mark',side:t.side,source:ctx.source,target:t,before,after:unitView(u)})
  },
  destroyMarked:(ctx:EffectContext,e:Extract<Effect,{kind:'destroyMarked'}>)=>{
    const t=ctx.target
    if(t?.kind!=='unit'||t.side===ctx.side)return
    const u=unitAt(ctx.state,t)
    if(!u||u.health<=0||!u.marked)return
    const amount=Math.min(u.attack,e.maxHeroDamage)
    u.health=0 // destruction is not a hit: it bypasses ward, armor and the mark bonus.
    damage(ctx.catalog,ctx.state,hero(t.side),amount,ctx.source)
  },
  temporaryMana:(ctx:EffectContext)=>{
    const f=ctx.state.sides[ctx.side]
    f.temporaryMana=(f.temporaryMana??0)+1
    f.mana++
  },
  draw:(ctx:EffectContext,e:Extract<Effect,{kind:'draw'}>)=>{for(let i=0;i<e.count;i++)draw(ctx.catalog,ctx.state,ctx.side)},
  summon:(ctx:EffectContext,e:Extract<Effect,{kind:'summon'}>)=>{for(let i=0;i<e.count;i++){const slot=autoSummonSlot(ctx.state,ctx.side);if(slot===undefined)break;summon(ctx.catalog,ctx.state,ctx.side,e.cardId,slot)}},
  combo:(ctx:EffectContext,e:Extract<Effect,{kind:'combo'}>)=>{
    const effect=ctx.state.playedThisTurn?e.bonus:e.base
    if(effect)applyEffect(ctx,effect)
  },
  sequence:(ctx:EffectContext,e:Extract<Effect,{kind:'sequence'}>)=>{for(const nested of e.effects)applyEffect(ctx,nested)}
} satisfies {[K in Effect['kind']]:Handler<K>}
export function applyEffect(ctx:EffectContext,e:Effect):void{
  if(++ctx.budget.steps>256)throw new ResolutionLimit('Effect chain limit')
  const handler=handlers[e.kind] as (ctx:EffectContext,e:Effect)=>void
  handler(ctx,e)
}
export function trigger(ctx:EffectContext,cardId:string,on:Trigger):void{
  const card=ctx.catalog[cardId];if(card?.kind!=='unit')return
  for(const ability of card.abilities)if(ability.on===on){
    if(ability.row&&(!ctx.source||
      (rowOf(ctx.source.slot)===frontRow(ctx.side)?'front':'back')!==ability.row))continue
    applyEffect(ctx,ability.effect)
  }
}
