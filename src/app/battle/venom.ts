import type { BattleView, Target } from '../../shared/contracts/battle.ts'

// Plan around visible end-of-turn damage. No access to either deck or the opponent's hand.
export function venomScore(view:BattleView,id:string,target?:Target):number|undefined {
 const us=view.fighters[view.viewer],them=view.fighters[view.viewer===0?1:0]
 const count=(card:string)=>us.board.filter(u=>u?.cardId===card).length
 const venom=count('VB3-VEN-01')*2
 if(id==='VB3-VEN-01')return venom+2>=them.health+them.armor?990:40
 if(id==='VB3-VEN-02')return 25+them.board.filter(Boolean).length*8
 if(target?.kind!=='unit'||target.side===view.viewer)return
 const u=them.board[target.slot]
 if(!u)return
 const hp=u.health+u.armor,mist=count('VB3-VEN-02')
 const pending=Math.max(0,mist-Number(u.ward))*(1+Number(u.marked))
 if(hp<=pending)return -1
 if(id==='VB3-VEN-03'){
  if(u.marked&&u.frozenUntil)return -1
  const pair=us.mana>=3&&view.hand.some(h=>h.cardId==='VB3-VEN-04')
  const boost=!u.marked&&hp>2&&pair?30:0
  return 33+boost+Math.min(15,u.attack*2)
 }
 if(id==='VB3-VEN-04'){
  const loss=(2+mist-Number(u.ward))*(1+Number(u.marked))
  return 30+(hp<=loss?20+u.attack:0)+(u.marked?12:0)
 }
}
