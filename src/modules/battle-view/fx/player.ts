import type { FractureFrame } from './fracture'
import { isFrostCue, validFrostCue, paintFrost, type FrostFrames } from './frost'
import { bake } from './light'
import { paint } from './painter'
import type { Anchors, Portraits } from './painter'
import { rasterSize } from './plan'
import type { FxPlan } from './plan'

interface Run { motion?:(ms:number)=>boolean; tick:(elapsed:number)=>void; plan:FxPlan; anchors:Anchors; images:Portraits; fractures:Map<number,FractureFrame>; frostFrames:FrostFrames; began:number }
const MAX_RUNS=3
/** One bounded canvas, one animation frame subscription, no combat-state writes. */
export class FxPlayer {
 private frame=0
 private runs:Run[]=[]
 private atlas:HTMLCanvasElement|undefined
 private scale=1
 private w=0
 private h=0
 private pen:CanvasRenderingContext2D|null
 constructor(private canvas:HTMLCanvasElement){
  this.pen=canvas.getContext('2d')
 }
 play(plan:FxPlan,anchors:Anchors,images:Portraits,w:number,h:number,tick:Run['tick'],motion?:Run['motion'],fractures=new Map<number,FractureFrame>(),frostFrames:FrostFrames=new Map()){
  if(!this.pen||!w||!h)return tick(Infinity)
  // Even a revision without visual cues can end/kill/reapply a frost effect.
  let frostRepaint=false
  if(plan.frostState)for(const run of this.runs){
   const cues=run.plan.cues.filter(c=>!isFrostCue(c)||
    validFrostCue(c,plan.frostState!)&&!plan.cues.some(next=>
     isFrostCue(next)&&next.uid===c.uid||next.kind==='strike'&&(next.uid===c.uid||next.targetUid===c.uid)))
   if(cues.length!==run.plan.cues.length){run.plan={...run.plan,cues};frostRepaint=true}
  }
  if(frostRepaint&&this.atlas)this.render(performance.now(),this.pen,this.atlas)
  if(!plan.cues.length)return tick(Infinity)
  if(this.w!==w||this.h!==h)this.clear()
  if(!this.runs.length){
   const raster=rasterSize(w,h,window.devicePixelRatio)
   this.w=w;this.h=h;this.scale=raster.scale
   this.canvas.width=raster.width;this.canvas.height=raster.height
   if(!this.atlas){this.atlas=document.createElement('canvas');if(!bake(this.atlas)){this.clear();return tick(Infinity)}}
  }
  // Never paint a previous occupant over a new summon.
  const occupied=new Set(plan.cues.filter(c=>c.kind==='summon').map(c=>c.at))
  let repaint=false
  if(occupied.size)for(const run of this.runs){
   // A dead attacker is already at the collision, away from its vacated slot.
   const origin=run.anchors.get('strike-origin')
   const strike=run.plan.cues.find(c=>c.kind==='strike')
   const cues=run.plan.cues.filter(c=>{
    if(c.fracture&&c.uid!==undefined){
     const f=run.fractures.get(c.uid)
     if(!f)return !occupied.has(c.at)
     for(const key of occupied){
      const p=anchors.get(key)
      if(!p)continue
      const dist=Math.hypot(p.x-f.point.x,p.y-f.point.y)
      if(key===c.at&&dist<2.2*f.point.r)return false
      if(dist<4*f.point.r)f.obstacles.push({point:p,width:p.r*2.2,height:p.r*2.2})
     }
     return true
    }
    if(!occupied.has(c.at)&&!(c.from&&occupied.has(c.from)))return true
    if(c.kind!=='death'||!origin||strike?.uid!==c.uid)return false
    const at=run.anchors.get(c.at)
    return at && Math.hypot(at.x-origin.x,at.y-origin.y)>2*origin.r
   })
   if(cues.length===run.plan.cues.length)continue
   run.plan={...run.plan,cues}
   repaint=true
  }
  // A queued summon can mount after draw() but before the browser paints.
  // Erase stale pixels now, preserving the other half of a simultaneous KO.
  if(repaint&&this.atlas)this.render(performance.now(),this.pen,this.atlas)
  this.runs.push({tick,motion,plan,anchors,images,fractures,frostFrames,began:performance.now()})
  if(this.runs.length>MAX_RUNS)this.runs.shift()?.motion?.(Infinity)
  this.canvas.dataset.running='true'
  if(!this.frame)this.frame=requestAnimationFrame(this.draw)
 }
 private draw=(now:number)=>{
  this.frame=0
  const g=this.pen,atlas=this.atlas
  if(!g||!atlas){this.clear();return}
  for(const run of this.runs){
   const ms=now-run.began
   // A survivor can finish returning during a later revision.
   if(run.motion?.(ms))run.motion=undefined
   run.tick(ms)
  }
  this.runs=this.runs.filter(r=>now-r.began<r.plan.duration)
  if(!this.runs.length){this.clear();return}
  this.render(now,g,atlas)
  this.frame=requestAnimationFrame(this.draw)
 }
 private render(now:number,g:CanvasRenderingContext2D,atlas:HTMLCanvasElement){
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,this.canvas.width,this.canvas.height)
  g.setTransform(this.scale,0,0,this.scale,0,0)
  for(const run of this.runs){
   const elapsed=now-run.began
   for(const cue of run.plan.cues){
    const t=(elapsed-cue.start)/cue.duration
    if(t>=0&&t<1){
     const s={g,atlas,seed:cue.seed,light:this.w<=360||this.runs.length>1||run.fractures.size>3}
     if(isFrostCue(cue))paintFrost(s,cue,t,run.frostFrames)
     else paint(s,cue,t,run.anchors,run.images,run.plan.contact,run.fractures)
    }
   }
  }
 }
 clear(){
  if(this.frame)cancelAnimationFrame(this.frame)
  for(const run of this.runs)run.motion?.(Infinity)
  this.frame=0;this.runs=[];this.w=0;this.h=0
  this.canvas.width=1;this.canvas.height=1;this.canvas.dataset.running='false'
 }
 dispose(){this.clear();if(this.atlas){this.atlas.width=1;this.atlas.height=1;this.atlas=undefined}this.pen=null}
}
