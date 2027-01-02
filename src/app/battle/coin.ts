import type { BattleView } from '../../shared/contracts/battle.ts'
import type { Catalog } from '../../shared/contracts/cards.ts'

// Hold the Coin for a deploy, an active series, or a direct hit.
// Re-evaluate the actual target after the spell resolves.
export function coinScore(view:BattleView,catalog:Catalog){
 const us=view.fighters[view.viewer],enemy=view.fighters[1-view.viewer]!
 const room=us.board.some(u=>!u)
 let value=-1
 for(const h of view.hand){
  const d=catalog[h.cardId]
  if(!d||d.cost>us.mana+1)continue
  const extra=d.cost===us.mana+1
  if(d.kind==='unit'){
   if(!room)continue
   if(!view.playedThisTurn&&d.abilities.some(a=>a.on==='deploy'&&a.effect.kind==='combo'))
    value=Math.max(value,48)
   else if(extra)value=Math.max(value,17)
   continue
  }
  const combo=d.effect.kind==='combo'
  const effect=d.effect.kind==='combo'?d.effect.bonus:d.effect
  if(effect.kind==='damage'&&(d.aim==='anyCharacter'||d.aim==='enemyCharacter')){
   if(extra||combo&&!view.playedThisTurn){
    if(effect.amount>=enemy.health+enemy.armor)return 989
    if(enemy.board.some(u=>u&&!u.ward&&u.health+u.armor<=effect.amount))
     value=Math.max(value,35)
   }
  }
  if(extra&&room&&effect.kind==='summon')value=Math.max(value,17)
 }
 return value
}
