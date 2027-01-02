import {coin} from '../../../shared/contracts/coin.ts'
import {CREDIT, COIN_END} from './coinFlight.ts'
import {AFTERGLOW,ECLIPSE_CONTACT} from './eclipse.ts'
import { BLADE_CONTACT, BLADE_GAP, VENOM_CONTACT } from './venom.ts'
import type { BattleEvent, BattleView, CharacterTarget, UnitTarget } from '../../../shared/contracts/battle.ts'
import type { Catalog, Effect } from '../../../shared/contracts/cards.ts'
import { LANDING_MS, type Landing } from './landing.ts'
import { targetKey } from '../eventFeedback.ts'
import { frostFeedback, frostState, type FrostState, type FrostVariant, type FrostCueKind } from './frost.ts'

export type Tint='ice'|'flame'|'gold'|'grove'|'violet'|'blight'|'steel'
export type CueKind='coin'|FrostCueKind|'howl'|'packCall'|'claws'|'eclipse'|'soul'|'dart'|'acid'|'cobra'|'shell'|'rail'|'thunder'|'lifeStream'|'fireball'|'vortex'|'strike'|'bolt'|'impact'|'summon'|'death'|'heal'|'armor'|'wardBreak'|'ward'|'freeze'|'buff'|'markLock'|'huntShot'|'huntHit'|'huntWard'|'huntDeath'|'meleeWard'
export type FxVariant='classic'|'hunt'
export type MeleeVariant='classic'|'melee'
export type DeathVariant='classic'|'fracture'
export interface Cue { kind:CueKind; blade?:1|-1; gate?:boolean; pack?:boolean; at:string; from?:string; uid?:number; targetUid?:number; tint:Tint; start:number; duration:number; seed:number; gainAttack?:number; gainHealth?:number; armorBroken?:boolean; strong?:boolean; marked?:boolean; melee?:boolean; fracture?:boolean; maskHealth?:boolean; side?:number }
type HitEvent=BattleEvent & {kind:'damage'|'wardBreak';target:UnitTarget}
export interface HuntSequence { kind:'shots'; target:UnitTarget; contacts:readonly {event:HitEvent;at:number}[]; settleAt:number; deathAt?:number }
export interface MeleeSequence {
 source:UnitTarget; target:CharacterTarget; contacts:readonly string[]
 contact:number; handoff:number; settleAt:number; sourceDead:boolean; targetDead:boolean
}
export interface FxOptions {coinFrom?:DOMRect;frostVariant?:FrostVariant;after?:BattleView;deathVariant?:DeathVariant;meleeVariant?:MeleeVariant;variant?:FxVariant;catalog?:Catalog;before?:BattleView}
export interface FxPlan {coinFrom?:DOMRect; frostState?:FrostState; deathHandoff?:number;departures?:readonly UnitTarget[];melee?:MeleeSequence;hunt?:HuntSequence; landing?:Landing; contact:number; cues:readonly Cue[]; delays:ReadonlyMap<string,number>; duration:number }
export const DEATH_DELAY=65
export const FRACTURE_MS=368
export const MELEE_CONTACT=192
export const MELEE_DURATION=424
export const MELEE_HOLD=42
export const HUNT_GAP=172
export const HUNT_TRAVEL=166
export const HUNT_LOCK=310
const MAX_CUES=24
export const PIXEL_BUDGET=900_000
export function rasterSize(w:number,h:number,dpr:number){
 const scale=Math.min(1.5,Math.max(1,dpr),Math.sqrt(PIXEL_BUDGET/Math.max(1,w*h)))
 return {width:Math.max(1,Math.floor(w*scale)),height:Math.max(1,Math.floor(h*scale)),scale}
}
const tintFor=(kind:string):Tint=>kind==='damage'?'flame':kind==='heal'?'grove':kind==='freeze'?'ice':kind==='armor'?'steel':'gold'

// Repeated targeted damage is a presentation family, not a card ID or a rule.
// The public definition identifies an early terminal hit; events define how many
// contacts really occurred (including absorbed hits), exactly who and when.
function chosenHits(e:Effect):number {
 if(e.kind==='damage'&&e.scope==='chosen')return 1
 if(e.kind==='sequence')return e.effects.reduce((n,x)=>n+chosenHits(x),0)
 return 0
}
function sameUnit(a:unknown,t:UnitTarget):boolean {
 const x=a as UnitTarget|undefined
 return x?.kind==='unit'&&x.uid===t.uid&&x.side===t.side&&x.slot===t.slot
}
function sameCharacter(a:CharacterTarget|undefined,t:CharacterTarget):boolean {
 return t.kind==='hero'?a?.kind==='hero'&&a.side===t.side:sameUnit(a,t)
}
/** A batch of public events becomes presentation-only cues. The engine never waits for this clock. */
export function planFeedback(events:readonly BattleEvent[],landing?:Landing,options:FxOptions={}):FxPlan {
 const cues:Cue[]=[],delays=new Map<string,number>()
 const cast=events.find(e=>e.kind==='play'&&e.cardId===coin.id)
 if(cast){
  const cue:Cue={kind:'coin',side:cast.side,at:'coin-mana',from:'coin-start',start:0,duration:COIN_END,tint:'gold',seed:cast.revision}
  delays.set(cast.id,CREDIT)
  return {coinFrom:options.coinFrom,cues:[cue],delays,contact:CREDIT,duration:COIN_END}
 }
 const arrival=landing?LANDING_MS:0
 let contact=arrival, summonCount=0, deathHandoff:number|undefined
 const fracture=options.deathVariant!=='classic'
 const frost=options.frostVariant!=='classic'&&!!options.after
 const departures=fracture?events.flatMap(e=>e.kind==='death'?[e.target]:[]):undefined
 const attack=options.meleeVariant!=='classic'?events.find(e=>e.kind==='attack'):undefined
 let melee:MeleeSequence|undefined
 if(attack){
  const direct=events.filter(e=>(e.kind==='damage'||e.kind==='wardBreak')&&
   (sameUnit(e.source,attack.source)&&sameCharacter(e.target,attack.target)||
    attack.target.kind==='unit'&&sameUnit(e.source,attack.target)&&sameUnit(e.target,attack.source)))
  const dead=(t:CharacterTarget)=>t.kind==='unit'&&events.some(e=>e.kind==='death'&&sameUnit(e.target,t))
  melee={source:attack.source,target:attack.target,contacts:direct.map(e=>e.id),contact:MELEE_CONTACT,
   handoff:MELEE_CONTACT+DEATH_DELAY,sourceDead:dead(attack.source),targetDead:dead(attack.target),settleAt:dead(attack.source)&&dead(attack.target)?MELEE_CONTACT+DEATH_DELAY:MELEE_DURATION}
 }
 const replacedUnit=(t:UnitTarget)=>events.some(e=>e.kind==='summon'&&e.target.side===t.side&&e.target.slot===t.slot&&e.target.uid!==t.uid)
 const play=events.find(e=>e.kind==='play')
 const target=play?.target?.kind==='unit'?play.target:undefined
 const hitEvents=target?events.filter((e):e is HitEvent=>(e.kind==='damage'||e.kind==='wardBreak')&&sameUnit(e.target,target)):[]
 const blades=play?.cardId==='VB3-VEN-04'
 const travel=blades?BLADE_CONTACT:HUNT_TRAVEL
 const gap=blades?BLADE_GAP:HUNT_GAP
 const card=play&&options.catalog?.[play.cardId]
 const squall=play?.cardId==='VB3-AIR-03'
 const storm=play?.cardId==='VB3-AIR-04'
 const rowFreeze=squall||play?.target?.kind==='row'&&card?.kind==='spell'&&card.effect.kind==='freeze'&&card.effect.scope==='chosenRow'
 const enhanced=options.variant!=='classic'
 const directHeal=play&&(play.cardId==='VB2-062'||play.cardId==='VB2-077'||play.cardId==='VB2-210')
 const markEvent=enhanced&&target?events.find(e=>e.kind==='mark'&&sameUnit(e.target,target)):undefined
 const from=play?(play.slot===undefined?'hero:'+play.side:play.side+':'+play.slot):undefined
 const effectStart=play?.slot===undefined?0:arrival||105
 let hunt:HuntSequence|undefined
 if(enhanced&&target&&play?.slot===undefined&&hitEvents.length&&
   (hitEvents.length>1||card?.kind==='spell'&&chosenHits(card.effect)>1)){
  const contacts=hitEvents.map((event,i)=>({event,at:effectStart+travel+i*gap}))
  const last=contacts.at(-1)!.at
  const deathAt=events.some(e=>e.kind==='death'&&sameUnit(e.target,target))?last+DEATH_DELAY:undefined
  hunt={kind:'shots',target,contacts,settleAt:deathAt??last,deathAt}
 }
 const markedBefore=target&&options.before?.fighters[target.side].board[target.slot]
 const marked=!!(markedBefore&&markedBefore.uid===target?.uid&&markedBefore.marked)
 const replaced=target&&events.some(e=>e.kind==='summon'&&e.target.side===target.side&&e.target.slot===target.slot&&e.target.uid!==target.uid)
 const contactById=new Map(hunt?.contacts.map(c=>[c.event.id,c.at])??[])
 const push=(e:BattleEvent,c:Omit<Cue,'seed'>)=>{
  if(cues.length<MAX_CUES)cues.push({...c,seed:(e.revision*19+e.index*7)%257})
 }
 const tamer=enhanced&&play?.cardId==='VB3-PACK-02'
 const howl=enhanced&&!play&&events.find(e=>{
  if(e.kind!=='buff'||!e.source)return false
  const u=options.before?.fighters[e.source.side].board[e.source.slot]
  return u?.cardId==='VB3-PACK-04'&&u.uid===e.source.uid
 })
 if(tamer)contact=arrival+390
 if(howl&&howl.kind==='buff'){
  contact=550
  push(howl,{kind:'howl',from:'hero:'+howl.side,at:'hero:'+(1-howl.side),tint:'grove',start:0,duration:1250})
 }
 if(enhanced&&play?.cardId==='VB3-ASH-04'){
  contact=ECLIPSE_CONTACT
  push(play,{kind:'eclipse',from:'hero:'+play.side,at:'hero:'+(1-play.side),tint:'violet',start:0,duration:contact+AFTERGLOW})
  // Use the old uid, never a replacement in the same slot.
  for(const e of events){
   if(e.kind!=='damage'||e.target.kind!=='hero'||!e.source)continue
   const imp=options.before?.fighters[e.source.side].board[e.source.slot]
   if(imp?.cardId==='VB3-ASH-01'&&imp.uid===e.source.uid)
    push(e,{kind:'soul',from:targetKey(e.source),at:targetKey(e.target),tint:'flame',start:0,duration:contact+340})
  }
 }
 // Only end-of-turn triggers qualify. A normal attack by the same unit stays melee.
 const venomHits=new Set<string>()
 if(!play&&!attack&&enhanced&&options.before&&!events.some(e=>e.kind==='attack')){
  for(const e of events){
   if((e.kind!=='damage'&&e.kind!=='wardBreak')||e.source?.kind!=='unit')continue
   const caster=options.before.fighters[e.source.side].board[e.source.slot]
   if(!caster||caster.uid!==e.source.uid)continue
   const kind=caster.cardId==='VB3-VEN-01'?'cobra':caster.cardId==='VB3-VEN-02'?'acid':undefined
   if(!kind)continue
   contact=VENOM_CONTACT
   venomHits.add(e.id)
   push(e,{kind,at:targetKey(e.target),from:targetKey(e.source),tint:'blight',start:0,duration:contact+520})
  }
 }
 for(const e of events){
  if(e.kind==='attack'){
   contact=melee?.contact??175
   const attacker=options.before?.fighters[e.source.side].board[e.source.slot]
   if(enhanced&&attacker?.uid===e.source.uid&&['VB3-PACK-01','VB3-PACK-04'].includes(attacker.cardId))
    push(e,{kind:'claws',at:targetKey(e.target),tint:'grove',start:contact-45,duration:465})
   push(e,{kind:'strike',from:targetKey(e.source),at:targetKey(e.target),uid:e.source.uid,targetUid:e.target.kind==='unit'?e.target.uid:undefined,tint:'gold',start:0,duration:melee?MELEE_DURATION:340,melee:!!melee,maskHealth:fracture&&!!melee})
  }else if(e.kind==='play'&&directHeal){
   // Only actual restoration produces a stream, even when the spell targets the whole board.
   if(events.some(x=>x.kind==='heal'&&x.after.health>x.before.health))contact=effectStart+290
  }else if(e.kind==='play'&&e.target){
   if(card?.kind==='spell'&&card.effect.kind==='armorShot'){
    const row=card.effect.scope==='chosenRow'
    contact=row?350:295
    for(const hit of events){
     if((hit.kind==='damage'||hit.kind==='wardBreak')&&hit.target.side!==e.side){
      push(hit,{kind:row?'shell':'rail',from,at:targetKey(hit.target),tint:'gold',
       targetUid:hit.target.kind==='unit'?hit.target.uid:undefined,start:0,duration:contact+170})
     }
    }
    continue
   }
   if(storm){
    contact=200
    for(const hit of events){
     if((hit.kind==='damage'||hit.kind==='wardBreak')&&hit.target.kind==='unit')
      push(hit,{kind:'thunder',at:targetKey(hit.target),targetUid:hit.target.uid,start:0,duration:500,tint:'violet',strong:hit.kind==='damage'&&hit.amount>=3})
    }
    continue
   }
   if(hunt){
    contact=hunt.contacts[0]!.at
    for(const [i,hit] of hunt.contacts.entries()){
     const strong=i===hunt.contacts.length-1&&hunt.deathAt!==undefined
     push(hit.event,{kind:'huntShot',from,at:targetKey(hunt.target),targetUid:hunt.target.uid,tint:'gold',start:hit.at-travel,duration:blades?travel+355:travel,blade:blades?(i===0?1:-1):undefined,strong})
    }
    continue
   }
   if(enhanced&&e.cardId==='VB3-VEN-03'&&target){
    contact=HUNT_LOCK
    push(e,{kind:'dart',from,at:targetKey(target),tint:'blight',start:0,duration:contact})
    if(!markEvent)continue
   }
   if(markEvent&&target){
    contact=effectStart+HUNT_LOCK
    push(markEvent,{kind:'markLock',from,at:targetKey(target),targetUid:target.uid,tint:'gold',start:effectStart,duration:HUNT_LOCK+150})
    continue
   }
   if(enhanced&&((e.cardId==='VB2-042'&&e.target.kind!=='row')||(e.cardId==='VB2-034'&&e.target.kind==='row'))){
    const row=e.target.kind==='row'
    contact=row?300:360
    push(e,{kind:row?'vortex':'fireball',from,at:targetKey(e.target),tint:'flame',start:0,duration:contact+(row?435:375)})
    continue
   }
   const effect=events.find(x=>x.kind==='damage'||x.kind==='heal'||x.kind==='armor'||x.kind==='freeze'||x.kind==='ward'||x.kind==='buff')
   const start=e.slot===undefined?0:arrival||105
   contact=start+220
   if(!(frost&&(rowFreeze||effect?.kind==='freeze'&&!events.some(x=>x.kind==='damage'||x.kind==='heal'||x.kind==='armor'||x.kind==='ward'||x.kind==='buff'))))push(e,{kind:'bolt',from:e.slot===undefined?'hero:'+e.side:e.side+':'+e.slot,at:targetKey(e.target),tint:tintFor(effect?.kind??''),start,duration:220})
  }else if(e.kind==='summon'){
   const sameCellDeath=fracture&&events.some(d=>d.kind==='death'&&d.index<e.index&&d.target.side===e.target.side&&d.target.slot===e.target.slot&&d.target.uid!==e.target.uid)
   const start=(hunt&&e.index>(play?.index??-1)?hunt.settleAt:melee?.handoff??(sameCellDeath?contact+DEATH_DELAY:arrival))+Math.min(120,summonCount++*35)
   delays.set(e.id,start)
   const gate=enhanced&&(e.cardId==='VB3-ASH-01'||e.cardId==='VB3-ASH-03')
   const pack=enhanced&&e.cardId==='VB3-PACK-01'
   push(e,{kind:'summon',pack,side:e.side,at:targetKey(e.target),uid:e.target.uid,tint:'gold',start,duration:gate?1060:600,gate})
  }else if(e.kind==='death'){
   if(hunt&&sameUnit(e.target,hunt.target)){
    const start=hunt.deathAt!
    delays.set(e.id,start)
    if(!replaced)push(e,{kind:'huntDeath',from,at:targetKey(e.target),uid:e.target.uid,targetUid:e.target.uid,tint:'gold',start,duration:275,marked,strong:true})
    continue
   }
   const start=(hunt?.settleAt??contact)+DEATH_DELAY
   delays.set(e.id,start)
   // Do not hand an old portrait to the canvas over a newly occupied cell.
   // A dead attacker may still be drawn at the collision, away from its slot.
   if(fracture)deathHandoff=start
   if((melee||fracture)&&replacedUnit(e.target)&&!(melee&&sameUnit(e.target,melee.source)))continue
   const damage=fracture?events.slice().reverse().find(d=>d.kind==='damage'&&d.index<e.index&&sameUnit(d.target,e.target)):undefined
   const cause=damage&&damage.kind==='damage'&&damage.source?targetKey(damage.source):from
   push(e,{kind:'death',at:targetKey(e.target),uid:e.target.uid,tint:'flame',start,duration:fracture?FRACTURE_MS:440,
    fracture,from:fracture?cause:undefined,side:e.target.side})
  }else if(e.kind==='armorSpent'){
   delays.set(e.id,contact)
   push(e,{kind:'impact',at:targetKey(e.target),tint:'steel',start:contact,duration:480,armorBroken:e.after.armor===0})
  }else if(e.kind==='damage'||e.kind==='heal'||e.kind==='armor'){
   const amount=e.kind==='damage'?e.before.health+e.before.armor-e.after.health-e.after.armor:e.kind==='heal'?e.after.health-e.before.health:e.after.armor-e.before.armor
   if(amount<=0)continue
   const shot=contactById.get(e.id)
   if(shot!==undefined&&hunt){
    const strong=shot===hunt.contacts.at(-1)?.at&&hunt.deathAt!==undefined
    delays.set(e.id,shot)
    push(e,{kind:'huntHit',from,at:targetKey(e.target),targetUid:hunt.target.uid,tint:'gold',start:shot,duration:strong?(replaced?DEATH_DELAY:210):148,strong})
   }else{
    const at=hunt?.settleAt??contact
    if(e.kind==='damage'&&e.target.kind==='hero'&&e.before.armor>e.after.armor){
     delays.set(e.id,at)
     push(e,{kind:'impact',at:targetKey(e.target),tint:'steel',start:at,duration:480,armorBroken:e.after.armor===0})
     continue
    }
    if(melee?.contacts.includes(e.id)){
     delays.set(e.id,at)
     // The single collision cue supplies the light for both damage events.
     continue
    }
    delays.set(e.id,at)
    if(e.kind==='heal'){
     const destination=targetKey(e.target)
     if(directHeal&&from&&from!==destination){
      push(e,{kind:'lifeStream',at:destination,from,tint:'grove',start:effectStart,duration:at-effectStart})
     }
     push(e,{kind:'heal',at:destination,tint:'grove',start:at,duration:740,strong:amount>=3})
     continue
    }
    if(e.kind==='damage'&&(venomHits.has(e.id)||storm||cues.some(c=>c.kind==='fireball'||c.kind==='vortex')))continue
    push(e,{kind:e.kind==='damage'?'impact':e.kind,at:targetKey(e.target),tint:squall?'ice':tintFor(e.kind),start:at,duration:e.kind==='damage'?390:520})
   }
  }else if(e.kind==='wardBreak'||e.kind==='ward'||e.kind==='freeze'||e.kind==='buff'){
   const shot=contactById.get(e.id)
   const at=shot??hunt?.settleAt??contact
   delays.set(e.id,at)
   if(frost&&e.kind==='freeze')continue
   if(e.kind==='buff'){
    const gainAttack=Math.max(0,e.after.attack-e.before.attack)
    const gainHealth=Math.max(0,e.after.maxHealth-e.before.maxHealth)
    if(!gainAttack&&!gainHealth||replacedUnit(e.target)||events.some(d=>d.kind==='death'&&sameUnit(e.target,d.target)))continue
    if(tamer&&e.source)push(e,{kind:'packCall',from:targetKey(e.source),at:targetKey(e.target),tint:'grove',start:arrival,duration:645})
    const prev=cues.find(c=>c.kind==='buff'&&c.targetUid===e.target.uid)
    if(prev){
     prev.gainAttack=(prev.gainAttack??0)+gainAttack
     prev.gainHealth=(prev.gainHealth??0)+gainHealth
     prev.strong=true
    }else push(e,{kind:'buff',pack:tamer||!!howl,at:targetKey(e.target),targetUid:e.target.uid,tint:'gold',start:at,duration:810,gainAttack,gainHealth,strong:gainAttack+gainHealth>2})
    continue
   }
   const meleeWard=e.kind==='wardBreak'&&melee?.contacts.includes(e.id)
   push(e,{kind:shot!==undefined?'huntWard':meleeWard?'meleeWard':e.kind,from:shot!==undefined?from:e.source?targetKey(e.source):from,at:targetKey(e.target),targetUid:e.target.uid,tint:shot!==undefined||meleeWard?'steel':tintFor(e.kind),start:at,duration:shot!==undefined?160:meleeWard?(replacedUnit(e.target)?DEATH_DELAY:445):520})
  }
 }
 if(frost&&options.after){
  const ice=frostFeedback(events,options.before,options.after,hunt?.settleAt??contact,rowFreeze)
  cues.push(...ice.slice(0,Math.max(0,MAX_CUES-cues.length)))
 }
 return {landing,contact,cues,delays,hunt,melee,deathHandoff,departures,frostState:options.after?frostState(options.after):undefined,duration:Math.max(deathHandoff??0,hunt?.settleAt??0,0,...cues.map(c=>c.start+c.duration))}
}
