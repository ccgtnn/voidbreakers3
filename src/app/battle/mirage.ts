import type { BattleView, Command } from '../../shared/contracts/battle.ts'
import type { CardDefinition } from '../../shared/contracts/cards.ts'

const series = new Set(['VB2-143','VB2-145','VB2-146'])

// Only reorder this decision. Re-evaluate targets and draws on the next revision.
export function seriesOpener(
 view:BattleView, actions:readonly Command[], preferred:Command,
 cardFor:(action:Command)=>CardDefinition|undefined, score:(action:Command)=>number
):Command {
 const payoff=cardFor(preferred)
 if(!payoff||!series.has(payoff.id))return preferred
 const own=view.fighters[view.viewer]
 const lastSlot=payoff.kind==='unit'&&own.board.filter(u=>!u).length<2
 let best=preferred,highest=0
 for(const action of actions){
  if(action.kind!=='play'||action.side!==view.viewer||action.revision!==view.revision)continue
  const card=cardFor(action)
  if(!card||series.has(card.id)||card.cost+payoff.cost>own.mana)continue
  if(lastSlot&&card.kind==='unit')continue
  const rating=score(action)
  if(rating>highest){highest=rating;best=action}
 }
 return best
}
