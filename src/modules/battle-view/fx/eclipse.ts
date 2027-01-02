import {clamp,ease,envelope,glow,n,out,ring,star,tau,type Point,type Scene} from './light.ts'

export const ECLIPSE_CONTACT=570
const ember='#ff3729',hot='#ffda8b',purple='#b05aff'

// A tilted iris below each arriving demon, with rotating brass teeth.
export function gate(s:Scene,p:Point,t:number){
 const {g,seed}=s,r=p.r*1.34*envelope(t,.23,.37)
 if(r<.1)return
 g.save();g.translate(p.x,p.y+p.r*.57)
 glow(s,'violet',0,-r*.36,r*1.65,.83,r*1.9)
 g.save();g.scale(1,.46);g.rotate(-t*2.7)
 ring(g,0,0,r,ember,4);ring(g,0,0,r*.95,hot,1.2);ring(g,0,0,r*.75,purple,1.6)
 for(let i=0;i<18;i++){
  g.rotate(tau/18)
  g.fillStyle=i%3?hot:ember
  g.fillRect(r*.78,-1,r*(i%3?.1:.35),2)
 }
 g.restore()
 for(let i=0;i<(s.light?9:17);i++){
  const k=seed+i*13,a=n(k)*tau+t*1.3,u=(n(k+2)+t)%1
  const x=r*Math.cos(a)*(1-u*.3),y=r*(Math.sin(a)*.44-u*1.95)
  g.globalAlpha=Math.sin(u*Math.PI)
  glow(s,'flame',x,y,9,.9,17)
  star(g,x,y,2+n(k+1)*2,hot)
 }
 g.restore()
}

export function eclipse(s:Scene,a:Point,b:Point,ms:number){
 const {g,seed}=s,u=clamp(ms/ECLIPSE_CONTACT),v=clamp((ms-ECLIPSE_CONTACT)/445)
 const size=Math.min(54,Math.abs(a.y-b.y)*.15)
 const r=size*ease(u*2)*(1-ease(v*1.7))
 if(r<.05&&v===0)return
 g.save();g.translate((a.x+b.x)/2,(a.y+b.y)/2)
 if(r>.05){
  glow(s,'violet',0,0,r*2.7,.94)
  glow(s,'flame',0,0,r*2,1)
  g.beginPath();g.arc(0,0,r,0,tau);g.fillStyle='#100718';g.fill()
  ring(g,0,0,r,ember,6);ring(g,0,0,r*.96,hot,1.8)
  for(let i=0;i<(s.light?18:36);i++){
   const k=seed+i*7,angle=i*tau/(s.light?18:36)+u*.65
   g.save();g.rotate(angle)
   const tip=r*(1.12+n(k)*.52+.11*Math.sin(u*14+i))
   g.beginPath();g.moveTo(r,-3);g.quadraticCurveTo(r*1.14,2,tip,tip*.2);g.lineTo(r,2)
   g.fillStyle=i%3?ember:hot;g.fill();g.restore()
  }
  g.save();g.rotate(-u*1.5)
  for(let i=0;i<6;i++){
   g.rotate(tau/6)
   ring(g,0,0,r*1.52,purple,1.7,.02,.8)
   star(g,r*1.52,0,4,hot)
  }
  g.restore()
  // The pupil opens just before simultaneous damage.
  const open=ease((u-.35)/.58)
  glow(s,'flame',0,0,r*.82,open,r*.23)
  g.beginPath();g.ellipse(0,0,r*.13*open,r*.58,0,0,tau);g.fillStyle=hot;g.fill()
 }
 if(v>0){
  const d=size*(1+out(v)*4.6)
  g.globalAlpha=(1-v)**2
  glow(s,'flame',0,0,d,1,d*.5)
  ring(g,0,0,d,ember,6);ring(g,0,0,d*.96,hot,2)
  for(let i=0;i<18;i++){
   const a=i*tau/18
   ring(g,0,0,d*.81,purple,2,a,a+.15)
  }
 }
 g.restore()
}

// Only confirmed imp deaths feed the enemy hero. Converge on the damage frame.
export function soul(s:Scene,a:Point,b:Point,ms:number){
 const {g}=s,u=ease((ms-110)/(ECLIPSE_CONTACT-110))
 if(u<=0)return
 const v=clamp((ms-ECLIPSE_CONTACT)/340)
 g.save();g.globalAlpha=1-v
 const count=s.light?10:18
 for(let i=0;i<=count;i++){
  const f=i/count,k=clamp(u-(1-f)*.43*(1-v))
  const x=a.x+(b.x-a.x)*k+Math.sin(k*Math.PI)*(a.x-b.x)*.36
  const y=a.y+(b.y-a.y)*k
  if(i%2===0)glow(s,'flame',x,y,8+f*10,.7)
  g.beginPath();g.arc(x,y,1+f*3,0,tau);g.fillStyle=i===count?hot:ember;g.fill()
 }
 if(v>0)ring(g,b.x,b.y,b.r*(.5+out(v)),hot,2*(1-v))
 g.restore()
}
