import sun from './solar.webp'
import spiral from './whirl.webp'
import {clamp,ease,envelope,glow,n,out,tau,type Scene,type Point} from './light'
import type {Cue} from './plan'

function sprite(src:string){
 const image=new Image()
 image.src=src
 return image
}
const orb=sprite(sun), swirl=sprite(spiral)
let plume:HTMLCanvasElement|undefined
// Feather once in texture space, so rotation never reveals a square corner.
function fireAtlas(){
 if(plume||!swirl.naturalWidth)return plume
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=384
 const g=canvas.getContext('2d')
 if(!g)return
 g.drawImage(swirl,0,0,384,384)
 const mask=g.createRadialGradient(192,192,0,192,192,192)
 mask.addColorStop(0,'#0007')
 mask.addColorStop(.56,'#000')
 mask.addColorStop(.77,'#000e')
 mask.addColorStop(1,'#0000')
 g.globalCompositeOperation='destination-in'
 g.fillStyle=mask;g.fillRect(0,0,384,384)
 plume=canvas
 return plume
}

// Time comes from the shared battle clock. Ember paths are stable on dropped frames.
export function paintFire(s:Scene,c:Cue,from:Point,p:Point,t:number,contact:number,anchors:ReadonlyMap<string,Point>){
 const {g,seed}=s,ms=t*c.duration,r=p.r
 const u=clamp(ms/contact),after=clamp((ms-contact)/(c.duration-contact))
 const row=c.kind==='vortex'
 if(row){
  const [side,,lane]=c.at.split(':')
  const base=Number(lane)*4
  const first=anchors.get(side+':'+base),last=anchors.get(side+':'+(base+3))
  const reach=first&&last?Math.abs(first.x-last.x)/2:r*3.45
  const atlas=fireAtlas()
  g.translate(p.x,p.y)
  // A single core splits into two counter-rotating fronts. Only the distance
  // travelled depends on row width. Every flame stamp stays square.
  const travel=(v:number)=>ease((v-.18)/.95)
  const split=travel(ms/contact)
  const power=envelope(t,.22,.62)
  const angle=seed*.47+t*6.4
  const stamp=(x:number,y:number,size:number,a:number,opacity:number)=>{
   if(!atlas||opacity<=0)return
   g.save()
   g.translate(x,y);g.rotate(a);g.globalAlpha=opacity
   g.drawImage(atlas,-size,-size,2*size,2*size)
   g.restore()
  }
  const core=1-ease((u-.21)/.5)
  const size=r*(.36+.81*out(u/.46))
  glow(s,'flame',0,0,size,power*core)
  stamp(0,0,size,angle,power*core)
  for(const dir of [-1,1]){
   const front=power*ease((u-.2)/.33)
   const position=dir*reach*split
   // Detached curls cool where the front passed, then lift away.
   for(let i=0;i<9;i++){
    const v=i/9,age=(ms-contact*(.18+.95*Math.acos(1-2*v)/Math.PI))/310
    if(age<=0||age>=1)continue
    const k=seed+i*7+dir
    const x=dir*reach*v,y=r*((n(k)-.5)*.72-age*.25)
    const fade=envelope(age,.22,.85)
    glow(s,'flame',x,y,r*.86,fade*.58)
    stamp(x,y,r*(.53+.29*n(k+9))*(1-age*.41),n(k)*tau+dir*age*3,.57*fade)
   }
   const radius=r*(.93+.15*Math.sin(u*Math.PI)-.26*after)
   glow(s,'flame',position,0,r*1.12,front*.64)
   stamp(position,0,radius,dir*angle,front*.94)
   for(let i=0;i<(s.light?12:23);i++){
    const k=seed+dir*(i+1),lag=n(k)*.54
    const a=n(k+30)*tau+dir*t*7
    const d=r*(.35+.52*n(k+72))
    const x=dir*reach*travel(ms/contact-lag)+Math.cos(a)*d
    const y=Math.sin(a)*d*(1-.42*after)-r*after*.35
    glow(s,'gold',x,y,r*(.07+.13*n(k+4)),front,r*.07)
   }
  }
  return
 }
 const dx=p.x-from.x,dy=p.y-from.y,len=Math.max(1,Math.hypot(dx,dy))
 const arc=Math.min(42,len*.19)*(dx<0?1:-1)
 const path=(v:number)=>{
  const bend=Math.sin(v*Math.PI)*arc
  return {x:from.x+dx*v-dy*bend/len,y:from.y+dy*v+dx*bend/len}
 }
 const travel=clamp((u-.18)/.82)**1.55
 const pos=path(travel),prev=path(travel-.035)
 const a=Math.atan2(pos.y-prev.y,pos.x-prev.x)
 const strength=ease(u/.23)*(1-ease(after/.32))
 for(let i=0;i<(s.light?18:32);i++){
  const age=n(seed+i),v=travel-age*.57
  if(v<0)continue
  const q=path(v),spread=r*age
  glow(s,i%3?'flame':'gold',q.x+spread*(n(i)-.5),q.y+spread*(n(i+44)-.5),r*(i%4?.12:.7),strength*(1-age))
 }
 glow(s,'flame',pos.x,pos.y,r*2.35,strength)
 if(orb.naturalWidth&&strength>0){
  const size=r*(.65+1.55*out(u/.45)+.65*out(after/.28))
  g.save();g.translate(pos.x,pos.y);g.rotate(a)
  g.globalAlpha=strength
  g.drawImage(orb,-size*.735,-size*.5,size,size)
  g.restore()
 }
 if(ms<contact)return
 glow(s,'gold',p.x,p.y,r*2.15,(1-after)**5)
 for(let i=0;i<(s.light?14:29);i++){
  const angle=i*2.4+seed,dist=r*out(after)*(.6+n(seed+i)*1.82)
  g.save()
  g.translate(p.x+Math.cos(angle)*dist,p.y+Math.sin(angle)*dist+r*after*after*.7)
  g.rotate(angle)
  glow(s,i%2?'gold':'flame',0,0,r*(.15+.5*(1-after)),1-ease(after),r*.09)
  g.restore()
 }
}
