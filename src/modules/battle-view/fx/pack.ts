import wolfUrl from './pack.webp'
import {clamp,ease,envelope,glow,n,out,ring,star,tau,type Point,type Scene} from './light'
const wolf=new Image()
wolf.src=wolfUrl
const teal='#45fff0',gold='#ffd574',white='#f4ffff'

function paw(s:Scene,x:number,y:number,r:number,angle:number){
 const {g}=s
 g.save();g.translate(x,y);g.rotate(angle);g.scale(r,r)
 glow(s,'grove',0,0,1.7,.77)
 g.fillStyle=teal;g.strokeStyle=white;g.lineWidth=.055
 g.beginPath();g.moveTo(0,-.16)
 g.bezierCurveTo(.4,-.16,.83,.86,.26,.66)
 g.quadraticCurveTo(0,.56,-.26,.66)
 g.bezierCurveTo(-.83,.86,-.4,-.16,0,-.16)
 g.fill();g.stroke()
 for(const i of [-1.5,-.5,.5,1.5]){
  g.beginPath();g.ellipse(i*.36,-.62+.16*Math.abs(i),.14,.225,i*.3,0,tau);g.fill();g.stroke()
 }
 g.restore()
}

export function tracks(s:Scene,p:Point,t:number,reverse:boolean){
 const {g}=s,r=p.r,dir=reverse?-1:1
 for(let i=0;i<3;i++){
  const u=(t-.115*i)/.54
  if(u<=0||u>=1)continue
  g.globalAlpha=envelope(u,.14,.73)
  paw(s,p.x+(i%2?1:-1)*r*.33,p.y+dir*r*(1.52-i*.6),r*(.28+.2*out(u)),(reverse?Math.PI:0)+(i%2?.2:-.2))
 }
 g.globalAlpha=envelope(t,.3,.55)
 for(const side of [-1,1]){
  const start=side*Math.PI/2+t*3
  ring(g,p.x,p.y,r*(1.45-.47*out(t)),teal,2.4,start,start+2.55)
  ring(g,p.x,p.y,r*1.12,gold,1,start+.4,start+1.9)
  star(g,p.x+Math.cos(start)*r,p.y+Math.sin(start)*r,4,white)
 }
}

export function call(s:Scene,a:Point,b:Point,t:number){
 const {g}=s,dx=b.x-a.x,dy=b.y-a.y
 for(let i=0;i<15;i++){
  const k=clamp(t*1.65-i*.023),x=a.x+dx*k,y=a.y+dy*k-Math.sin(k*Math.PI)*32
  g.globalAlpha=(1-i/16)*envelope(t,.09,.4)
  glow(s,'grove',x,y,13,.59)
  g.fillStyle=i%3?teal:gold;g.beginPath();g.arc(x,y,2.8-i*.13,0,tau);g.fill()
 }
 g.globalAlpha=envelope(t,.12,.45)
 for(let i=0;i<3;i++)ring(g,a.x,a.y,a.r*(.6+t+i*.21),i===1?gold:teal,1.5,t*4+i*.33,t*4+i*.33+4.7)
}

export function blessing(s:Scene,p:Point,t:number){
 const {g,seed}=s,r=p.r
 g.globalAlpha=envelope(t,.1,.6)
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2+t*2.6
  ring(g,p.x,p.y,r*(.88+.28*out(t)),teal,1.7,a,a+1.12)
  star(g,p.x+r*Math.cos(a),p.y+r*Math.sin(a),4,gold)
 }
 for(let i=0;i<(s.light?7:15);i++){
  const k=seed+i*9
  star(g,p.x+(n(k)-.5)*r*2.5,p.y+r*(.7-2.5*out(t)*n(k+1)),1+3*n(k+2),white)
 }
 paw(s,p.x,p.y-r*(.45+.9*out(t)),r*.65,0)
}

export function howl(s:Scene,a:Point,b:Point,t:number){
 const {g}=s,r=Math.min(76,Math.abs(a.y-b.y)*.19),x=(a.x+b.x)/2,y=(a.y+b.y)/2
 const k=envelope(t,.23,.44)
 g.save();g.translate(x,y);g.globalAlpha=k
 if(a.y<b.y)g.scale(-1,1)
 glow(s,'grove',0,0,r*1.7,.54)
 for(let i=0;i<4;i++){
  const u=clamp((t-.1*i)*1.6)
  g.globalAlpha=k*(1-u)
  ring(g,r*.36,-r*.3,r*(.3+u*2.5),i%2?gold:teal,2.4,-1.14,.58)
 }
 g.globalAlpha=k
 const size=r*(1.55+.84*out(t))
 if(wolf.naturalWidth)g.drawImage(wolf,-size*.5,-size*.54,size,size)
 g.restore()
}

export function claw(s:Scene,p:Point,t:number){
 const {g}=s,r=p.r
 g.save();g.translate(p.x,p.y);g.rotate(-.86)
 for(let i=-1;i<=1;i++){
  const u=clamp((t-.045*(i+1))*1.2),x=r*(3.3*out(u*1.6)-1.65)
  g.globalAlpha=envelope(u,.08,.65)
  const y=r*i*.33
  for(const [w,c] of [[.31,'#10e8da6b'],[.16,teal],[.058,white]] as const){
   g.fillStyle=c;g.beginPath();g.moveTo(-r*1.5,y+r*.3)
   g.quadraticCurveTo(0,y-r*w,x,y-r*.38)
   g.quadraticCurveTo(0,y+r*w,-r*1.5,y+r*.3);g.fill()
  }
  star(g,x,y-r*.38,6,gold)
 }
 g.restore()
}
