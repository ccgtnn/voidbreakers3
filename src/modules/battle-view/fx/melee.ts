import { ease, type Point } from './light.ts'
import { DEATH_DELAY, type FxPlan } from './plan.ts'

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

// Repeated hits on the same target must not share a transform.
const owners=new WeakMap<HTMLElement,symbol>()
export function meleeMotion(root:HTMLElement,plan:FxPlan,anchors:Map<string,Point>){
 const strike=plan.cues.find(c=>c.kind==='strike')
 if(!strike?.from)return
 const {from,at,duration}=strike
 const source=root.querySelector<HTMLElement>(`[data-slot="${from}"][data-unit-uid="${strike.uid}"] .unit-portrait`)
 const target=root.querySelector<HTMLElement>(at.startsWith('hero:')?
  `[data-hero="${at.slice(5)}"] img`:`[data-slot="${at}"][data-unit-uid="${strike.targetUid}"] .unit-portrait`)
 if(!source||!target)return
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
