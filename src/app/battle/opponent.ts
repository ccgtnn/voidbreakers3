import { collegeFinish, collegeScore } from './college.ts'
import { coinScore } from './coin.ts'
import { coin } from '../../shared/contracts/coin.ts'
import { seriesOpener } from './mirage.ts'
import { packScore } from './pack.ts'
import { eclipseScore } from './eclipse.ts'
import { venomScore } from './venom.ts'
import type { BattleView, Command, CharacterTarget } from '../../shared/contracts/battle.ts'
import type { Catalog, CardDefinition } from '../../shared/contracts/cards.ts'

/** Small fair PvE opponent. Only player-visible data, public cards and engine-advertised actions. */
export function chooseOpponent(view:BattleView,actions:readonly Command[],catalog:Catalog):Command|undefined {
 const own=view.viewer,enemy=own===0?1:0
 if(view.winner!==null||view.active!==own)return undefined
 const finish=collegeFinish(view,actions,catalog)
 if(finish)return finish
 const value=(t:CharacterTarget)=>t.kind==='hero'?view.fighters[t.side]:view.fighters[t.side].board[t.slot]
 const cardFor=(c:Command):CardDefinition|undefined=>c.kind==='play'?catalog[view.hand.find(h=>h.uid===c.handUid)?.cardId??'']:undefined
 function score(a:Command):number{
  if(a.side!==own||a.revision!==view.revision)return -10000
  if(a.kind==='end')return 0
  if(a.kind==='concede')return -1000
  if(a.kind==='attack'){
   const u=view.fighters[own].board[a.source.slot],v=value(a.target)
   if(!u||!v)return -10000
   if(a.target.kind==='hero'){
    const strikes=u.flurry?2-(u.attacksUsed??0):1
    return u.attack*strikes>=v.health+v.armor?1000:38+u.attack
   }
   const foe=view.fighters[enemy].board[a.target.slot]
   if(!foe)return -10000
   return 32+(u.attack>=foe.health+foe.armor?18:0)+(u.health>foe.attack?8:0)
  }
  if(a.kind==='play'){
   const d=cardFor(a);if(!d)return -10000
   if(d.id===coin.id)return coinScore(view,catalog)
   const college=collegeScore(view,d,a.target)
   if(college!==undefined)return college
   if(d.id.startsWith('VB3-PACK-'))return packScore(view,d.id,catalog)
   if(d.id.startsWith('VB3-ASH-'))return eclipseScore(view,d.id)
   if(d.id.startsWith('VB3-VEN-')){
    const score=venomScore(view,d.id,a.target)
    if(score!==undefined)return score
   }
   let s=18+d.cost
   let e=d.kind==='spell'?d.effect:d.abilities.find(e=>e.on==='deploy')?.effect
   while(e?.kind==='combo')e=view.playedThisTurn?e.bonus:e.base
   // Preserve a growing host before trading. Only invest the claw before an attack.
   if(a.target?.kind==='unit'&&a.target.side===own){
    const host=view.fighters[own].board[a.target.slot]
    if(host&&e?.kind==='grantFlurry'){
     if(host.flurry||host.attack<=0)return -1
     // Permanent grant: useful even when the recipient already spent its
     // ordinary attack. Never guess hidden attack history from canAttack.
     const slot=a.target.slot
     const hasAttack=actions.some(x=>x.kind==='attack'&&x.source.slot===slot)
     return (host.frozenUntil?15:hasAttack?48:23)+Math.min(14,host.attack*2)
    }
    if(host&&d.id==='VB3-SYM-04'){
     if(host.ward)return -1
     const grows=host.cardId==='VB3-SYM-01'||host.cardId==='VB3-SYM-02'
     return 55+Number(grows)*16+Math.min(10,host.attack)
    }
    if(host&&d.id==='VB3-SYM-03'&&e?.kind==='buffStats'){
     if(!host.canAttack)return -1
     const slot=a.target.slot
     const targets=actions.filter(x=>x.kind==='attack'&&x.source.slot===slot)
     let best=-1
     for(const move of targets){
      if(move.kind!=='attack')continue
      const victim=value(move.target)
      if(!victim||('ward' in victim&&victim.ward))continue
      const hp=victim.health+victim.armor
      const kills=host.attack<hp&&hp<=host.attack+e.attack
      best=Math.max(best,move.target.kind==='hero'?(kills?990:60):kills?74:30)
     }
     return best
    }
   }
   if(d.id==='VB3-MNE-04'&&e?.kind==='sequence'){
    // Price the sweep before the death triggers refill the board.
    let swing=0,pings=0
    for(const side of [own,enemy] as const){
     const hit=e.effects.find(x=>x.kind==='damage'&&x.scope===(side===own?'allyUnits':'enemyUnits'))
     if(hit?.kind!=='damage')continue
     for(const unit of view.fighters[side].board){
      if(!unit)continue
      const hp=unit.health+unit.armor,loss=hit.amount+Number(unit.marked)
      const dies=!unit.ward&&loss>=hp
      let score=unit.ward?1:Math.min(hp,loss)
      if(dies){
       score+=unit.attack
       if(unit.cardId==='VB3-MNE-02')score-=4
       if(unit.cardId==='VB3-MNE-03')score-=8
       if(side===own&&unit.cardId==='VB3-MNE-01')pings++
      }
      swing+=side===own?-score:score
     }
    }
    if(pings>=view.fighters[enemy].health+view.fighters[enemy].armor)return 990
    return swing>0?Math.min(95,30+4*swing):-1
   }
   if(e?.kind==='armorShot'&&a.target?.side===enemy){
    const spent=Math.min(e.cap,view.fighters[own].armor),power=e.amount+spent
    const t=a.target
    if(t.kind==='hero'){
     const hp=view.fighters[enemy].health+view.fighters[enemy].armor
     if(power>=hp)return 1000
     return hp<=power*2?41:spent===e.cap?19:-1
    }
    const board=view.fighters[enemy].board
    const targets=t.kind==='row'?board.slice(4*t.row,4*t.row+4):[board[t.slot]]
    let gain=0
    for(const u of targets){
     if(!u)continue
     if(u.ward){gain++;continue}
     const hp=u.health+u.armor,hit=power+Number(u.marked)
     gain+=Math.min(hit,hp)+(hit>=hp?u.attack+3:0)
    }
    // Preserve plating against empty rows, shields and low-value overkill.
    return gain>spent?20+4*(gain-spent):-1
   }
   if(a.target?.kind==='row'&&a.target.side===enemy){
    const hit=e?.kind==='sequence'?e.effects[0]:e
    const frost=e?.kind==='sequence'&&e.effects.some(x=>x.kind==='freeze')
    if((hit?.kind==='woundedDamage'||frost&&hit?.kind==='damage')&&hit.scope==='chosenRow'){
     const start=a.target.row*4
     const followUp=frost&&view.hand.some(h=>{
      const next=catalog[h.cardId]
      return next?.kind==='spell'&&next.aim==='enemyRow'&&next.effect.kind==='woundedDamage'&&
       next.effect.scope==='chosenRow'&&next.cost+d.cost<=view.fighters[own].mana
     })
     let gain=0
     for(const u of view.fighters[enemy].board.slice(start,start+4)){
      if(!u)continue
      const amount=hit.kind==='woundedDamage'&&u.health<u.maxHealth?hit.woundedAmount:hit.amount
      const loss=u.ward?0:amount+Number(u.marked)
      gain+=u.ward?2:Math.min(loss,u.health+u.armor)
      if(loss>=u.health+u.armor)gain+=u.attack+3
      else if(frost){
       if(!u.frozenUntil)gain+=2
       if(followUp&&(u.ward||u.health===u.maxHealth&&loss>u.armor))gain+=3
      }
     }
     return gain?24+gain*3:-10
    }
   }
   if(e?.kind==='sequence'&&a.target?.side===own){
    const [hit,reward]=e.effects
    if(a.target.kind==='row'&&hit?.kind==='damage'&&hit.scope==='chosenRow'&&
       reward?.kind==='buffStats'&&reward.scope==='chosenRow'){
     const first=a.target.row*4
     let gain=0
     for(const u of view.fighters[own].board.slice(first,first+4)){
      if(!u)continue
      const lethal=!u.ward&&u.health+u.armor<=hit.amount+Number(u.marked)
      gain+=lethal?-(u.attack+1):reward.attack+(u.canAttack?1:0)
     }
     // Cast before trading if there is a net benefit. Never burn an empty row.
     return gain>0?33+gain*5:-10
    }
    if(a.target.kind==='unit'&&e.effects.some(x=>x.kind==='grantWard'&&x.scope==='chosen')){
     const u=view.fighters[own].board[a.target.slot]
     if(u)s+=u.ward?0:10+u.attack
    }
   }
   if(a.target?.kind==='unit'||a.target?.kind==='hero'){
    const t=a.target,v=value(t)
    if(!v)return -10000
    if(e?.kind==='heal')s+=t.side===own?Math.min(9,v.maxHealth-v.health)*2:-100
    if(e?.kind==='damage'||e?.kind==='woundedDamage'){
     if(t.side===own)return -100
     const amount=e.kind==='woundedDamage'&&v.health<v.maxHealth?e.woundedAmount:e.amount
     if(t.kind==='hero'&&amount>=v.health+v.armor)return 1000
     s+=amount+(t.kind==='unit'&&amount>=v.health+v.armor?12:0)
    }
   }
   if(e?.kind==='summon'&&!view.fighters[own].board.some(u=>u===null))return -20
   return s
  }
  return -10000
 }
 let best:Command|undefined,bestScore=-Infinity
 for(const action of actions){
  if(action.side!==own||action.revision!==view.revision||action.kind==='concede')continue
  const rating=score(action)
  if(rating>bestScore&&rating>-10000){best=action;bestScore=rating}
 }
 if(best?.kind==='play'&&!view.playedThisTurn&&bestScore<990)return seriesOpener(view,actions,best,cardFor,score)
 return best
}
