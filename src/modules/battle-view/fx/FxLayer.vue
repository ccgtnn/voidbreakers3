<script setup lang="ts">
import { inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { COIN_TEXTURE } from './coinFlight'
import { flyToken, LANDING_MS } from './landing'
import { huntMotion, meleeMotion } from './melee'
import { FxPlayer } from './player'
import type { FxPlan } from './plan'
import type { Point } from './light'
import { isFrostCue, type FrostFrame, type Rect } from './frost'
import { impactAxis, type FractureFrame, type Obstacle } from './fracture'
interface Token {node:HTMLElement;key:string;point:Point;width:number;height:number;guard:boolean}
const props=defineProps<{plan:FxPlan;tick:(elapsed:number)=>void;reducedMotion:boolean}>()
const canvas=ref<HTMLCanvasElement>()
let player:FxPlayer|undefined,root:HTMLElement|undefined,resize:ResizeObserver|undefined,media:MediaQueryList|undefined
let previous=new Map<number,HTMLImageElement>(),lastWidth=0,lastHeight=0
// An explicit choice is scoped to the providing Vue app. Other arenas follow the OS.
const motionChoice=inject<()=>boolean|undefined>('battle:reduceMotion',()=>undefined)
const reduced=()=>props.reducedMotion||(motionChoice()??!!media?.matches)
function snapshot(withFrost=false,restored?:ReadonlySet<string>){
 const anchors=new Map<string,Point>(),images=new Map<number,HTMLImageElement>(),tokens=new Map<number,Token>(),frostFrames=new Map<string,FrostFrame>()
 if(!root)return {anchors,images,tokens,frostFrames,width:0,height:0}
 const box=root.getBoundingClientRect()
 const rect=(r:DOMRect):Rect=>({x:r.left-box.left,y:r.top-box.top,width:r.width,height:r.height})
 const masks=withFrost?Array.from(root.querySelectorAll<HTMLElement>('.unit-atk,.unit-hp,.unit-armor,.unit-mark,.unit-guard'),n=>rect(n.getBoundingClientRect())):[]
 const nearby=(r:Rect)=>masks.filter(m=>m.x<r.x+r.width+3&&m.x+m.width>r.x-3&&m.y<r.y+r.height+3&&m.y+m.height>r.y-3)
 for(const el of root.querySelectorAll<HTMLElement>('[data-slot],[data-hero],[data-row]')){
  const p=el.getBoundingClientRect()
  const key=el.dataset.slot??(el.dataset.hero!==undefined?'hero:'+el.dataset.hero:el.dataset.row!)
  anchors.set(key,{x:p.left-box.left+p.width/2,y:p.top-box.top+p.height/2,r:Math.min(p.width,p.height)*.43})
  if(el.dataset.hero!==undefined){
   // Match the 32px armor plate pinned to the top-right of either hero.
   anchors.set('plate:'+key,{x:p.right-box.left-9,y:p.top-box.top+14,r:16})
   anchors.set('hero-hp:'+key,{x:p.right-box.left-11,y:p.bottom-box.top-13,r:14})
  }
  if(restored?.has(key)){
   const badges=el.querySelectorAll<HTMLElement>('.unit-hp,.hero-health,.unit-atk,.unit-armor,.hero-armor')
   badges.forEach((badge,i)=>{
    const b=rect(badge.getBoundingClientRect())
    anchors.set('life:'+key+':'+i,{x:b.x+b.width/2,y:b.y+b.height/2,r:b.width/2})
   })
  }
  if(withFrost&&el.dataset.row!==undefined){const bounds=rect(p);frostFrames.set(key,{...bounds,masks:nearby(bounds)})}
  if(el.dataset.unitUid!==undefined){
   const uid=Number(el.dataset.unitUid),node=el.querySelector<HTMLElement>('.unit-portrait')
   if(node){
    const img=node.querySelector<HTMLImageElement>('img'),r=node.getBoundingClientRect()
    if(img)images.set(uid,img)
    if(withFrost){const bounds=rect(r);frostFrames.set(key,{...bounds,uid,guard:node.classList.contains('guard'),masks:nearby(bounds)})}
    tokens.set(uid,{node,key,point:{x:r.left-box.left+r.width/2,y:r.top-box.top+r.height/2,r:Math.min(r.width,r.height)*.48},width:r.width,height:r.height,guard:node.classList.contains('guard')})
   }
  }
 }
 return {anchors,images,tokens,frostFrames,width:box.width,height:box.height}
}
let flight:ReturnType<typeof flyToken>
function settle(){flight?.(Infinity);flight=undefined}
const hiddenNodes=new Set<HTMLElement>()
function restoreDeparted(){for(const node of hiddenNodes)node.style.visibility='';hiddenNodes.clear()}
function finish(){settle();player?.clear();restoreDeparted();props.tick(Infinity)}
function refresh(){
 settle();restoreDeparted()
 const {plan,tick}=props
 const restored=plan.cues.filter(c=>c.kind==='heal'||c.kind==='buff')
 const next=snapshot(plan.cues.some(isFrostCue),restored.length?new Set(restored.map(c=>c.at)):undefined)
 // Keep loaded portraits for the transition from token to canvas.
 const images=new Map([...previous,...next.images])
 const coin=plan.cues.find(c=>c.kind==='coin')
 if(root&&coin){
  const box=root.getBoundingClientRect(),w=box.width
  const enemy=coin.side===1
  const center=(b:DOMRect,r:number)=>({x:b.left-box.left+b.width/2,y:b.top-box.top+b.height/2,r})
  const board=root.querySelector('.combat-board')!.getBoundingClientRect()
  const counter=root.querySelector(enemy?'.mana-hud b':'.player-mana b')!.getBoundingClientRect()
  const face=root.querySelector<HTMLImageElement>('[data-coin-face]')
  if(face)images.set(COIN_TEXTURE,face)
  const hero=next.anchors.get('hero:1')!
  next.anchors.set('coin-start',plan.coinFrom?center(plan.coinFrom,w*.06):{...hero,r:w*.05})
  next.anchors.set('coin-floor',{x:w*(enemy?.62:.38),y:board.top-box.top+board.height*(enemy?.59:.77),r:w*.083})
  next.anchors.set('coin-mana',center(counter,10))
 }
 previous=next.images
 lastWidth=next.width;lastHeight=next.height
 if(reduced()||document.hidden){finish();return}
 if(root&&plan.landing)flight=flyToken(root,plan.landing)
 const motion=root&&(huntMotion(root,plan,next.anchors)??meleeMotion(root,plan,next.anchors))
 const fractures=new Map<number,FractureFrame>(),handled=new Set<number>()
 const departed=new Set(plan.departures?.map(u=>u.uid))
 const strike=plan.cues.find(c=>c.kind==='strike')
 const moving=(uid:number)=>uid===strike?.uid||uid===strike?.targetUid
 const deaths=plan.cues.filter(c=>c.kind==='death'&&c.fracture&&c.uid!==undefined)
 function handoff(elapsed:number){
  for(const cue of deaths){
   const uid=cue.uid!
   if(handled.has(uid)||elapsed<cue.start)continue
   handled.add(uid)
   if(elapsed>=cue.start+cue.duration)continue
   const token=next.tokens.get(uid)
   if(!token?.node.isConnected||token.node.parentElement?.dataset.unitUid!==String(uid))continue
   const point=(moving(uid)?next.anchors.get(cue.at):undefined)??token.point
   const home=(key:string)=>next.anchors.get('slot-home:'+key)??next.anchors.get(key)
   const from=cue.from?home(cue.from):undefined
   const dest=home(cue.at)??point
   const axis=impactAxis(from,dest,cue.side)
   const obstacles:Obstacle[]=[]
   for(const [other,t] of next.tokens){
    if(!departed.has(other))obstacles.push({point:t.point,width:t.width,height:t.height,key:moving(other)?t.key:undefined})
   }
   for(const summon of plan.cues){
    if(summon.kind!=='summon')continue
    const p=home(summon.at)
    if(p)obstacles.push({point:p,width:p.r*2.2,height:p.r*2.2})
   }
   const scale=point.r/token.point.r
   fractures.set(uid,{point:{...point},width:token.width*scale,height:token.height*scale,guard:token.guard,axis,obstacles})
   // The same RAF hands the portrait to the painter, then advances the projection.
   token.node.style.visibility='hidden';hiddenNodes.add(token.node)
  }
 }
 player?.play(plan,next.anchors,images,next.width,next.height,elapsed=>{
  if(plan!==props.plan)return
  if(flight){
   flight(elapsed)
   if(elapsed>=LANDING_MS)flight=undefined
  }
  handoff(elapsed)
  tick(elapsed)
 },motion,fractures,next.frostFrames)
}
function preference(){if(reduced())finish()}
function visibility(){if(document.hidden)finish()}
watch(()=>props.plan,refresh,{flush:'post'})
watch(()=>props.reducedMotion,preference)
onMounted(()=>{
 if(!canvas.value||!canvas.value.parentElement)return
 root=canvas.value.parentElement
 media=window.matchMedia('(prefers-reduced-motion: reduce)')
 media.addEventListener('change',preference)
 document.addEventListener('visibilitychange',visibility)
 player=new FxPlayer(canvas.value)
 const first=snapshot();previous=first.images;lastWidth=first.width;lastHeight=first.height
 resize=new ResizeObserver(()=>{
  const box=root?.getBoundingClientRect()
  if(box&&(lastWidth!==box.width||lastHeight!==box.height)){finish();lastWidth=box.width;lastHeight=box.height}
 })
 resize.observe(root)
})
onBeforeUnmount(()=>{
 settle();restoreDeparted()
 resize?.disconnect();media?.removeEventListener('change',preference);document.removeEventListener('visibilitychange',visibility);player?.dispose();previous.clear()
})
</script>
<template>
 <canvas ref="canvas" class="battle-fx" width="1" height="1" aria-hidden="true" data-running="false"></canvas>
</template>
