import { clamp, ease, type Point } from './light.ts'
import { DEATH_DELAY, MELEE_CONTACT, MELEE_DURATION, MELEE_HOLD, type FxPlan } from './plan.ts'

// Offsets are measured along the attack axis. The collision leaves enough
// separation for two portraits if both units die.
export function meleePose(ms:number, contact:number, duration:number, distance:number,
                          radii:number, attackerDead:boolean, targetDead:boolean) {
 const travel=Math.max(distance*.28,distance-radii*.9)
 const after=ms-contact
 const windup=contact*.32
 const back=Math.min(9,distance*.09)
 const advance=ms<windup ? -back*ease(ms/windup)
  : after<0 ? -back+(travel+back)*((ms-windup)/(contact-windup))**2
  : attackerDead ? travel : travel*(1-ease(after/(duration-contact)))
 const recoil=7*ease(after/DEATH_DELAY)*(targetDead?1:1-ease((after-DEATH_DELAY)/(duration-contact-DEATH_DELAY)))
 return {advance,recoil}
}

// FX-02: wind-up, grounded contact, short hit-stop, then settle.
// The collision gap comes from the actual portraits, not a slot or card ID.
export function kineticPose(ms:number,distance:number,radii:number,attackerDead=false,targetDead=false){
 const approach=Math.max(0,distance-radii-1)
 const back=Math.min(8,distance*.065)
 const windup=64,after=ms-MELEE_CONTACT
 const returnStart=MELEE_CONTACT+MELEE_HOLD
 const returning=ease((ms-returnStart)/(MELEE_DURATION-returnStart))
 let advance=0,lift=0,scale=1
 if(ms<windup){
  const t=ease(ms/windup)
  advance=-back*t;lift=7*t;scale=1+.055*t
 }else if(after<0){
  const t=clamp((ms-windup)/(MELEE_CONTACT-windup))
  advance=-back+(approach+back)*t*t
  lift=7*(1-t*t);scale=1+.055*(1-t*t)
 }else if(ms<=returnStart||attackerDead){
  advance=approach
 }else{
  advance=approach*(1-returning)
  lift=4.5*Math.sin(Math.PI*returning)
  scale=1+.025*Math.sin(Math.PI*returning)
 }
 const recoil=6*ease(after/24)*(targetDead?1:1-ease((after-24)/(MELEE_DURATION-MELEE_CONTACT-24)))
 return {advance,lift,scale,recoil}
}

// Repeated hits on the same target must not share a transform.
const owners=new WeakMap<HTMLElement,symbol>()
const slotOwners=new WeakMap<HTMLElement,symbol>()

function kineticMotion(root:HTMLElement,source:HTMLElement,target:HTMLElement,plan:FxPlan,anchors:Map<string,Point>){
 const strike=plan.cues.find(c=>c.kind==='strike')!,melee=plan.melee!
 const from=strike.from!,at=strike.at
 const owner=Symbol()
 const sourceSlot=source.parentElement!,targetSlot=target.parentElement!
 const box=root.getBoundingClientRect()
 const center=(node:HTMLElement)=>{
  node.style.translate='';node.style.scale=''
  const rect=node.getBoundingClientRect()
  return {x:rect.left-box.left+rect.width/2,y:rect.top-box.top+rect.height/2,r:Math.min(rect.width,rect.height)*.48}
 }
 const a=center(source),b=center(target)
 for(const node of [source,target])owners.set(node,owner)
 for(const slot of [sourceSlot,targetSlot])slotOwners.set(slot,owner)
 sourceSlot.dataset.meleeLift='true'
 const distance=Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))
 const x=(b.x-a.x)/distance,y=(b.y-a.y)/distance
 const health=(node:HTMLElement)=>{
  const badge=node.querySelector<HTMLElement>('.unit-hp')??node.parentElement?.querySelector<HTMLElement>('.hero-health')
  if(!badge)return
  const rect=badge.getBoundingClientRect()
  return {point:{x:rect.left-box.left+rect.width/2,y:rect.top-box.top+rect.height/2,r:Math.max(rect.width,rect.height)/2},fixed:badge.parentElement!==node}
 }
 const sourceHealth=health(source),targetHealth=health(target)
 const radii=a.r+b.r,contact=kineticPose(MELEE_CONTACT,distance,radii)
 anchors.set('strike-origin',a)
 // Same-batch death summons use the cell's grounded position, not the old uid's moving anchor.
 anchors.set('slot-home:'+from,a);anchors.set('slot-home:'+at,b)
 anchors.set('strike-contact',{x:a.x+x*(contact.advance+a.r+.5),y:a.y+y*(contact.advance+a.r+.5),r:Math.min(a.r,b.r)})
 const set=(node:HTMLElement,key:string,home:Point,offset:number,lift:number,scale:number,sign:number)=>{
  const dx=x*offset,dy=y*offset-lift
  if(owners.get(node)===owner){
   node.style.translate=dx||dy?dx+'px '+dy+'px':''
   node.style.scale=scale!==1?String(scale):''
  }
  const slot=node.parentElement??(node===source?sourceSlot:targetSlot)
  if(slotOwners.get(slot)===owner){
   // Let a floating number follow its own portrait; put it away from the seam.
   slot.style.setProperty('--melee-label-x',(dx+sign*x*5)+'px')
   slot.style.setProperty('--melee-label-y',(dy+sign*y*5)+'px')
  }
  anchors.set(key,{x:home.x+dx,y:home.y+dy,r:home.r*scale})
  const hp=node===source?sourceHealth:targetHealth
  if(hp){
   const h=hp.point
   anchors.set('health:'+key,hp.fixed?h:{x:home.x+(h.x-home.x)*scale+dx,y:home.y+(h.y-home.y)*scale+dy,r:h.r*scale})
  }
 }
 const clearSlot=(slot:HTMLElement)=>{
  if(slotOwners.get(slot)!==owner)return
  delete slot.dataset.meleeLift
  for(const key of ['--melee-label-x','--melee-label-y','--melee-ground-x','--melee-ground-y','--melee-shadow-scale'])slot.style.removeProperty(key)
  slotOwners.delete(slot)
 }
 return (ms:number)=>{
  const done=ms>=MELEE_DURATION
  const pose=kineticPose(ms,distance,radii,melee.sourceDead,melee.targetDead)
  set(source,from,a,pose.advance,pose.lift,pose.scale,-1)
  set(target,at,b,pose.recoil,0,1,1)
  if(slotOwners.get(sourceSlot)===owner){
   sourceSlot.style.setProperty('--melee-ground-x',x*pose.advance+'px')
   sourceSlot.style.setProperty('--melee-ground-y',y*pose.advance+'px')
   sourceSlot.style.setProperty('--melee-shadow-scale',String(1+pose.lift*.035))
   if(!source.isConnected)delete sourceSlot.dataset.meleeLift
  }
  if(done){
   // Keep departed anchors at the collision for the unchanged death painter,
   // but always release all DOM styling even on cancellation/resize.
   for(const node of [source,target])if(owners.get(node)===owner){
    node.style.translate='';node.style.scale='';owners.delete(node)
   }
   clearSlot(sourceSlot);clearSlot(targetSlot)
  }
  return done
 }
}

export function meleeMotion(root:HTMLElement,plan:FxPlan,anchors:Map<string,Point>){
 const strike=plan.cues.find(c=>c.kind==='strike')
 if(!strike?.from)return
 const {from,at,duration}=strike
 const source=root.querySelector<HTMLElement>(`[data-slot="${from}"][data-unit-uid="${strike.uid}"] .unit-portrait`)
 const target=root.querySelector<HTMLElement>(at.startsWith('hero:')?
  `[data-hero="${at.slice(5)}"] img`:`[data-slot="${at}"][data-unit-uid="${strike.targetUid}"] .unit-portrait`)
 if(!source||!target)return
 if(plan.melee)return kineticMotion(root,source,target,plan,anchors)
 // A portrait can be taller than its grid cell on a narrow screen.
 const owner=Symbol()
 for(const node of [source,target]){
  node.style.translate=''
  owners.set(node,owner)
 }
 const box=root.getBoundingClientRect()
 const center=(node:HTMLElement)=>{
  const rect=node.getBoundingClientRect()
  return {x:rect.left-box.left+rect.width/2,y:rect.top-box.top+rect.height/2,r:Math.min(rect.width,rect.height)*.48}
 }
 const a=center(source),b=center(target)
 const killed=(uid?:number)=>uid!==undefined&&plan.cues.some(c=>c.kind==='death'&&c.uid===uid)
 const dead=killed(strike.uid),victimDead=killed(strike.targetUid)
 const distance=Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))
 const x=(b.x-a.x)/distance,y=(b.y-a.y)/distance
 anchors.set('strike-origin',a)
 const move=(node:HTMLElement,key:string,home:Point)=>{
  const labels=node.parentElement!.querySelectorAll<HTMLElement>('.event-float')
  return (offset:number)=>{
   const dx=x*offset,dy=y*offset
   const shift=offset?dx+'px '+dy+'px':''
   if(owners.get(node)===owner)node.style.translate=shift
   for(const label of labels)label.style.translate=shift
   anchors.set(key,{x:home.x+dx,y:home.y+dy,r:home.r})
  }
 }
 const attack=move(source,from,a),recoil=move(target,at,b)
 return (ms:number)=>{
  const pose=meleePose(ms,plan.contact,duration,distance,a.r+b.r,dead,victimDead)
  attack(pose.advance)
  recoil(pose.recoil)
  return ms>=duration
 }
}


// Bounded local recoil from the same FX clock. No board movement or extra loop.
// The uid selector and shared transform ownership reject replaced tokens.
export function huntMotion(root:HTMLElement,plan:FxPlan,anchors:Map<string,Point>){
 const hunt=plan.hunt,shot=plan.cues.find(c=>c.kind==='huntShot')
 if(!hunt||!shot?.from)return
 const {at,from,targetUid}=shot,a=anchors.get(from),b=anchors.get(at)
 const node=root.querySelector<HTMLElement>(`[data-slot="${at}"][data-unit-uid="${targetUid}"] .unit-portrait`)
 if(!node||!a||!b)return
 const owner=Symbol();owners.set(node,owner);node.style.translate=''
 const distance=Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),x=(b.x-a.x)/distance,y=(b.y-a.y)/distance
 const last=hunt.contacts.at(-1)!.at+125
 return (ms:number)=>{
  let recoil=0
  for(const hit of hunt.contacts){
   const age=ms-hit.at
   if(age>=0&&age<125)recoil=Math.max(recoil,Math.min(3,b.r*.095)*ease(age/22)*(1-ease((age-22)/103)))
  }
  if(owners.get(node)===owner)node.style.translate=recoil?`${x*recoil}px ${y*recoil}px`:''
  return ms>=last
 }
}
