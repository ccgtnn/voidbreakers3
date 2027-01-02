import type { BattleView } from '../../shared/contracts/battle.ts'
import type { Catalog } from '../../shared/contracts/cards.ts'

export function packScore(view:BattleView,id:string,catalog:Catalog){
 const us=view.fighters[view.viewer],free=us.board.filter(u=>!u).length
 const beasts=us.board.filter(u=>{
  const d=u&&catalog[u.cardId]
  return d?.kind==='unit'&&d.beast
 }).length
 const tamer=view.hand.some(h=>h.cardId==='VB3-PACK-02')
 if(id==='VB3-PACK-03'){
  if(!free)return -1
  if(tamer&&free>=3&&us.mana>=5)return 94
  return free>=2?47:19
 }
 if(id==='VB3-PACK-01')return tamer&&free>=2&&us.mana>=4?89:26
 if(id==='VB3-PACK-02')return beasts?70+beasts:18
 return beasts?56:31
}
