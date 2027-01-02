import type { BattleView, Command, Target } from '../../shared/contracts/battle.ts'
import type { Catalog, CardDefinition } from '../../shared/contracts/cards.ts'

const bolt=(id:string)=>id==='VB2-041'||id==='VB2-042'

// Plan direct lethal using only legal hero targets. Each spell may contribute
// once. Recompute after every action, including any triggered effects.
export function collegeFinish(view:BattleView,actions:readonly Command[],catalog:Catalog){
 if(!view.hand.some(h=>bolt(h.cardId)))return
 const us=view.fighters[view.viewer],foe=view.fighters[1-view.viewer]!
 let need=foe.health+foe.armor,attack:Command|undefined
 const plans=Array.from({length:us.mana+1},()=>({damage:0,first:undefined as Command|undefined}))
 for(const a of actions){
  if(a.revision!==view.revision||a.side!==view.viewer)continue
  if(a.kind!=='attack'&&a.kind!=='play')continue
  if(a.target?.kind!=='hero'||a.target.side===view.viewer)continue
  if(a.kind==='attack'){
   const unit=us.board[a.source.slot]
   if(unit){need-=unit.attack;attack??=a}
   continue
  }
  const id=view.hand.find(h=>h.uid===a.handUid)?.cardId
  const card=id&&bolt(id)?catalog[id]:undefined
  if(card?.kind!=='spell'||card.effect.kind!=='damage')continue
  for(let m=us.mana;m>=card.cost;m--){
   const prev=plans[m-card.cost]!
   const damage=prev.damage+card.effect.amount
   if(damage>plans[m]!.damage)plans[m]={damage,first:prev.first??a}
  }
 }
 if(need<=0)return attack
 return plans.find(p=>p.damage>=need)?.first
}

export function collegeScore(view:BattleView,d:CardDefinition,t:Target|undefined){
 if(d.faction!=='college')return
 const foe=view.fighters[1-view.viewer]!
 if(t?.side===view.viewer)return
 if(bolt(d.id)&&d.kind==='spell'&&d.effect.kind==='damage'&&t){
  const hit=d.effect.amount
  if(t.kind==='hero')return hit>=foe.health+foe.armor?1000:foe.health+foe.armor<=10?25:8
  if(t.kind!=='unit')return
  const u=foe.board[t.slot]
  if(!u||u.ward)return -1
  const hp=u.health+u.armor
  if(hp>hit)return -1
  return 26+4*u.attack+hp-6*(hit-hp)
 }
 if(d.id==='VB2-205'&&t?.kind==='unit'){
  const u=foe.board[t.slot]
  return 21+(u&&!u.frozenUntil?u.attack:0)
 }
 // A courier can wound a fresh target for the three-damage row spell.
 if(d.id==='VB3-AIR-01'&&t?.kind==='unit'){
  const u=foe.board[t.slot]
  if(u&&!u.ward&&!u.armor&&u.health===u.maxHealth&&u.health>=2&&u.health<=4&&
     view.fighters[view.viewer].mana>=5&&view.hand.some(h=>h.cardId==='VB3-AIR-04'))return 44+u.attack
 }
 if(t?.kind!=='row')return
 const units=foe.board.slice(4*t.row,4*t.row+4).filter(u=>u!==null)
 if(d.id==='VB2-024'){
  const threat=units.reduce((v,u)=>v+(u.frozenUntil?0:u.attack),0)
  return threat>0?5+threat*2:-1
 }
 if(d.id==='VB2-034'){
  let value=0
  for(const u of units){
   const hp=u.health+u.armor
   value+=u.ward?1:Math.min(2,hp)+(hp<=2?u.attack+3:0)
  }
  return value?9+value*4:-1
 }
 if(d.id==='VB3-AIR-04'&&units.every(u=>!u.ward&&u.health===u.maxHealth&&u.health+u.armor>1))return -1
}
