import type { Command, Rejection, Side, Target } from '../../shared/contracts/battle.ts'
import type { Catalog } from '../../shared/contracts/cards.ts'
import { aims, attackTargets, sameTarget, units, vacant } from './targets.ts'
import type { BattleState } from './state.ts'
export function getLegalActions(c:Catalog,b:BattleState,side:Side):Command[]{
  if((side!==0&&side!==1)||b.winner!==null)return []
  const base={side,revision:b.revision},actions:Command[]=[{...base,kind:'concede'}]
  if(side!==b.active)return actions
  const f=b.sides[side];actions.push({...base,kind:'end'})
  for(const h of f.hand){
    const card=c[h.cardId];if(!card||f.mana<card.cost)continue
    let targets:(Target|undefined)[]=card.aim?aims(b,side,card.aim):[undefined]
    if(card.kind==='unit'&&targets.length===0)targets=[undefined] // deploy targeting can fizzle, as in Idle II
    const slots=card.kind==='unit'?vacant(b,side):[undefined]
    for(const slot of slots)for(const target of targets)actions.push({...base,kind:'play',handUid:h.uid,...(slot===undefined?{}:{slot}),...(target?{target}:{})})
  }
  for(const source of units(b,side))for(const target of attackTargets(c,b,side,source))actions.push({...base,kind:'attack',source,target})
  return actions
}
function match(a:Command,b:Command):boolean{
  if(a.kind!==b.kind||a.side!==b.side||a.revision!==b.revision)return false
  if(a.kind==='play'&&b.kind==='play')return a.handUid===b.handUid&&a.slot===b.slot&&sameTarget(a.target,b.target)
  if(a.kind==='attack'&&b.kind==='attack')return sameTarget(a.source,b.source)&&sameTarget(a.target,b.target)
  return a.kind==='end'||a.kind==='concede'
}
export function canonicalCommand(c:Catalog,b:BattleState,command:Command):Command|undefined {
  return getLegalActions(c,b,command.side).find(a=>match(a,command))
}
export function validate(c:Catalog,b:BattleState,command:Command):Rejection|null{
  if(b.winner!==null)return 'finished'
  if(!command||typeof command!=='object'||(command.side!==0&&command.side!==1))return 'illegal_command'
  if(command.revision!==b.revision)return 'stale_revision'
  if(command.side!==b.active&&command.kind!=='concede')return 'wrong_turn'
  return canonicalCommand(c,b,command)?null:'illegal_command'
}
