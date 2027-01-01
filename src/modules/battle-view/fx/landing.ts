import type { BattleView, Slot } from '../../../shared/contracts/battle.ts'

export const LANDING_MS = 240
export interface Landing { handUid:number; uid:number; slot:Slot; from:DOMRect }

// A summon from an effect is not a transfer out of the player's hand.
export function deployment(before:BattleView|undefined, view:BattleView) {
 if(!before || before.matchId!==view.matchId || before.revision+1!==view.revision)return
 const play=view.events.find(e=>e.kind==='play')
 if(!play || play.side!==0 || play.slot===undefined || play.revision!==view.revision)return
 if(!before.hand.some(h=>h.uid===play.handUid && h.cardId===play.cardId)
    || view.hand.some(h=>h.uid===play.handUid))return
 const unit=view.fighters[0].board[play.slot]
 if(!unit || unit.cardId!==play.cardId)return
 const confirmed=view.events.some(e=>e.kind==='summon' && e.revision===play.revision && e.index>play.index
   && e.side===0 && e.target.side===0 && e.target.slot===play.slot && e.target.uid===unit.uid && e.cardId===play.cardId)
 if(confirmed)return {handUid:play.handUid,uid:unit.uid,slot:play.slot}
}

// Move the actual token, leaving the slot and its targeting geometry fixed.
// The same frame clock drives the portrait, summon light and deployment effect.
export function flyToken(root:HTMLElement, landing:Landing) {
 const {uid,slot,handUid,from}=landing
 const node=root.querySelector<HTMLElement>(`[data-slot="0:${slot}"][data-unit-uid="${uid}"] .unit-portrait`)
 if(!node)return
 const to=node.getBoundingClientRect()
 if(!to.width||!to.height)return
 const dx=from.left+from.width/2-to.left-to.width/2
 const dy=from.top+from.height/2-to.top-to.height/2
 node.dataset.flyingFrom=String(handUid)
 const position=(t:number)=>{
  const remaining=1-t*t*(3-2*t)
  const lift=Math.sin(Math.PI*t)
  const sx=1+remaining*(from.width/to.width-1)+.08*lift
  const sy=1+remaining*(from.height/to.height-1)+.08*lift
  node.style.transform=`translate(${dx*remaining}px,${dy*remaining-24*lift}px) scale(${sx},${sy})`
  node.style.setProperty('--text-scale',String(sx/sy))
  node.style.setProperty('--card-fade',String(Math.min(1,remaining*1.8)))
  node.style.borderRadius=(10+30*t)+'%'
 }
 position(0)
 return (ms:number)=>{
  if(ms<LANDING_MS){position(Math.max(0,ms/LANDING_MS));return}
  delete node.dataset.flyingFrom
  node.style.removeProperty('transform')
  node.style.removeProperty('--card-fade')
  node.style.removeProperty('--text-scale')
  node.style.removeProperty('border-radius')
 }
}
