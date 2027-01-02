import {ease,glow,n,burst,type Point,type Scene} from './light'

// The leader grows for 200 ms. The return stroke follows the same path.
export function thunder(s:Scene,p:Point,t:number,strong:boolean){
 const {g,seed}=s
 const age=t*500,charge=ease(age/200),fade=(1-ease((age-200)/265))
 const energy=strong?1:.68
 const h=p.r*(2.65+n(seed)),dx=(n(seed+2)-.5)*p.r*1.4
 const power=age<200?.38*charge:fade*(.83+.17*Math.cos((age-200)*.081))
 const x=p.x,y=p.y-p.r*.18
 glow(s,'violet',x+dx,y-h,p.r*1.5,power*.85,p.r*.7)
 g.lineCap='round';g.lineJoin='round'
 g.globalCompositeOperation='lighter'
 g.beginPath()
 g.moveTo(x+dx,y-h)
 for(let i=1;i<=18*charge;i++){
  const u=i/18,k=seed+i*13
  const px=x+dx*(1-u)+(n(k)-.5)*p.r*.53*Math.sin(u*Math.PI)
  const py=y-h*(1-u)
  g.lineTo(px,py)
  if(i%5===0){
   const off=(n(k+1)>.5?1:-1)*p.r
   g.lineTo(px+off*.45,py+h*.05);g.lineTo(px+off*.31,py+h*.085)
   g.lineTo(px+off*.62,py+h*.12);g.moveTo(px,py)
  }
 }
 for(const [width,color,alpha] of [[11,'#5323ff',.26],[5,'#537aff',.64],[1.8,'#f2ffff',1]] as const){
  g.strokeStyle=color;g.lineWidth=width*energy;g.globalAlpha=power*alpha;g.stroke()
 }
 g.globalAlpha=1
 if(age>=200){
  glow(s,'ice',x,y,p.r*1.85,fade*energy)
  burst(s,p,(age-200)/300,'violet','spark',strong?16:8)
 }
}
