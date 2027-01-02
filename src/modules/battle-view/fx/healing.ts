import lifeUrl from './life.webp'
import {ease,envelope,glow,n,out,tau,type Point,type Scene} from './light'

const life=new Image()
life.src=lifeUrl

// Two wisps converge just below the restored portrait. The shared FX clock
// hands off to the bloom on the same frame as the health value changes.
export function lifeStream(s:Scene,from:Point,p:Point,t:number){
 const dx=p.x-from.x,dy=p.y+p.r*.53-from.y
 const len=Math.max(1,Math.hypot(dx,dy))
 const extent=Math.min(35,len*.2)*(dx<0?-1:1)
 const count=s.light?12:22
 for(let i=count;i>=0;i--){
  const age=i/count,u=ease(t-age*.42)
  if(!u)continue
  const bend=Math.sin(u*Math.PI)
  for(const side of [-1,1]){
   const d=bend*(extent+side*Math.sin(u*tau*1.35)*p.r*.19)
   const x=from.x+u*dx-dy/len*d,y=from.y+u*dy+dx/len*d
   glow(s,side>0?'grove':'gold',x,y,(1-age*.8)*p.r*(side>0?.45:.19),.78*(1-age))
   if(i===0)glow(s,'grove',x,y,p.r*.82,.8)
  }
 }
}

export function restoreLife(s:Scene,p:Point,t:number,strong=false){
 const {g,seed}=s,r=p.r*(strong?1.1:1)
 const alpha=envelope(t,.12,.63)
 const rise=out(t/.78)
 const size=r*(2.15+.47*rise)
 const base=p.y+r*(.79-.56*t)
 glow(s,'grove',p.x,base,r*1.93,alpha,r*.73)
 glow(s,'gold',p.x,base,r*.9,alpha*.78,r*.35)
 if(life.naturalWidth){
  g.save()
  g.translate(p.x,base)
  g.scale(seed%2?1:-1,1)
  g.rotate(Math.sin(t*5)*.065)
  g.beginPath();g.rect(-size*.56,-size*rise,size*1.12,size*rise+size*.12);g.clip()
  g.globalAlpha=alpha
  g.drawImage(life,-size*.5,-size*.92,size,size)
  g.globalCompositeOperation='lighter'
  g.globalAlpha=alpha*.43
  g.drawImage(life,-size*.49,-size*.92,size,size)
  g.restore()
 }
 for(let i=0;i<(s.light?11:20);i++){
  const k=seed+i*13,u=(t-n(k)*.22)/.78
  if(u<=0||u>=1)continue
  const x=p.x+(i%2?1:-1)*r*(.24+.64*n(k+3)+.2*Math.sin(u*5+k))
  const y=p.y+r*(.62-u*(1.12+1.18*n(k+6)))
  const radius=r*(.065+.108*n(k+9))
  glow(s,i%3?'gold':'grove',x,y,radius,envelope(u,.15,.6),radius*1.63)
 }
}
