import {paintCoin} from './coinPaint'
import {COIN_TEXTURE} from './coinFlight'
import {tracks,call,blessing,howl,claw} from './pack'
import eyeUrl from './eclipse.webp'
import {gate,eclipse,soul} from './eclipse'
import {blade,dart,venom} from './venom'
import {ordnance} from './ordnance'
import {thunder} from './thunder'
import {ascend} from './ascension'
import {paintArmor} from './armor'
import {lifeStream,restoreLife} from './healing'
import {paintFire} from './fire'
import {aegis} from './aegis'
import type { Cue } from './plan'
import {excludeEllipse,paintFracture,type FractureFrame} from './fracture'
import { burst, clamp, colors, ease, envelope, glow, n, out, ring, snowflake, star, shard, tau } from './light'
import type { Point, Scene } from './light'

const eye=new Image()
eye.src=eyeUrl

export type Anchors=ReadonlyMap<string,Point>
export type Portraits=ReadonlyMap<number,HTMLImageElement>
function portrait(s:Scene,p:Point,img:HTMLImageElement|undefined,alpha:number){
 if(!img?.complete||!img.naturalWidth)return
 const {g}=s,r=p.r,size=r*2,iw=img.naturalWidth,ih=img.naturalHeight,side=Math.min(iw,ih)
 g.save();g.globalAlpha*=alpha;g.beginPath();g.arc(p.x,p.y,r,0,tau);g.clip()
 g.drawImage(img,(iw-side)/2,(ih-side)*.4,side,side,p.x-r,p.y-r,size,size);g.restore()
 g.save();g.globalAlpha*=alpha;ring(g,p.x,p.y,r,'#ecc992',1.8);g.restore()
}
function trail(s:Scene,from:Point,to:Point,t:number,tint:Cue['tint'],arc:number){
 const {g}=s,[base,mid,hi]=colors[tint],dx=to.x-from.x,dy=to.y-from.y,d=Math.max(1,Math.hypot(dx,dy))
 const sample=(v:number)=>({x:from.x+dx*v-dy/d*Math.sin(v*Math.PI)*arc,y:from.y+dy*v+dx/d*Math.sin(v*Math.PI)*arc})
 const head=sample(t)
 for(let i=9;i>=0;i--){
  const v=Math.max(0,t-i*.032),p=sample(v),q=sample(Math.max(0,v-.035)),r=1-i/10
  g.lineCap='round';g.beginPath();g.moveTo(q.x,q.y);g.lineTo(p.x,p.y);g.strokeStyle=i>3?base:mid;g.lineWidth=1+6*r;g.globalAlpha=r*.7;g.stroke()
  if(i%3===0)glow(s,tint,p.x,p.y,13*r,.8)
 }
 g.globalAlpha=1;glow(s,tint,head.x,head.y,23,1);star(g,head.x,head.y,5,hi)
}
// Copper and pale amber, distinct from legal-target green and from generic fire bolts.
function sightFragment(s:Scene,p:Point,angle:number,radius:number,alpha:number){
 const {g}=s
 g.save();g.translate(p.x,p.y);g.rotate(angle);g.globalAlpha*=alpha
 g.lineCap='round';g.lineJoin='miter'
 // Bevel, narrow bright edge and engraved notch.
 g.beginPath();g.moveTo(radius+5,-12);g.lineTo(radius,-7);g.lineTo(radius,7);g.lineTo(radius+5,12)
 g.strokeStyle='#63351d';g.lineWidth=5;g.stroke()
 g.strokeStyle='#c08142';g.lineWidth=2.6;g.stroke()
 g.beginPath();g.moveTo(radius+4,-11);g.lineTo(radius+1,-7);g.lineTo(radius+1,6)
 g.strokeStyle='#ffe2a0';g.lineWidth=.9;g.stroke()
 g.beginPath();g.moveTo(radius-1,0);g.lineTo(radius-5,0);g.strokeStyle='#f5b45c';g.lineWidth=1.3;g.stroke()
 g.restore()
}
// Keep the three pieces above the stat orbs at the bottom of the portrait.
const sightAngles=[-Math.PI/2,-.13,-Math.PI+.13] as const
function huntLock(s:Scene,p:Point,t:number){
 const {g}=s,r=p.r,close=out(t/.67),fade=1-ease((t-.68)/.32)
 const rotate=(1-close)*.46
 for(let i=0;i<3;i++){
  const a=sightAngles[i]!+rotate*(i===1?-1:1)
  sightFragment(s,p,a,r*(1.08+.60*(1-close)),fade*ease(t/.12))
 }
 const glint=clamp((t-.58)/.33)
 if(glint>0&&glint<1){
  const a=-2.55+glint*2.1,x=p.x+Math.cos(a)*r*1.04,y=p.y+Math.sin(a)*r*1.04
  g.globalAlpha=Math.sin(Math.PI*glint)*.94
  ring(g,p.x,p.y,r*1.08,'#ffd99a',1.7,a-.26,a+.13)
  glow(s,'gold',x,y,r*.34,.95);star(g,x,y,4.2,'#fff3cb')
 }
}
function huntShot(s:Scene,c:Cue,from:Point,p:Point,t:number){
 const {g}=s,dx=p.x-from.x,dy=p.y-from.y,d=Math.max(1,Math.hypot(dx,dy)),x=dx/d,y=dy/d
 const origin={x:from.x+x*from.r*.55,y:from.y+y*from.r*.55}
 const u=t*t*(2-t),head={x:origin.x+(p.x-origin.x)*u,y:origin.y+(p.y-origin.y)*u}
 const len=Math.min(54,d*u),tail={x:head.x-x*len,y:head.y-y*len}
 const nx=-y,ny=x
 for(const [w,alpha,color] of [[5.5,.38,'#bf592d'],[3,.8,'#f5ad58'],[1.15,.95,'#fff5c9']] as const){
  g.globalAlpha=alpha*ease(t/.07);g.fillStyle=color
  g.beginPath();g.moveTo(tail.x,tail.y);g.lineTo(head.x+nx*w,head.y+ny*w);g.lineTo(head.x-nx*w,head.y-ny*w);g.closePath();g.fill()
 }
 g.globalAlpha=1;glow(s,'gold',head.x,head.y,12+(c.strong?3:0),.95)
 g.save();g.translate(head.x,head.y);g.rotate(Math.atan2(y,x));g.fillStyle='#fff7db';g.beginPath();g.moveTo(5,0);g.lineTo(-5,-1.7);g.lineTo(-8,0);g.lineTo(-5,1.7);g.closePath();g.fill();g.restore()
 if(t<.4){const k=1-t/.4;glow(s,'gold',origin.x,origin.y,19,k*.7);g.globalAlpha=k;star(g,origin.x,origin.y,5,'#fff2c7')}
}
function huntImpact(s:Scene,c:Cue,p:Point,from:Point|undefined,t:number){
 const {g}=s,r=p.r,a=from?Math.atan2(p.y-from.y,p.x-from.x):-Math.PI/2
 const tint='gold',energy=c.strong?1.22:1
 g.globalAlpha=(1-ease(t/.5))*.9
 glow(s,tint,p.x,p.y,r*.86*energy,.95)
 g.save();g.translate(p.x,p.y);g.rotate(a);g.strokeStyle='#fff5d4';g.lineWidth=2.1*energy
 g.beginPath();g.moveTo(-r*.5,0);g.lineTo(r*.65,0);g.moveTo(0,-r*.39);g.lineTo(0,r*.39);g.stroke();g.restore()
 g.globalAlpha=(1-t)*.62
 ring(g,p.x,p.y,r*(.35+out(t)*.8),'#f5b266',1.5)
 const count=s.light?5:c.strong?11:8
 for(let i=0;i<count;i++){
  const k=c.seed+i*13,angle=a+(n(k)-.5)*1.95,dist=r*(.18+out(t)*(1.05+n(k+3)*.7))*energy
  const dx=Math.cos(angle),dy=Math.sin(angle),x=p.x+dx*dist,y=p.y+dy*dist
  g.globalAlpha=(1-t)**1.35
  {
   const len=(3+7*n(k+8))*(1-t*.55)
   g.strokeStyle=i%3?'#ed9d4c':'#fff3c3';g.lineWidth=i%3?1.1:1.7;g.lineCap='round'
   g.beginPath();g.moveTo(x-dx*len,y-dy*len);g.lineTo(x,y);g.stroke()
  }
 }
}
function huntDeath(s:Scene,c:Cue,p:Point,from:Point|undefined,img:HTMLImageElement|undefined,t:number){
 const {g}=s,r=p.r,a=from?Math.atan2(p.y-from.y,p.x-from.x):-Math.PI/2,dx=Math.cos(a),dy=Math.sin(a)
 const fade=(1-ease(t/.63))*.92
 portrait(s,{x:p.x+dx*t*4,y:p.y+dy*t*4,r:r*(1-t*.2)},img,fade)
 if(c.marked)for(let i=0;i<3;i++){
  const angle=sightAngles[i]!,k=out(t),nx=Math.cos(angle),ny=Math.sin(angle)
  const q={x:p.x+dx*k*r*.85+nx*k*r*.30,y:p.y+dy*k*r*.85+ny*k*r*.30,r}
  sightFragment(s,q,angle+(i%2?1:-1)*t*.85,r*(1.05+t*.12),1-ease(t))
 }
 g.globalAlpha=(1-t)*.62;glow(s,'gold',p.x+dx*t*r*.4,p.y+dy*t*r*.4,r*1.25*(1-t*.5),.6)
 for(let i=0;i<(s.light?5:10);i++){
  const k=c.seed+i*11,angle=a+(n(k)-.5)*1.98,dist=out(t)*r*(.85+n(k+3)*1.08)
  const x=p.x+Math.cos(angle)*dist,y=p.y+Math.sin(angle)*dist+t*t*r*.18
  const size=r*(.09+.15*n(k+5))*(1-t*.7)
  g.globalAlpha=(1-t)**1.55
  shard(g,x,y,angle+t*(i%2?2:-2),size,'gold')
  if(i%3===0)glow(s,'gold',x,y,size*2,.65)
 }
}
// A restrained, directional seam flash. The token itself carries the motion;
// these are only a narrow accelerating wake and short fragments of edge light.
function kineticStrike(s:Scene,c:Cue,t:number,a:Point,b:Point,home:Point,seam:Point,contact:number){
 const {g}=s,ms=t*c.duration,dx=b.x-home.x,dy=b.y-home.y,d=Math.max(1,Math.hypot(dx,dy)),x=dx/d,y=dy/d,nx=-y,ny=x
 const r=seam.r
 if(ms<contact){
  const power=ease((ms-contact+95)/95)
  if(power<=0)return
  const tail=Math.min(39,a.r*1.15)*power
  for(const [offset,w,alpha,color] of [[-.30,1.3,.55,'#ffc384'],[.17,2.2,.36,'#df8844'],[.42,.8,.65,'#ffe7bc']] as const){
   const ex=a.x-x*a.r*.74+nx*a.r*offset,ey=a.y-y*a.r*.74+ny*a.r*offset
   g.globalAlpha=alpha*power;g.fillStyle=color
   g.beginPath();g.moveTo(ex-x*tail,ey-y*tail);g.lineTo(ex+nx*w,ey+ny*w);g.lineTo(ex-nx*w,ey-ny*w);g.closePath();g.fill()
  }
  g.globalAlpha=1
  glow(s,'gold',a.x+x*a.r*.85,a.y+y*a.r*.85,7,power*.62)
  return
 }
 const age=ms-contact,hot=1-ease(age/84),k=clamp(age/185)
 if(age<95){
  g.globalAlpha=hot
  glow(s,'gold',seam.x,seam.y,r*.95,1,r*.95)
  glow(s,'gold',seam.x,seam.y,r*.37,.9)
  g.save();g.translate(seam.x,seam.y);g.rotate(Math.atan2(y,x))
  // Narrow beveled contact slash, oriented ACROSS the collision axis.
  const h=r*.69*(.8+ease(age/34)*.28)
  g.beginPath();g.moveTo(-2,-h);g.quadraticCurveTo(6,0,1,h);g.lineTo(-2,h*.48);g.quadraticCurveTo(2,0,-2,-h)
  g.fillStyle='#f6bd70';g.fill()
  g.beginPath();g.moveTo(-1,-h*.9);g.quadraticCurveTo(3,0,0,h*.8);g.strokeStyle='#fff5d8';g.lineWidth=2.5;g.stroke()
  g.restore()
  g.globalAlpha=hot;star(g,seam.x,seam.y,8,'#fff9e2')
  g.globalAlpha=hot*.65;ring(g,seam.x,seam.y,r*(.21+out(age/95)*.46),'#f5bf79',1.2,Math.atan2(y,x)-1.05,Math.atan2(y,x)+1.05)
 }
 if(k>=1)return
 for(let i=0;i<(s.light?7:12);i++){
  const q=c.seed+i*17,angle=Math.atan2(y,x)+(n(q)-.5)*2.65+(i%4===0?Math.PI:0)
  const dist=(r*.16+out(k)*(r*.85+n(q+2)*r*.65))
  const vx=Math.cos(angle),vy=Math.sin(angle)
  const px=seam.x+vx*dist,py=seam.y+vy*dist+k*k*7
  const len=(4+7.5*n(q+7))*(1-k*.7)
  g.globalAlpha=(1-k)**1.45
  g.beginPath();g.moveTo(px-vx*len,py-vy*len);g.lineTo(px,py)
  g.strokeStyle=i%3===0?'#fff0c7':'#ed9d51';g.lineWidth=i%3===0?1.6:.9;g.lineCap='round';g.stroke()
 }
}
export function paint(s:Scene,c:Cue,t:number,anchors:Anchors,images:Portraits,contact:number,fractures?:ReadonlyMap<number,FractureFrame>){
 const p=(c.kind==='summon'?anchors.get('slot-home:'+c.at):undefined)??anchors.get(c.at)
 if(!p)return
 const {g}=s,from=c.from?anchors.get(c.from):undefined,r=p.r,[,mid,hi]=colors[c.tint]
 g.save()
 if(c.kind==='coin'&&from)paintCoin(s,{start:from,floor:anchors.get('coin-floor')!,mana:p},t*c.duration,images.get(COIN_TEXTURE))
 else if(c.kind==='summon'&&c.pack)tracks(s,p,t,c.side===1)
 else if(c.kind==='howl'&&from)howl(s,from,p,t)
 else if(c.kind==='claws')claw(s,p,t)
 else if(c.kind==='packCall'&&from)call(s,from,p,t)
 else if(c.kind==='summon'&&c.gate)gate(s,p,t)
 else if(c.kind==='eclipse'&&from)eclipse(s,from,p,t*c.duration,eye)
 else if(c.kind==='soul'&&from)soul(s,from,p,t*c.duration)
 else if(c.kind==='huntShot'&&c.blade)blade(s,p,t*c.duration,c.blade)
 else if(c.kind==='dart'&&from)dart(s,from,p,t)
 else if((c.kind==='cobra'||c.kind==='acid')&&from)venom(s,from,p,t*c.duration,c.kind==='cobra')
 else if((c.kind==='shell'||c.kind==='rail')&&from){
  ordnance(s,anchors.get('plate:'+c.from!)??from,p,t*c.duration,contact,c.kind==='rail')
 }else if(c.kind==='thunder')thunder(s,p,t,!!c.strong)
 else if(c.kind==='buff'){
  for(let i=0;i<3;i++){
   const badge=anchors.get('life:'+c.at+':'+i)
   if(badge)excludeEllipse(g,badge,badge.r+1)
  }
  if(c.pack)blessing(s,p,t)
  else ascend(s,p,t,c.strong)
 }else if(c.kind==='armor'||c.kind==='impact'&&c.armorBroken!==undefined){
  paintArmor(s,anchors.get('plate:'+c.at)??p,t,c.kind==='armor',!!c.armorBroken,anchors.get('hero-hp:'+c.at))
 }else if(c.kind==='heal'||c.kind==='lifeStream'){
  for(let i=0;i<3;i++){
   const badge=anchors.get('life:'+c.at+':'+i)
   if(badge)excludeEllipse(g,badge,badge.r+.6)
  }
  if(c.kind==='heal')restoreLife(s,p,t,c.strong)
  else if(from)lifeStream(s,from,p,t)
 }
 else if((c.kind==='fireball'||c.kind==='vortex')&&from)paintFire(s,c,from,p,t,contact,anchors)
 else if(c.kind==='markLock')huntLock(s,p,t)
 else if(c.kind==='huntShot'&&from)huntShot(s,c,from,p,t)
 else if(c.kind==='huntHit')huntImpact(s,c,p,from,t)
 else if(c.kind==='huntDeath')huntDeath(s,c,p,from,c.uid===undefined?undefined:images.get(c.uid),t)
 else if(c.kind==='meleeWard'||c.kind==='huntWard'||c.kind==='wardBreak'||c.kind==='ward'){
  const hp=anchors.get('health:'+c.at)
  if(hp)excludeEllipse(g,hp,hp.r+1)
  aegis(s,p,t,c.kind!=='ward',c.kind==='meleeWard'?anchors.get('strike-contact')??from:from)
 }
 else if(c.kind==='strike'&&from&&c.melee){
  const home=anchors.get('strike-origin'),seam=anchors.get('strike-contact')
  if(home&&seam){
   if(c.maskHealth&&t*c.duration>=contact)for(const key of [c.from,c.at]){
    const hp=anchors.get('health:'+key);if(hp)excludeEllipse(g,hp,hp.r+2)
   }
   kineticStrike(s,c,t,from,p,home,seam,contact)
  }
 }else if(c.kind==='strike'&&from){
  const home=anchors.get('strike-origin')
  if(!home){g.restore();return}
  const elapsed=t*c.duration
  const dx=p.x-home.x,dy=p.y-home.y,d=Math.max(1,Math.hypot(dx,dy))
  const pos=from
  const k=((pos.x-home.x)*dx+(pos.y-home.y)*dy)/(d*d)
  const travel=clamp(k)
  const alpha=1-ease((elapsed-contact)/80)
  // Tapered layered wake rather than a solid bar; thin hot core and soft atmospheric fringe.
  const tail={x:home.x+dx*k*.42,y:home.y+dy*k*.42},nx=-dy/d,ny=dx/d
  const mx=(tail.x+pos.x)/2,my=(tail.y+pos.y)/2
  for(const [width,opacity,ink] of [[from.r*.55,.22,'#d88a3a'],[from.r*.22,.46,'#f9c66e'],[from.r*.07,.72,'#fff1bd']] as const){
   g.globalAlpha=alpha*opacity*travel
   g.beginPath();g.moveTo(tail.x,tail.y)
   g.quadraticCurveTo(mx+nx*width,my+ny*width,pos.x+nx*width*.56,pos.y+ny*width*.56)
   g.lineTo(pos.x-nx*width*.56,pos.y-ny*width*.56)
   g.quadraticCurveTo(mx-nx*width*.47,my-ny*width*.47,tail.x,tail.y)
   g.closePath();g.fillStyle=ink;g.fill()
  }
  g.globalAlpha=alpha*.8
  for(let i=1;i<=4;i++){const v=i/5;glow(s,'gold',tail.x+(pos.x-tail.x)*v,tail.y+(pos.y-tail.y)*v,from.r*(.22+v*.48),travel*v*.7)}
  for(let i=0;i<7;i++){
   const v=(i+1)/8,w=(n(c.seed+i)-.5)*from.r*.6
   const x=tail.x+(pos.x-tail.x)*v+nx*w,y=tail.y+(pos.y-tail.y)*v+ny*w
   g.globalAlpha=alpha*v*travel;star(g,x,y,1+2*n(c.seed+i+11),hi)
  }
  const hit=(elapsed-contact)/110
  if(hit>=0&&hit<1){
   g.globalAlpha=1-ease(hit);g.save();g.translate(p.x,p.y);g.rotate(Math.atan2(dy,dx)+.6)
   // Broad tapered curved cut with a narrow incandescent centre.
   g.beginPath();g.moveTo(-r*1.75,-r*.7);g.quadraticCurveTo(r*.2,-r*1.4,r*1.65,r*.8);g.quadraticCurveTo(r*.2,-r*.7,-r*1.75,-r*.7);g.fillStyle=mid;g.fill()
   g.beginPath();g.moveTo(-r*1.65,-r*.7);g.quadraticCurveTo(r*.2,-r*1.12,r*1.65,r*.8);g.strokeStyle=hi;g.lineWidth=2;g.stroke();g.restore()
  }
 }else if(c.kind==='bolt'&&from){
  trail(s,from,p,ease(t),c.tint,Math.min(32,Math.hypot(p.x-from.x,p.y-from.y)*.16))
 }else if(c.kind==='impact'){
  g.globalAlpha=envelope(t,.045,.45);glow(s,c.tint,p.x,p.y,r*(1.2+out(t)*1.25),.95)
  g.globalAlpha=1-t;ring(g,p.x,p.y,r*(.35+out(t)*1.45),mid,2.8*(1-t))
  g.globalAlpha=1;burst(s,p,t,c.tint,'spark',17)
 }else if(c.kind==='summon'){
  g.globalAlpha=envelope(t,.1,.45)
  glow(s,'gold',p.x,p.y,r*1.55,.75,r*2.3)
  glow(s,'gold',p.x,p.y+r*.64,r*1.6,.9,r*.7)
  g.save();g.translate(p.x,p.y+r*.55);g.scale(1,.42)
  ring(g,0,0,r*(1.12+out(t)*.22),hi,1.8);ring(g,0,0,r*.83,mid,1)
  g.rotate(t*.85)
  for(let i=0;i<8;i++){g.rotate(tau/8);g.fillStyle=hi;g.fillRect(r*.94,-1,r*.19,2)}
  g.restore();g.globalAlpha=1;burst(s,p,t,'gold','dust',17)
 }else if(c.kind==='death'&&c.fracture){
  const frame=c.uid===undefined?undefined:fractures?.get(c.uid)
  if(frame)paintFracture(s,c,frame,images.get(c.uid!),t,anchors)
 }else if(c.kind==='death'){
  const fade=1-ease(t/.65)
  portrait(s,{x:p.x,y:p.y+t*r*.27,r:r*(1-t*.45)},c.uid===undefined?undefined:images.get(c.uid),fade*.85)
  g.globalAlpha=envelope(t,.08,.7);glow(s,'flame',p.x,p.y,r*1.8,.8);g.globalAlpha=1
  burst(s,p,t,'flame','shard',14)
 }else if(c.kind==='freeze'){
  g.globalAlpha=envelope(t,.12,.45);glow(s,'ice',p.x,p.y,r*1.65,.7)
  for(let i=0;i<6;i++){const a=i*tau/6;const d=r*(.65+out(t)*.7);snowflake(g,p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,4+4*n(i+c.seed),a+t)}
  g.globalAlpha=1;burst(s,p,t,'ice','shard',10)
 }else {
  g.globalAlpha=envelope(t,.1,.5);glow(s,c.tint,p.x,p.y,r*1.8,.75)
   for(let i=0;i<2;i++){const v=clamp(t-i*.16);ring(g,p.x,p.y,r*(.54+out(v)*.86),i?mid:hi,1.6)}
  g.globalAlpha=1;burst(s,p,t,c.tint,'dust',12)
 }
 g.restore()
}
