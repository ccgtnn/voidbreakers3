import {clamp,ease,glow,n,star,type Point,type Scene} from './light'

// The weapon winds up at the armor plate. Each shell takes a different
// path but all arrive on the projection's shared contact frame.
export function ordnance(s:Scene,a:Point,b:Point,ms:number,contact:number,rail:boolean){
 const {g,seed}=s
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(1,Math.hypot(dx,dy))
 const launch=rail?contact-80:80+n(seed)*70
 const u=clamp((ms-launch)/(contact-launch))
 const fade=1-ease((ms-contact)/170)
 const charge=ease(ms/launch)*(1-ease(u*2))
 const arc=rail?0:(n(seed+1)-.5)*Math.min(d*.37,116)
 g.translate(a.x,a.y);g.rotate(Math.atan2(dy,dx))
 g.globalCompositeOperation='lighter'
 glow(s,'gold',0,0,34,charge)
 glow(s,'steel',0,0,19,charge)
 if(rail){
  for(let i=0;i<12;i++){
   const angle=i*2.4+ms*.007,r=38*(1-charge)+4
   glow(s,'gold',Math.cos(angle)*r,Math.sin(angle)*r,4,charge)
  }
 }
 if(ms<launch)return
 const tip=d*u,offset=(v:number)=>arc*Math.sin(v*Math.PI)
 const height=offset(u)
 if(rail){
  for(const [width,ink] of [[17,'#842400'],[8,'#ff7b16'],[3,'#fff6be']] as const){
   g.strokeStyle=ink;g.lineWidth=width*fade;g.globalAlpha=fade
   g.beginPath();g.moveTo(0,0);g.lineTo(tip,0);g.stroke()
  }
  for(let i=0;i<30;i++){
   const v=n(seed+i*5)
   if(v>u)continue
   glow(s,'gold',v*d,(n(seed+i)-.5)*(8+Math.max(0,ms-contact)*.42),2+n(i)*4,fade)
  }
 }else{
  for(let i=16;i>0;i--){
   const v=u-i*.019
   if(v<=0)continue
   const k=1-i/17
   glow(s,'flame',d*v,offset(v),10*k,fade*k)
   glow(s,'gold',d*v,offset(v)+6*(n(seed+i)-.5),4*k,fade)
  }
 }
 glow(s,'gold',tip,height,rail?38:23,fade)
 g.globalAlpha=fade
 star(g,tip,height,rail?11:6,'#fff6d7')
}
