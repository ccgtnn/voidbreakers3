import { onUnmounted, ref } from 'vue'

type Origin={kind:'card'|'unit';value:number}
type Gesture=Origin & {id:number;type:string;startX:number;startY:number;x:number;y:number;moved:boolean}
type Tap={id:number;target:HTMLElement;x:number;y:number;moved:boolean}

/** Pointer input only. The arena resolves drops against its current legal commands. */
export function useBattleGesture(begin:(origin:Origin)=>void,drop:(origin:Origin,x:number,y:number)=>void,abort:()=>void){
 const drag=ref<Gesture>(),released=ref<Gesture>()
 let tap:Tap|undefined,pendingTap:HTMLElement|undefined,suppressClick=false,pendingDrop:number|undefined
 function resetClick(e:PointerEvent){
  suppressClick=false
  if(e.pointerType!=='touch'||!e.isPrimary)return
  const target=(e.target as HTMLElement).closest<HTMLElement>('button,a[href]')
  if(target&&!(target instanceof HTMLButtonElement&&target.disabled))tap={id:e.pointerId,target,x:e.clientX,y:e.clientY,moved:false}
 }
 function down(e:PointerEvent,kind:Origin['kind'],value:number){
  if(e.button!==0||!e.isPrimary||drag.value)return
  drag.value={kind,value,id:e.pointerId,type:e.pointerType,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false}
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
 }
 function move(e:PointerEvent){
  if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>7)tap.moved=true
  const d=drag.value;if(!d||d.id!==e.pointerId)return
  d.x=e.clientX;d.y=e.clientY
  if(d.moved)return
  const dx=d.x-d.startX,dy=d.y-d.startY
  // Horizontal swipes on the hand retain native scrolling. Vertical swipes lift a card.
  if(d.kind==='card'&&d.type==='touch'&&Math.abs(dx)>Math.abs(dy)*1.2)return
  if(Math.hypot(dx,dy)>7){d.moved=true;begin(d)}
 }
 function nextFrame(callback:()=>void){
  if(pendingDrop!==undefined)cancelAnimationFrame(pendingDrop)
  pendingDrop=requestAnimationFrame(()=>{pendingDrop=undefined;callback()})
 }
 function up(e:PointerEvent){
  move(e)
  const d=drag.value
  if(d?.id===e.pointerId){
   drag.value=undefined
   if(d.moved){
    tap=undefined;suppressClick=true
    const x=e.clientX,y=e.clientY
    // Preserve the captured element until the native touchend has finished.
    if(d.type==='touch'){
     released.value=d
     nextFrame(()=>{released.value=undefined;drop(d,x,y)})
    }
    else drop(d,x,y)
    return
   }
  }
  if(tap?.id===e.pointerId){
   const t=tap;tap=undefined
   const hit=document.elementFromPoint(e.clientX,e.clientY)
   // Touch browsers may suppress a compatibility click after drag. Dispatch exactly
   // one tap for an unmoved pointer that is released over its original control.
   if(!t.moved&&hit&&t.target.contains(hit)){
    suppressClick=true
    pendingTap=t.target
   }
  }
 }
 function finishTouch(e:TouchEvent){
  // Suppress the browser compatibility click before any route or match replacement.
  // Otherwise a ghost click can land on the menu link underneath the former arena.
  if(!suppressClick)return
  if(e.cancelable)e.preventDefault()
  const target=pendingTap;pendingTap=undefined
  if(target?.isConnected)target.click()
 }
 function cancel(e?:PointerEvent){
  const d=drag.value
  if(e&&d?.id===e.pointerId&&d.moved){
   suppressClick=true
   abort()
  }
  if(!e||d?.id===e.pointerId)drag.value=undefined
  if(!e||tap?.id===e.pointerId)tap=undefined
  if(!e){pendingTap=undefined;released.value=undefined}
  if(!e&&pendingDrop!==undefined){cancelAnimationFrame(pendingDrop);pendingDrop=undefined}
 }
 function captureClick(e:MouseEvent){
  // Keyboard and our one explicit touch tap are detail=0 and stay accessible.
  if(!suppressClick||e.detail===0)return
  suppressClick=false;e.preventDefault();e.stopPropagation()
 }
 onUnmounted(()=>cancel())
 return {drag,released,down,move,up,cancel,captureClick,resetClick,finishTouch}
}
