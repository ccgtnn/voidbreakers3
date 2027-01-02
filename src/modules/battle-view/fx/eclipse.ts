import {clamp,ease,envelope,glow,n,out,ring,shard,star,tau,type Point,type Scene} from './light.ts'

export const ECLIPSE_CONTACT=820
export const AFTERGLOW=580
const ember='#ff3824',hot='#ffe699',purple='#bf71ff'

// Broken rotating sigil with diamond-shaped sockets and orbiting fragments.
function seal(s:Scene,r:number,angle:number){
 const {g}=s
 g.save();g.rotate(angle)
 for(let i=0;i<8;i++){
  g.rotate(tau/8)
  ring(g,0,0,r,purple,1.15,.08,.71)
  ring(g,0,0,r*.92,'#ffac68',.85,.19,.59)
  shard(g,r,0,0,r*.092,'gold')
  if(i%2===0)glow(s,'violet',r,0,r*.24,.74)
 }
 g.restore()
}

// Two banks of curling fire rise past the portrait and peel back to reveal it.
export function gate(s:Scene,p:Point,t:number){
 const {g,seed}=s,r=p.r*1.29,open=envelope(t,.21,.36)
 if(open<.01)return
 g.save();g.translate(p.x,p.y+r*.52);g.globalAlpha=open
 glow(s,'violet',0,-r*.53,r*1.8,.78,r*1.94)
 g.save();g.scale(open,.39*open)
 g.beginPath();g.arc(0,0,r,0,tau);g.fillStyle='#110520da';g.fill()
 for(let i=0;i<4;i++){
  const u=(t*1.7+i/4)%1
  ring(g,0,0,r*(.18+u*.8),i%2?purple:ember,1+u*1.6,t*7+i*2,t*7+i*2+3.7)
 }
 ring(g,0,0,r,ember,4);ring(g,0,0,r*.98,hot,1.5)
 seal(s,r*1.18,-3.3*t)
 g.restore()
 for(const side of [-1,1]){
  g.save();g.scale(side,1)
  for(let i=0;i<(s.light?4:7);i++){
   const k=seed+i*31+side,u=(t*1.55+n(k))%1
   const x=r*(.49+.55*n(k+1))*open,h=r*(.85+1.7*n(k+2))*Math.sin(u*Math.PI)*open
   const y=r*(.18-.35*n(k+4)),curl=r*(.58*Math.sin(u*6+i)+.13)
   g.globalAlpha=open*Math.sin(u*Math.PI)
   glow(s,i%2?'violet':'flame',x,y-h*.28,r*.44,.8,h*.85)
   for(const [w,ink] of [[.28,'#ad29ff91'],[.15,'#ff3824c0'],[.055,'#fff0b1']] as const){
    g.beginPath();g.moveTo(x-w*r,y)
    g.bezierCurveTo(x+w*r,y-h*.42,x+curl-w*r,y-h*.74,x+curl*.6,y-h)
    g.bezierCurveTo(x+curl+w*r,y-h*.77,x+w*r*2,y-h*.26,x+w*r,y)
    g.fillStyle=ink;g.fill()
   }
  }
  g.restore()
 }
 for(let i=0;i<(s.light?10:21);i++){
  const k=seed+i*13,a=n(k)*tau+t*1.3,u=(n(k+2)+t)%1
  const x=r*Math.cos(a)*(1+u*.42),y=r*(Math.sin(a)*.44-u*2.9)
  g.globalAlpha=open*Math.sin(u*Math.PI)
  glow(s,'flame',x,y,8,.84,14);star(g,x,y,1+n(k+1)*2.7,hot)
 }
 g.restore()
}

export function eclipse(s:Scene,a:Point,b:Point,ms:number,eye:HTMLImageElement){
 const {g,seed}=s,u=clamp(ms/ECLIPSE_CONTACT),v=clamp((ms-ECLIPSE_CONTACT)/AFTERGLOW)
 const size=Math.min(58,Math.abs(a.y-b.y)*.157)
 const r=size*out(u*2.45)*(1-ease(v*2.6))
 g.save();g.translate((a.x+b.x)/2,(a.y+b.y)/2)
 if(r>.06){
  glow(s,'violet',0,0,r*2.65,.9)
  glow(s,'flame',0,0,r*2.15,.93)
  const open=ease((u-.2)/.39)*(1-ease(v*4))
  seal(s,r*1.39,u*1.35+v*2)
  g.beginPath();g.arc(0,0,r,0,tau);g.fillStyle='#0f0319';g.fill()
  ring(g,0,0,r,ember,3)
  // Keep the painted corona fixed. A curved aperture exposes the eye underneath.
  g.save();g.beginPath();g.arc(0,0,r*2,0,tau);g.arc(0,0,r*.86,0,tau,true)
  g.clip('evenodd')
  if(eye.naturalWidth)g.drawImage(eye,-r*1.69,-r*1.67,r*3.45,r*3.45)
  g.restore()
  g.save();g.beginPath();g.moveTo(-r*.92,0)
  g.quadraticCurveTo(0,-r*open*1.62,r*.92,0);g.quadraticCurveTo(0,r*open*1.62,-r*.92,0)
  g.clip()
  if(eye.naturalWidth)g.drawImage(eye,-r*1.69,-r*1.67,r*3.45,r*3.45)
  else {glow(s,'flame',0,0,r,1);g.fillStyle=hot;g.fillRect(-2,-r*.58,4,r*1.16)}
  g.restore()
  for(const sign of [-1,1]){
   const x=sign*r*.9
   glow(s,'gold',x,0,r*.89,open*.8,r*.07)
   star(g,x,0,open*r*.1,hot)
  }
 }
 // Falling inward before contact, outward on release.
 for(let i=0;i<(s.light?18:38);i++){
  const k=seed+i*17,phase=(u+n(k))%1,angle=n(k+2)*tau+u*1.6+.24*v
  const d=size*(v>0?.4+out(v)*(1.2+n(k+4)*3):1+(1-phase)**2*1.6)
  const x=Math.cos(angle)*d,y=Math.sin(angle)*d
  g.globalAlpha=v>0?(1-v)**2:Math.sin(phase*Math.PI)*ease(u*4)
  shard(g,x,y,angle+(v?0:1.12),size*(.036+n(k+1)*.08),i%3?'flame':'violet')
 }
 if(v>0){
  const d=size*(.68+out(v)*4.5)
  g.globalAlpha=(1-v)**2
  glow(s,'flame',0,0,d,.88,d*.4)
  glow(s,'gold',0,0,d*1.55,1,d*.064)
  for(let i=0;i<16;i++){
   const k=seed+7*i,a=i*tau/16
   ring(g,0,0,d*(.94+.09*n(k)),i%3?ember:purple,3,a,a+.37)
   ring(g,0,0,d*.91,hot,1.25,a,a+.31)
  }
 }
 g.restore()
}

// Each imp follows its own arcing path. All trails converge at the same hit.
export function soul(s:Scene,a:Point,b:Point,ms:number){
 const {g,seed}=s,dx=b.x-a.x,dy=b.y-a.y
 const u=clamp((ms-125)/(ECLIPSE_CONTACT-125)),v=clamp((ms-ECLIPSE_CONTACT)/340)
 if(u<=0||v>=1)return
 const side=dx===0?(seed%2?1:-1):Math.sign(-dx)
 const bend=side*Math.min(48,Math.abs(dy)*.23,Math.abs(dx)*.61+12)
 const x=(k:number)=>a.x+dx*k+bend*Math.sin(k*Math.PI)+Math.sin(k*tau)*7
 const y=(k:number)=>a.y+dy*k
 const head=u*(.64+.36*u),tail=clamp(head-.39*(1-v))
 g.save();g.globalAlpha=envelope(u,.12,.025)*(1-v)
 const count=s.light?12:22
 for(const [width,ink] of [[10,'#b2137690'],[6,'#ff2b17'],[2,'#fff0a8']] as const){
  g.beginPath()
  for(const sign of [-1,1]){
   for(let j=0;j<=count;j++){
    const f=sign===1?j/count:1-j/count,k=tail+(head-tail)*f
    g.lineTo(x(k)+sign*width*f*(.8+.22*Math.sin(k*19-ms*.013)),y(k))
   }
  }
  g.closePath();g.fillStyle=ink;g.fill()
 }
 for(let i=0;i<10;i++){
  const f=i/10,k=tail+(head-tail)*f
  glow(s,'flame',x(k),y(k),17*f,.68)
  star(g,x(k)+Math.sin(ms*.015+i*5)*13,y(k),f*2.8,hot)
 }
 g.translate(x(head),y(head))
 g.rotate(Math.atan2(dy,dx+bend*Math.PI*Math.cos(head*Math.PI)+7*tau*Math.cos(head*tau))+Math.PI/2)
 const scale=clamp(a.r/30)*(.6+.44*Math.sin(u*Math.PI))
 g.scale(scale,scale)
 glow(s,'flame',0,0,28,1)
 // Wing joints fold back on approach. Horns and eye slits remain legible at phone size.
 for(const sign of [-1,1]){
  g.save();g.scale(sign,1)
  const flap=Math.sin(u*tau*2.5)*6
  g.beginPath();g.moveTo(5,1);g.quadraticCurveTo(12,-9,23,flap-8)
  g.quadraticCurveTo(18,flap,20,9+flap);g.quadraticCurveTo(15,4,11,10);g.lineTo(5,6)
  g.fillStyle='#7d0c39';g.fill();g.strokeStyle='#ffaf43';g.lineWidth=1;g.stroke()
  g.beginPath();g.moveTo(0,-8);g.quadraticCurveTo(8,-6,12,-14)
  g.quadraticCurveTo(13,-6,9,-2);g.quadraticCurveTo(11,6,0,11)
  g.fillStyle='#38092c';g.fill();g.strokeStyle='#ffbd52';g.lineWidth=1.6;g.stroke()
  g.beginPath();g.moveTo(1.2,2);g.lineTo(8,-2);g.quadraticCurveTo(6,5,1.2,2)
  g.fillStyle='#fff4a5';g.fill();g.restore()
 }
 g.restore()
 if(v>0){
  g.save();g.globalAlpha=(1-v)**2
  ring(g,b.x,b.y,b.r*(.5+out(v)),hot,1.6)
  for(let i=0;i<6;i++){
   const angle=tau*n(seed+i*9),d=b.r*(.4+out(v)*(1+n(seed+i)))
   shard(g,b.x+d*Math.cos(angle),b.y+d*Math.sin(angle),angle,5,'flame')
  }
  g.restore()
 }
}
