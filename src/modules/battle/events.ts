import type { BattleEvent, CharacterView, EventBody, UnitView } from '../../shared/contracts/battle.ts'
import type { BattleState, Unit } from './state.ts'
export class ResolutionLimit extends Error {}
export const EVENT_LIMIT=512
export function emit(b:BattleState, event:EventBody):void{
  if(b.events.length>=EVENT_LIMIT)throw new ResolutionLimit('Too many battle events')
  const index=b.events.length
  b.events.push({...event,id:b.matchId+':'+b.revision+':'+index,revision:b.revision,index} as BattleEvent)
}
export const characterView=(u:CharacterView):CharacterView=>({health:u.health,maxHealth:u.maxHealth,armor:u.armor})
export function unitView(u:Unit):UnitView { const {markedDeathDrawTurn:_turn,attacksUsed,...view}=u;return u.flurry?{...view,attacksUsed:attacksUsed??0}:view }
