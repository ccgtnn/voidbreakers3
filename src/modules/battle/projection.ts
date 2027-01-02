import type { BattleEvent, BattleView, FighterView, Side } from '../../shared/contracts/battle.ts'
import { characterView, unitView } from './events.ts'
import type { BattleState, Fighter } from './state.ts'
function fighter(f:Fighter):FighterView {
  return {...characterView(f),mana:f.mana,maxMana:f.maxMana,turns:f.turns,handCount:f.hand.length,deckCount:f.deck.length,fatigue:f.fatigue,board:f.board.map(u=>u?unitView(u):null)}
}
function publicEvent(e:BattleEvent,viewer:Side):BattleEvent{
  if(e.kind==='draw'&&e.side!==viewer){const {cardId:_card,handUid:_uid,...visible}=e;return visible}
  return structuredClone(e)
}
export function project(b:BattleState,viewer:Side):BattleView{
  if(viewer!==0&&viewer!==1)throw Error('Invalid viewer')
  return {playedThisTurn:b.playedThisTurn,matchId:b.matchId,catalogVersion:b.catalogVersion,rules:{...b.rules},viewer,revision:b.revision,turn:b.turn,active:b.active,winner:b.winner,
    fighters:[fighter(b.sides[0]),fighter(b.sides[1])],hand:b.sides[viewer].hand.map(h=>({...h})),events:b.events.map(e=>publicEvent(e,viewer))}
}
