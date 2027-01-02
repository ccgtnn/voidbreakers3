import wingsUrl from './ascension.webp'
import {ease,envelope,glow,n,out,star,type Point,type Scene} from './light'

const wings=new Image()
wings.src=wingsUrl

// Reveal the painted vanes from their shared root. A second, lighter
// impression trails the leading edge, without distorting the silhouette.
export function ascend(s:Scene,p:Point,t:number,strong=false){
 const {g,seed}=s
 const r=p.r,x=p.x,y=p.y-r*.18*Math.sin(Math.PI*ease(t/.6))
 const alpha=envelope(t,.09,.58)
 const lift=out(t/.56)
 glow(s,'gold',x,y+r*.64,r*1.6,alpha*.95,r*.85)
 if(wings.naturalWidth){
  for(let i=1;i>=0;i--){
   const size=r*(2.1+(.96+Number(strong)*.22)*lift-i*.24)
   const bottom=y+r*1.29-t*r*.64
   g.save()
   g.beginPath();g.rect(x-size/2,bottom-size*out((t-i*.04)/.44),size,size);g.clip()
   g.globalAlpha=alpha*(i?.58:1)
   if(i)g.globalCompositeOperation='lighter'
   g.drawImage(wings,x-size/2,bottom-size,size,size)
   g.restore()
  }
 }
 for(let i=0;i<(s.light?12:24);i++){
  const k=seed+11*i,u=(t-n(k)*.27)/.73
  if(u<=0||u>=1)continue
  const side=i%2?1:-1,a=envelope(u,.13,.55)
  const px=x+side*r*(.22+out(u*2)*(.6+.5*n(k+1))-.32*u*u)
  const py=y+r*(.94-(1.8+1.21*n(k+3))*out(u*.75))
  g.globalAlpha=a
  glow(s,'gold',px,py,r*.24,.83)
  star(g,px,py,(1.2+n(k+2)*2.8)*a,'#fff4b5')
 }
}
