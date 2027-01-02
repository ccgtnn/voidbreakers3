import shellUrl from './aegis.webp'
import {clamp,ease,glow,n,out,tau,type Point,type Scene} from './light'

const shell=new Image()
shell.src=shellUrl

// Contact is measured from the incoming weapon, including a returning blow.
export function aegis(s:Scene,p:Point,t:number,broken:boolean,source?:Point){
 const {g,seed}=s
 const angle=source?Math.atan2(source.y-p.y,source.x-p.x):-.5*Math.PI
 const r=p.r*1.35
 g.save()
 g.translate(p.x,p.y)
 g.rotate(angle)
 if(broken){
  // Compression on the near hemisphere, followed by a split travelling around the rim.
  const crush=Math.sin(clamp(t/.22)*Math.PI)
  const split=clamp((t-.075)/.925)
  const count=s.light?10:17
  g.translate(-r*.12*crush,0)
  g.scale(1-.26*crush,1+.1*crush)
  if(shell.naturalWidth)for(let i=0;i<count;i++){
   const a=i*tau/count
   const u=clamp((split-.12*(1-Math.cos(a)))*1.32)
   const d=out(u)*r*(.55+n(seed+i)*.86)
   g.save()
   g.translate(d*Math.cos(a)-r*u*.45,d*Math.sin(a))
   g.rotate(a)
   g.translate(r*.9,0)
   g.rotate((n(seed+i+17)-.5)*u*4)
   g.scale(1-u*.91,1-u*.55)
   g.translate(-r*.9,0)
   g.globalAlpha=1-ease(u)
   g.beginPath();g.moveTo(0,0);g.arc(0,0,r*1.5,-Math.PI/count-.005,Math.PI/count+.005);g.clip()
   g.rotate(-a-angle)
   g.drawImage(shell,-r,-r,2*r,2*r)
   g.restore()
  }
  const flash=1-ease(t/.38)
  glow(s,'gold',r*.79,0,r*1.7,flash,r*2.2)
  glow(s,'gold',r*.79,0,r*.42,flash,r*2.52)
  for(const sign of [-1,1]){
   const a=sign*Math.PI*out(t/.55)
   glow(s,'gold',r*Math.cos(a),r*Math.sin(a),r*.94,1-ease(t/.54))
  }
 }else{
  for(const sign of [-1,1]){
   const a=sign*Math.PI*ease(t/.74)
   glow(s,'gold',r*.93*Math.cos(a),r*.93*Math.sin(a),r*.94,1-ease((t-.55)/.38))
  }
 }
 // Sparks are sampled from the light atlas. Their paths are stable across frame drops.
 for(let i=0;i<(s.light?15:32);i++){
  const a=tau*n(seed+i*3),v=clamp((t-n(i)*.18)*1.24)
  const d=r*(broken?.8+out(v)*(.5+1.26*n(seed+2*i)):1.65-.74*out(v))
  const x=Math.cos(a)*d,y=Math.sin(a)*d
  g.save();g.translate(x,y);g.rotate(a)
  const w=r*(.04+.085*n(seed+i+9))
  glow(s,'gold',0,0,w*(1+3*(1-v)),Math.sin(Math.PI*v),w)
  g.restore()
 }
 g.restore()
}
