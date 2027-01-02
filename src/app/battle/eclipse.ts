import type { BattleView } from '../../shared/contracts/battle.ts'

// Value only casualties visible before the sweep. The guard's imps arrive after it.
export function eclipseScore(view:BattleView,id:string){
 const us=view.fighters[view.viewer],them=view.fighters[view.viewer===0?1:0]
 const free=us.board.filter(u=>!u).length
 const canCast=view.hand.some(h=>h.cardId==='VB3-ASH-04')
 if(id==='VB3-ASH-02'&&!free)return -1
 if(id==='VB3-ASH-03')return 32
 if(id==='VB3-ASH-01'||id==='VB3-ASH-02'){
  const gate=id==='VB3-ASH-02'
  return canCast&&us.mana>=(gate?6:4)?(gate&&free>=2?83:79):gate?24:19
 }
 let gain=0,damage=0
 for(const u of us.board){
  if(!u||u.ward)continue
  if(u.health+u.armor>1+Number(u.marked)){gain--;continue}
  if(u.cardId==='VB3-ASH-01'){damage+=2;gain+=3}
  else if(u.cardId==='VB3-ASH-03')gain+=2
  else gain-=u.attack+1
 }
 if(damage>=them.health+them.armor)return 990
 for(const u of them.board){
  if(!u)continue
  const hit=2+Number(u.marked)
  gain+=u.ward?1:u.health+u.armor<=hit?u.attack+2:hit
 }
 if(gain<=0)return -1
 if(!damage&&them.board.every(u=>!u))return -1
 return Math.min(75,18+gain*3)
}
