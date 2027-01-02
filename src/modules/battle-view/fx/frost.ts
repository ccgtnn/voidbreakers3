import {ROWS} from '../../../shared/contracts/battle.ts'
import type {BattleEvent,BattleView} from '../../../shared/contracts/battle.ts'
import {targetKey} from '../eventFeedback.ts'
import type {Cue} from './plan.ts'
import {clamp,ease,envelope,n,out,glow,type Scene} from './light.ts'

export type FrostVariant='classic'|'frost'
export const FROST_WAVE_MS=560
export const FROST_LOCK_MS=340
export const FROST_THAW_MS=360
export const FROST_SHARDS=5
export type FrostCueKind='frostRow'|'frostLock'|'frostThaw'
export const isFrostCue=(c:Cue)=>c.kind==='frostRow'||c.kind==='frostLock'||c.kind==='frostThaw'

export interface FrostOccupant {uid:number;frozen:boolean}
export type FrostState=ReadonlyMap<string,FrostOccupant>
export function frostState(view:BattleView):FrostState{
 const state=new Map<string,FrostOccupant>()
 for(const side of [0,1] as const)for(const [slot,u] of view.fighters[side].board.entries()){
  if(u)state.set(side+':'+slot,{uid:u.uid,frozen:u.frozenUntil!==0})
 }
 return state
}
export function validFrostCue(c:Cue,state:FrostState){
 if(c.kind==='frostRow')return false // no stale row wave after a subsequent command
 const unit=state.get(c.at)
 return !!unit&&unit.uid===c.uid&&unit.frozen===(c.kind==='frostLock')
}

/** Read only verified public outcomes. Expiry has no dedicated public event;
 * a contiguous projection diff of the same uid is its authoritative signal.
 */
export function frostFeedback(events:readonly BattleEvent[],before:BattleView|undefined,after:BattleView,contact:number,rowFreeze=false):Cue[]{
 const state=frostState(after),locks=new Map<number,Cue>(),cues:Cue[]=[]
 const play=events.find(e=>e.kind==='play'),row=play?.target?.kind==='row'?play.target:undefined
 const seed=(i:number)=>(after.revision*19+i*7)%257
 for(const e of events){
  if(e.kind!=='freeze'||!e.after.frozenUntil)continue
  const at=targetKey(e.target)
  if(state.get(at)?.uid!==e.target.uid||!state.get(at)?.frozen)continue
  locks.set(e.target.uid,{kind:'frostLock',at,uid:e.target.uid,tint:'ice',start:contact,duration:FROST_LOCK_MS,seed:seed(e.index)})
 }
 if(row&&(rowFreeze||events.some(e=>e.kind==='freeze'&&e.target.side===row.side&&(ROWS[row.row] as readonly number[]).includes(e.target.slot)))){
  cues.push({kind:'frostRow',at:targetKey(row),tint:'ice',start:Math.max(0,contact-220),duration:FROST_WAVE_MS,seed:seed(play!.index)})
 }
 cues.push(...locks.values())
 if(before?.matchId===after.matchId&&before.revision+1===after.revision&&before.viewer===after.viewer){
  const old=frostState(before)
  for(const [at,unit] of state){
   const prev=old.get(at)
   if(prev?.uid===unit.uid&&prev.frozen&&!unit.frozen)
    cues.push({kind:'frostThaw',at,uid:unit.uid,tint:'ice',start:contact,duration:FROST_THAW_MS,seed:seed(unit.uid)})
  }
 }
 return cues
}

export interface Rect {x:number;y:number;width:number;height:number}
export interface FrostFrame extends Rect {guard?:boolean;uid?:number;masks:readonly Rect[]}
export type FrostFrames=ReadonlyMap<string,FrostFrame>

function protect(g:CanvasRenderingContext2D,masks:readonly Rect[]){
 for(const m of masks){
  g.beginPath();g.rect(-10000,-10000,20000,20000)
  g.rect(m.x-1.5,m.y-1.5,m.width+3,m.height+3)
  g.clip('evenodd')
 }
}
const texture=typeof Image==='undefined'?undefined:new Image()
if(texture)texture.src=new URL('./frost-rim.webp',import.meta.url).href

function rowWave(s:Scene,f:FrostFrame,t:number){
 const {g,seed}=s,{x,y,width:w,height:h}=f
 protect(g,f.masks)
 g.beginPath();g.rect(x,y,w,h);g.clip()
 const a=envelope(t,.13,.38),head=x+w*(1.46*t-.14)
 // Drift across the selected row in two irregular layers.
 for(let i=0;i<(s.light?20:40);i++){
  const u=n(seed+i),v=n(seed+i*7)
  const px=head-w*.32*u,py=y+h*(.53+.35*Math.sin(u*8+t*6)+.18*(v-.5))
  glow(s,'ice',px,py,h*(.42+v*.6),a*.19,h*(.22+u*.28))
  glow(s,'ice',px,py,h*(.035+.08*v),a*(1-u),h*.045)
 }
}
function lock(s:Scene,f:FrostFrame,t:number){
 const {x,y,width:w,height:h}=f
 protect(s.g,f.masks)
 for(const side of [-1,1]){
  const px=x+w*(.5+side*.44),py=y+h*(1-out(t)*1.05)
  glow(s,'ice',px,py,w*.55,envelope(t),h*.8)
 }
}
function thaw(s:Scene,f:FrostFrame,t:number){
 if(!texture?.naturalWidth)return
 const {g,seed}=s,{x,y,width:w,height:h}=f
 protect(g,f.masks)
 const k=out(t),size=texture.naturalWidth
 g.translate(x+w*.5,y+h*.445)
 if(f.uid!==undefined&&f.uid%2===0)g.scale(-1,1)
 // Cut the same painted rim into transparent tiles, keeping the portrait clear.
 for(let i=0;i<16;i++){
  const col=i%4,row=Math.floor(i/4)
  if(col>0&&col<3&&row>0&&row<3)continue
  const a=col-1.5,b=row-1.5,v=n(seed+i)
  g.save()
  g.translate(w*a*(.275+k*.09*v),h*(b*.29+t*t*(.3+v*.24)))
  g.rotate(a*(v-.5)*k*1.85)
  g.globalAlpha=1-ease((t-v*.15)/.85)
  g.drawImage(texture,col*size/4,row*size/4,size/4,size/4,-w*.14,-h*.15,w*.28,h*.3)
  glow(s,'ice',0,0,w*.18,.38)
  g.restore()
 }
}
export function paintFrost(s:Scene,c:Cue,t:number,frames:FrostFrames){
 const f=frames.get(c.at)
 if(!f||c.kind!=='frostRow'&&f.uid!==c.uid)return
 const {g}=s;g.save()
 if(c.kind==='frostRow')rowWave(s,f,t)
 else if(c.kind==='frostLock')lock(s,f,t)
 else if(c.kind==='frostThaw')thaw(s,f,t)
 g.restore()
}
