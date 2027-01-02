import {clamp,ease,n,out,shard,glow,type Point,type Scene} from './light.ts'
import type {Cue} from './plan.ts'

export interface Axis{x:number;y:number}
export interface Obstacle {point:Point;width:number;height:number;key?:string}
export interface FractureFrame {
 point:Point;width:number;height:number;guard:boolean;axis:Axis;obstacles:Obstacle[]
}
export const FRACTURE_PARTS=4
export const FRACTURE_SPARKS=4

export function impactAxis(from:Point|undefined,to:Point,side=0):Axis{
 const dx=from?to.x-from.x:0,dy=from?to.y-from.y:0,d=Math.hypot(dx,dy)
 return d>.01?{x:dx/d,y:dy/d}:{x:0,y:side===0?1:-1}
}
export function fragmentPose(t:number,i:number,axis:Axis,seed:number,r:number){
 const k=out((t-.065)/.935),angle=-Math.PI*.75+i*Math.PI*.5
 const x=Math.cos(angle),y=Math.sin(angle),weight=.82+n(seed+i*13)*.22
 // Four heavy plates, not a cloud. Directional impulse and small radial spread.
 const drift=r*.34,spread=r*.27
 return {x:k*(axis.x*drift+x*spread)*weight,y:k*(axis.y*drift+y*spread)*weight+t*t*r*.12,
  angle:k*(i%2?1:-1)*(.12+n(seed+i*17)*.17),
  scale:1-.19*ease((t-.17)/.83),opacity:1-ease((t-.37)/.63),
  dark:.08+.58*ease(t/.76)}
}
type XY=readonly [number,number]
function polygon(g:CanvasRenderingContext2D,p:readonly XY[],w:number,h:number){
 g.beginPath()
 for(const [i,[x,y]] of p.entries()){if(i===0)g.moveTo(x*w/2,y*h/2);else g.lineTo(x*w/2,y*h/2)}
 g.closePath()
}
function silhouette(g:CanvasRenderingContext2D,w:number,h:number,guard:boolean){
 const x=-w/2,y=-h/2,r1=Math.min(w,h)*(guard ? .30 : .44),r2=Math.min(w,h)*(guard ? .36 : .28)
 g.beginPath();g.moveTo(x+r1,y);g.lineTo(x+w-r1,y);g.quadraticCurveTo(x+w,y,x+w,y+r1)
 g.lineTo(x+w,y+h-r2);g.quadraticCurveTo(x+w,y+h,x+w-r2,y+h)
 g.lineTo(x+r2,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r2);g.lineTo(x,y+r1);g.quadraticCurveTo(x,y,x+r1,y);g.closePath()
}
function fragments(axis:Axis,seed:number):readonly (readonly XY[])[]{
 // The fracture starts nearer the incoming edge, with four shared jagged seams.
 const c:XY=[-axis.x*.22,-axis.y*.22]
 const edges:readonly XY[]=[[-.08,-1],[1,.02],[.12,1],[-1,-.12]]
 const corners:readonly XY[]=[[1,-1],[1,1],[-1,1],[-1,-1]]
 const bends=edges.map(([x,y],i):XY=>{
  const j=(n(seed+i*17)-.5)*.26
  return [(x+c[0])*.53-(y-c[1])*j,(y+c[1])*.53+(x-c[0])*j]
 })
 // Order: NE, SE, SW, NW. Rotation about each tile's own center.
 return edges.map((e,i)=>[c,bends[i]!,e,corners[i]!,edges[(i+1)%4]!,bends[(i+1)%4]!])
}
const pivots:readonly XY[]=[[.48,-.48],[.48,.48],[-.48,.48],[-.48,-.48]]

/** Intersect a local effect with the outside of a portrait/stat rectangle.
 * Separate clips (rather than one XOR of overlapping holes) stay excluded.
 */
export function excludeEllipse(g:CanvasRenderingContext2D,p:Point,rx=p.r,ry=rx){
 g.beginPath();g.rect(-10000,-10000,20000,20000)
 g.moveTo(p.x+rx,p.y);g.ellipse(p.x,p.y,rx,ry,0,0,Math.PI*2);g.closePath()
 g.clip('evenodd')
}

export function paintFracture(s:Scene,c:Cue,f:FractureFrame,img:HTMLImageElement|undefined,t:number,anchors:ReadonlyMap<string,Point>){
 const {g}=s,{point:p,width:w,height:h,axis,guard}=f
 // Protect live neighbours and any same-batch replacement. The dead token
 // alone owns these pieces, including the original frame and image.
 for(const o of f.obstacles){
  const q=(o.key?anchors.get(o.key):undefined)??o.point
  if(Math.hypot(q.x-p.x,q.y-p.y)>p.r*3.3+q.r)continue
  excludeEllipse(g,q,o.width*.61+1,o.height*.63+1)
 }
 const shape=fragments(axis,c.seed)
 for(let i=0;i<FRACTURE_PARTS;i++){
  const tile=shape[i]!,pivot=pivots[i]!,pose=fragmentPose(t,(i+1)%4,axis,c.seed,p.r)
  if(pose.opacity<.015)continue
  g.save();g.globalAlpha*=pose.opacity
  g.translate(p.x+pose.x,p.y+pose.y)
  g.translate(pivot[0]*w/2,pivot[1]*h/2);g.rotate(pose.angle);g.scale(pose.scale,pose.scale)
  g.translate(-pivot[0]*w/2,-pivot[1]*h/2)
  silhouette(g,w,h,guard);g.clip()
  polygon(g,tile,w,h);g.clip()
  g.fillStyle='#202025';g.fillRect(-w/2,-h/2,w,h)
  if(img?.complete&&img.naturalWidth&&img.naturalHeight){
   const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight),sw=w/scale,sh=h/scale
   g.drawImage(img,(img.naturalWidth-sw)/2,(img.naturalHeight-sh)*.4,sw,sh,-w/2,-h/2,w,h)
  }
  g.fillStyle='rgba(12,12,17,'+pose.dark+')';g.fillRect(-w/2,-h/2,w,h)
  // Metal frame remains attached to each segment, including when art is absent.
  silhouette(g,w,h,guard);g.lineWidth=guard?5.5:4;g.strokeStyle='#34251d';g.stroke()
  g.lineWidth=guard?3.2:2.4;g.strokeStyle=guard?'#d9bb80':'#b4a084';g.stroke()
  // Deep fault and a tiny warm specular edge; no red bloom over the neighbours.
  polygon(g,tile,w,h);g.lineWidth=3.2;g.strokeStyle='#1b1110';g.stroke()
  g.globalAlpha*=1-ease(t/.76);g.lineWidth=1.2;g.strokeStyle='#d19b61';g.stroke()
  g.restore()
 }
 // Only a few embers, falling out along the incoming momentum.
 const k=out(t),angle=Math.atan2(axis.y,axis.x)
 const alpha=(1-t)**1.7
 for(let i=0;i<(s.light?2:FRACTURE_SPARKS);i++){
  const a=angle+(n(c.seed+i*29)-.5)*1.95,dist=p.r*(.52+k*(.45+.3*n(c.seed+i*7)))
  const x=p.x+Math.cos(a)*dist,y=p.y+Math.sin(a)*dist+t*t*p.r*.21
  g.globalAlpha=alpha*.78
  const size=(2+2*n(c.seed+i*9))*(1-t*.68)
  shard(g,x,y,a+t*.8,size,'gold')
  if(i===0)glow(s,'gold',x,y,size*2.1,.52)
 }
 g.globalAlpha=1
}
