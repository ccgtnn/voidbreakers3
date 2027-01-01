import type { BattleEvent } from '../../../shared/contracts/battle.ts'
import { LANDING_MS, type Landing } from './landing.ts'
import { targetKey } from '../eventFeedback.ts'

export type Tint='ice'|'flame'|'gold'|'grove'|'violet'|'blight'|'steel'
export type CueKind='strike'|'bolt'|'impact'|'summon'|'death'|'heal'|'armor'|'wardBreak'|'ward'|'freeze'|'buff'
export interface Cue { kind:CueKind; at:string; from?:string; uid?:number; targetUid?:number; tint:Tint; start:number; duration:number; seed:number }
export interface FxPlan { landing?:Landing; contact:number; cues:readonly Cue[]; delays:ReadonlyMap<string,number>; duration:number }
export const DEATH_DELAY=65
const MAX_CUES=24
export const PIXEL_BUDGET=900_000
export function rasterSize(w:number,h:number,dpr:number){
 const scale=Math.min(1.5,Math.max(1,dpr),Math.sqrt(PIXEL_BUDGET/Math.max(1,w*h)))
 return {width:Math.max(1,Math.floor(w*scale)),height:Math.max(1,Math.floor(h*scale)),scale}
}
const tintFor=(kind:string):Tint=>kind==='damage'?'flame':kind==='heal'?'grove':kind==='freeze'?'ice':kind==='armor'||kind==='ward'?'steel':'gold'

/** A batch of public events becomes presentation-only cues. The engine never waits for this clock. */
export function planFeedback(events:readonly BattleEvent[],landing?:Landing):FxPlan {
 const cues:Cue[]=[],delays=new Map<string,number>()
 const arrival=landing?LANDING_MS:0
 let contact=arrival, summonCount=0
 const push=(e:BattleEvent,c:Omit<Cue,'seed'>)=>{
  if(cues.length<MAX_CUES)cues.push({...c,seed:(e.revision*19+e.index*7)%257})
 }
 for(const e of events){
  if(e.kind==='attack'){
   contact=175
   push(e,{kind:'strike',from:targetKey(e.source),at:targetKey(e.target),uid:e.source.uid,targetUid:e.target.kind==='unit'?e.target.uid:undefined,tint:'gold',start:0,duration:340})
  }else if(e.kind==='play'&&e.target){
   const effect=events.find(x=>x.kind==='damage'||x.kind==='heal'||x.kind==='armor'||x.kind==='freeze'||x.kind==='ward'||x.kind==='buff')
   const start=e.slot===undefined?0:arrival||105
   contact=start+220
   push(e,{kind:'bolt',from:e.slot===undefined?'hero:'+e.side:e.side+':'+e.slot,at:targetKey(e.target),tint:tintFor(effect?.kind??''),start,duration:220})
  }else if(e.kind==='summon'){
   const start=arrival+Math.min(120,summonCount++*35)
   delays.set(e.id,start)
   push(e,{kind:'summon',at:targetKey(e.target),uid:e.target.uid,tint:'gold',start,duration:600})
  }else if(e.kind==='death'){
   const start=contact+DEATH_DELAY
   delays.set(e.id,start)
   push(e,{kind:'death',at:targetKey(e.target),uid:e.target.uid,tint:'flame',start,duration:440})
  }else if(e.kind==='damage'||e.kind==='heal'||e.kind==='armor'){
   const amount=e.kind==='damage'?e.before.health+e.before.armor-e.after.health-e.after.armor:e.kind==='heal'?e.after.health-e.before.health:e.after.armor-e.before.armor
   if(amount<=0)continue
   delays.set(e.id,contact)
   push(e,{kind:e.kind==='damage'?'impact':e.kind,at:targetKey(e.target),tint:tintFor(e.kind),start:contact,duration:e.kind==='damage'?390:520})
  }else if(e.kind==='wardBreak'||e.kind==='ward'||e.kind==='freeze'||e.kind==='buff'){
   delays.set(e.id,contact)
   push(e,{kind:e.kind,at:targetKey(e.target),tint:tintFor(e.kind),start:contact,duration:520})
  }
 }
 return {landing,contact,cues,delays,duration:Math.max(0,...cues.map(c=>c.start+c.duration))}
}
