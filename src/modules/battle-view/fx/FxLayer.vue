<script setup lang="ts">
import { inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { flyToken, LANDING_MS } from './landing'
import { meleeMotion } from './melee'
import { FxPlayer } from './player'
import type { FxPlan } from './plan'
import type { Point } from './light'
const props=defineProps<{plan:FxPlan;tick:(elapsed:number)=>void;reducedMotion:boolean}>()
const canvas=ref<HTMLCanvasElement>()
let player:FxPlayer|undefined,root:HTMLElement|undefined,resize:ResizeObserver|undefined,media:MediaQueryList|undefined
let previous=new Map<number,HTMLImageElement>(),lastWidth=0,lastHeight=0
// An explicit choice is scoped to the providing Vue app. Other arenas follow the OS.
const motionChoice=inject<()=>boolean|undefined>('battle:reduceMotion',()=>undefined)
const reduced=()=>props.reducedMotion||(motionChoice()??!!media?.matches)
function snapshot(){
 const anchors=new Map<string,Point>(),images=new Map<number,HTMLImageElement>()
 if(!root)return {anchors,images,width:0,height:0}
 const box=root.getBoundingClientRect()
 for(const el of root.querySelectorAll<HTMLElement>('[data-slot],[data-hero],[data-row]')){
  const p=el.getBoundingClientRect()
  const key=el.dataset.slot??(el.dataset.hero!==undefined?'hero:'+el.dataset.hero:el.dataset.row!)
  anchors.set(key,{x:p.left-box.left+p.width/2,y:p.top-box.top+p.height/2,r:Math.min(p.width,p.height)*.43})
  if(el.dataset.unitUid!==undefined){const img=el.querySelector<HTMLImageElement>('.unit-portrait img');if(img)images.set(Number(el.dataset.unitUid),img)}
 }
 return {anchors,images,width:box.width,height:box.height}
}
let flight:ReturnType<typeof flyToken>
function settle(){flight?.(Infinity);flight=undefined}
function finish(){settle();player?.clear();props.tick(Infinity)}
function refresh(){
 settle()
 const next=snapshot()
 // Keep loaded portraits for the transition from token to canvas.
 const images=new Map([...previous,...next.images])
 previous=next.images
 lastWidth=next.width;lastHeight=next.height
 if(reduced()||document.hidden){finish();return}
 const {plan,tick}=props
 if(root&&plan.landing)flight=flyToken(root,plan.landing)
 const motion=root&&meleeMotion(root,plan,next.anchors)
 player?.play(plan,next.anchors,images,next.width,next.height,elapsed=>{
  if(plan!==props.plan)return
  if(flight){
   flight(elapsed)
   if(elapsed>=LANDING_MS)flight=undefined
  }
  tick(elapsed)
 },motion)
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
 settle()
 resize?.disconnect();media?.removeEventListener('change',preference);document.removeEventListener('visibilitychange',visibility);player?.dispose();previous.clear()
})
</script>
<template>
 <canvas ref="canvas" class="battle-fx" width="1" height="1" aria-hidden="true" data-running="false"></canvas>
</template>
