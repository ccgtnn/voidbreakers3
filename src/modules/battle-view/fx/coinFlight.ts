import {clamp,ease,type Point} from './light.ts'

export const BOUNCE=690
export const CREDIT=1050
export const COIN_END=CREDIT+380
export const COIN_TEXTURE=-1
export interface Flight {start:Point;floor:Point;mana:Point}

// Flight and rebound share gravity. The last few frames pull the coin into the counter.
export function toss({start,floor,mana}:Flight,ms:number){
 const second=ms>=BOUNCE
 const t=clamp(second?(ms-BOUNCE)/(CREDIT-BOUNCE):ms/BOUNCE)
 const a=second?floor:start,b=second?mana:floor
 // Cap the arc for an opponent toss or a drop near the top of the field.
 const clearance=(point:Point)=>Math.sqrt(Math.max(0,point.y-1.6*floor.r))
 const ceiling=(clearance(a)+clearance(b))**2/4
 const lift=Math.min(ceiling,second?floor.r*1.65:floor.r*6.05)
 const scale=second?1-ease((t-.3)/.7):1
 const radius=(a.r+(b.r-a.r)*t+Math.sin(t*Math.PI)*floor.r*(second?.21:.52))
 // Edge-on at the bounce, face-on at the apex, then a final tumble.
 const pitch=second?2.5*Math.PI+t*Math.PI*1.5:Math.PI*(.12+2.38*t)
 return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t-4*lift*t*(1-t),
  r:radius*scale,pitch,tilt:-.35+.68*clamp(ms/CREDIT),roll:ms*.0018}
}
