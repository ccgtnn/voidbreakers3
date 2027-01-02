import plateUrl from './plate.webp'
import {ease,glow,n,out,tau,type Scene,type Point} from './light'
import {excludeEllipse} from './fracture'

const plate=new Image()
plate.src=plateUrl

// A shattered plate has already left the DOM when the hit frame is painted.
// Each chip carries the matching section of the original painted metal.
function splitPlate(s:Scene,t:number,r:number){
 if(!plate.naturalWidth)return
 const {g,seed}=s
 const edges=[0,.68,1.61,2.55,3.8,4.75,5.68,tau]
 for(let i=0;i<edges.length-1;i++){
  const a=edges[i]!,b=edges[i+1]!,angle=(a+b)/2
  const d=out(t)*r*(.72+1.25*n(seed+i))
  g.save()
  g.translate(Math.cos(angle)*d,Math.sin(angle)*d+r*1.48*t*t)
  g.rotate((n(seed+15+i)-.5)*t*3.7)
  g.scale(1-t*.43,1-t*.43)
  g.globalAlpha=1-ease((t-.27)/.73)
  g.beginPath();g.moveTo(0,0);g.arc(0,0,1.48*r,a,b);g.closePath();g.clip()
  g.drawImage(plate,-r,-r,r*2,r*2)
  g.restore()
 }
}

export function paintArmor(s:Scene,p:Point,t:number,gain:boolean,broken:boolean,hp?:Point){
 const {g,seed}=s
 if(hp)excludeEllipse(g,hp,hp.r+1)
 g.translate(p.x,p.y)
 if(broken)splitPlate(s,t,p.r)
 const pulse=1-ease(t/.43)
 glow(s,'steel',0,-3,39,pulse*.72,27)
 if(gain){
  // Polished edge catches the light once as the plate seats.
  const travel=ease(t/.65)
  glow(s,'steel',p.r*(2*travel-1),-p.r*.66,18,Math.sin(travel*Math.PI),3)
 }else{
  glow(s,'gold',0,-1,33,pulse*.72,6)
 }
 const count=s.light?10:18
 for(let i=0;i<count;i++){
  const k=seed+11*i,angle=n(k)*tau
  const reach=p.r*(.64+out(t)*(.72+1.95*n(k+3)))
  const x=Math.cos(angle)*reach,y=Math.sin(angle)*reach+t*t*15
  g.save();g.translate(x,y);g.rotate(angle)
  glow(s,gain||i%3===0?'steel':'gold',0,0,2+9*(1-t),1-ease(t),2.3)
  g.restore()
 }
}
