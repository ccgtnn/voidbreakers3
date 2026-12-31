import type { Cue } from './plan'
import { burst, clamp, colors, ease, envelope, glow, n, out, ring, snowflake, star, tau } from './light'
import type { Point, Scene } from './light'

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
export function paint(s:Scene,c:Cue,t:number,anchors:Anchors,images:Portraits){
 const p=anchors.get(c.at)
 if(!p)return
 const {g}=s,from=c.from?anchors.get(c.from):undefined,r=p.r,[,mid,hi]=colors[c.tint]
 g.save()
 if(c.kind==='strike'&&from){
  const travel=t<.52?ease(t/.52):1-ease((t-.52)/.48)
  const dx=p.x-from.x,dy=p.y-from.y,d=Math.max(1,Math.hypot(dx,dy))
  const edge=Math.max(0,d-r*.5),k=travel*edge/d
  const pos={x:from.x+dx*k,y:from.y+dy*k,r:from.r*(1+.17*travel)}
  const alpha=envelope(t,.09,.2)
  // Tapered layered wake rather than a solid bar; thin hot core and soft atmospheric fringe.
  const tail={x:from.x+dx*k*.42,y:from.y+dy*k*.42},nx=-dy/d,ny=dx/d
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
  g.globalAlpha=alpha;glow(s,'gold',pos.x,pos.y,pos.r*1.8,.8);portrait(s,pos,c.uid===undefined?undefined:images.get(c.uid),1)
  const hit=clamp((t-.38)/.34)
  if(hit>0&&hit<1){
   g.globalAlpha=envelope(hit,.15,.6);g.save();g.translate(p.x,p.y);g.rotate(Math.atan2(dy,dx)+.6)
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
 }else if(c.kind==='death'){
  const fade=1-ease(t/.65)
  portrait(s,{x:p.x,y:p.y+t*r*.27,r:r*(1-t*.45)},c.uid===undefined?undefined:images.get(c.uid),fade*.85)
  g.globalAlpha=envelope(t,.08,.7);glow(s,'flame',p.x,p.y,r*1.8,.8);g.globalAlpha=1
  burst(s,p,t,'flame','shard',14)
 }else if(c.kind==='freeze'){
  g.globalAlpha=envelope(t,.12,.45);glow(s,'ice',p.x,p.y,r*1.65,.7)
  for(let i=0;i<6;i++){const a=i*tau/6;const d=r*(.65+out(t)*.7);snowflake(g,p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,4+4*n(i+c.seed),a+t)}
  g.globalAlpha=1;burst(s,p,t,'ice','shard',10)
 }else if(c.kind==='wardBreak'){
  g.globalAlpha=envelope(t,.06,.4);glow(s,'gold',p.x,p.y,r*1.6,.75);g.globalAlpha=1
  burst(s,p,t,'gold','shard',15)
 }else {
  g.globalAlpha=envelope(t,.1,.5);glow(s,c.tint,p.x,p.y,r*1.8,.75)
  if(c.kind==='armor'||c.kind==='ward'){
   g.beginPath();g.moveTo(p.x,p.y-r*1.12);g.lineTo(p.x+r*.99,p.y-r*.65);g.quadraticCurveTo(p.x+r,p.y+r*.46,p.x,p.y+r*1.19);g.quadraticCurveTo(p.x-r,p.y+r*.46,p.x-r*.99,p.y-r*.65);g.closePath()
   g.strokeStyle=mid;g.lineWidth=3;g.stroke();g.strokeStyle=hi;g.lineWidth=1;g.stroke()
  }else {
   for(let i=0;i<2;i++){const v=clamp(t-i*.16);ring(g,p.x,p.y,r*(.54+out(v)*.86),i?mid:hi,1.6)}
  }
  g.globalAlpha=1;burst(s,p,t,c.tint,'dust',12)
 }
 g.restore()
}
