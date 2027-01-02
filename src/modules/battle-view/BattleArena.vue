<script setup lang="ts">
import CoinBurst from './fx/CoinBurst.vue'
import { coin } from '../../shared/contracts/coin.ts'
import {statTone} from './statTone'
import { computed, ref, shallowRef, watch } from 'vue'
import { coveringSlot, ROWS } from '../../shared/contracts/battle.ts'
import type { BattleView, Command, Side, Slot, Target, UnitTarget, CharacterTarget } from '../../shared/contracts/battle.ts'
import type { ArtId, Catalog } from '../../shared/contracts/cards.ts'
import CardFace from './CardFace.vue'
import UnitToken from './UnitToken.vue'
import { describeAction, turnSummary } from './opponentTurn'
import type { BattleEvent } from '../../shared/contracts/battle.ts'
import { eventFeedback, visibleMarks } from './eventFeedback'
import FxLayer from './fx/FxLayer.vue'
import { presentImpact, type Display } from './fx/impact'
import { deployment } from './fx/landing'
import { planFeedback, type FxVariant, type MeleeVariant, type DeathVariant } from './fx/plan'
import type { FrostVariant } from './fx/frost'
import { useBattleGesture } from './useBattleGesture'
import './arena.css'
import './hand.css'
const props=defineProps<{view:BattleView;legal:readonly Command[];catalog:Catalog;art:(id:ArtId)=>string|undefined;playerName:string;enemyName:string;playerArt:ArtId;enemyArt:ArtId;busy:boolean;error:string;reducedMotion:boolean;fxVariant?:FxVariant;meleeVariant?:MeleeVariant;deathVariant?:DeathVariant;frostVariant?:FrostVariant;inputLocked?:boolean;lockHint?:string;confirmConcede?:(accept:()=>void)=>void}>()
const emit=defineEmits<{command:[Command];restart:[];leave:[];settled:[number]}>()
const forge=new URL('./art/forge.webp',import.meta.url).href
type Play=Extract<Command,{kind:'play'}>
type Attack=Extract<Command,{kind:'attack'}>
const hand=ref<HTMLElement>()
const handUid=ref<number>(),placement=ref<Slot>(),attacker=ref<UnitTarget>(),inspected=ref<string>(),inspectedTarget=ref<UnitTarget>()
const historyOpen=ref(false)
const history=ref<string[]>([])
const frame=shallowRef<Display>({fighters:props.view.fighters,pending:false,landed:true})
const fighters=computed(()=>frame.value.fighters)
const player=computed(()=>fighters.value[0]),enemy=computed(()=>fighters.value[1])
const covered=(side:Side,slot:Slot)=>!!props.view.rules.cover&&coveringSlot(side,slot,fighters.value[side].board)!==undefined
const queued=shallowRef<Command>()
const active=computed(()=>props.view.active===0&&!props.busy&&!props.inputLocked&&props.view.winner===null)
const selected=computed(()=>props.view.hand.find(h=>h.uid===handUid.value))
const card=computed(()=>props.catalog[selected.value?.cardId??inspected.value??''])
const inspectedUnit=computed(()=>{
 const t=inspectedTarget.value,u=t&&fighters.value[t.side].board[t.slot]
 return !selected.value&&u&&u.uid===t?.uid?u:undefined
})
const inspectedMarked=computed(()=>inspectedUnit.value?.marked)
const previewText=computed(()=>{
 const c=card.value
 if(c?.kind==='unit'&&c.beast&&c.faction==='neutral')return 'Зверь. Получает усиления стаи.'
 if(c?.kind==='spell'&&c.effect.kind==='armorShot'&&selected.value){
  const cost=Math.min(player.value.armor,c.effect.cap)
  const target=c.effect.scope==='chosenRow'?'каждому врагу в ряду':'одному врагу'
  return 'Урон '+(c.effect.amount+cost)+' '+target+'. Расход брони: '+cost+'. Останется: '+(player.value.armor-cost)+'.'
 }
 if(!c||!selected.value||!active.value||!props.view.playedThisTurn)return c?.text
 const effect=c.kind==='spell'?c.effect:c.abilities.find(a=>a.on==='deploy')?.effect
 return effect?.kind==='combo'?effect.activeText:c.text
})
const plays=computed(()=>props.legal.filter((a):a is Play=>a.kind==='play'&&a.handUid===handUid.value))
const attacks=computed(()=>props.legal.filter((a):a is Attack=>a.kind==='attack'&&a.source.uid===attacker.value?.uid))
const targets=computed(()=>{
 if(handUid.value!==undefined)return plays.value.filter(a=>card.value?.kind==='spell'||placement.value===a.slot).flatMap(a=>a.target?[a.target]:[])
 return attacks.value.map(a=>a.target)
})
const cast=computed(()=>plays.value.find(a=>a.slot===undefined&&a.target===undefined))
const ready=(slot:Slot)=>props.legal.some(a=>a.kind==='attack'&&a.source.slot===slot)
const placeable=(slot:Slot)=>plays.value.some(a=>a.slot===slot)
const same=(a:Target|undefined,b:Target|undefined)=>!!a&&!!b&&a.kind===b.kind&&a.side===b.side&&(a.kind==='hero'||a.kind==='unit'&&b.kind==='unit'&&a.slot===b.slot&&a.uid===b.uid||a.kind==='row'&&b.kind==='row'&&a.row===b.row)
function unitTarget(side:Side,slot:Slot):UnitTarget|undefined {const u=props.view.fighters[side].board[slot];return u?{kind:'unit',side,slot,uid:u.uid}:undefined}
const targetable=(t:Target|undefined)=>targets.value.some(a=>same(a,t))
// Keep the original legal command, including the placement for deploy effects.
const rowPlays=computed(()=>{
 const rows=new Map<string,Play>()
 if(active.value)for(const a of plays.value){
  const t=a.target
  if(t?.kind==='row'&&a.slot===placement.value&&a.revision===props.view.revision)
   rows.set(t.side+':row:'+t.row,a)
 }
 return rows
})
const aimedRow=ref<string>()
function rowAt(x:number,y:number){
 return document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-row]')?.dataset.row
}
function move(e:PointerEvent){
 moveGesture(e)
 if(drag.value?.id===e.pointerId&&drag.value.moved&&rowPlays.value.size)
  aimedRow.value=rowAt(e.clientX,e.clientY)
}
const ghost=ref<HTMLElement>()
let dragged:DOMRect|undefined
let submitted:{handUid:number;from:DOMRect}|undefined
function clear(){aimedRow.value=undefined;dragged=undefined;handUid.value=undefined;placement.value=undefined;attacker.value=undefined;inspected.value=undefined;inspectedTarget.value=undefined}
// Keep only the first intent while the previous hit still owns the board.
function send(a:Command|undefined){
 if(!a||!active.value||queued.value||a.revision!==props.view.revision)return
 submitted=a.kind==='play'&&dragged?{handUid:a.handUid,from:dragged}:undefined
 clear()
 if(frame.value.pending)queued.value=a
 else emit('command',a)
}
watch(()=>frame.value.pending,pending=>{
 const a=queued.value
 if(pending||!a)return
 queued.value=undefined
 // BattlePage caches the legal list for this revision. Never replay a stale intent.
 if(active.value&&a.revision===props.view.revision&&props.legal.includes(a))emit('command',a)
},{flush:'post'})
function leave(){
 queued.value=undefined
 emit('leave')
}
function selectHand(uid:number){
 if(queued.value||props.inputLocked)return
 if(handUid.value!==uid){clear();handUid.value=uid}
}
function selectUnit(side:Side,slot:Slot){
 const t=unitTarget(side,slot)
 if(!t)return
 if(side===0&&active.value&&ready(slot)){
  clear();attacker.value=t;inspected.value=props.view.fighters[side].board[slot]?.cardId;inspectedTarget.value=t
 }else if(handUid.value===undefined&&!attacker.value){inspected.value=props.view.fighters[side].board[slot]?.cardId;inspectedTarget.value=t}
}
function chooseTarget(t:CharacterTarget){
 if(!active.value)return
 if(handUid.value!==undefined){
  send(plays.value.find(a=>a.slot===placement.value&&same(a.target,t)));return
 }
 if(attacker.value)send(attacks.value.find(a=>same(a.target,t)))
}
function chooseSlot(side:Side,slot:Slot){
 if(queued.value||props.inputLocked)return
 const t=unitTarget(side,slot)
 if(t&&targetable(t)){chooseTarget(t);return}
 if(side===0&&handUid.value!==undefined&&placeable(slot)&&!t){
  placement.value=slot
  const p=plays.value.find(a=>a.slot===slot&&a.target===undefined);if(p)send(p)
  return
 }
 if(t&&handUid.value===undefined)selectUnit(side,slot)
}
const hasAction=(uid:number)=>props.legal.some(a=>a.kind==='play'&&a.handUid===uid)
const hint=computed(()=>{
 if(props.error)return props.error
 if(props.inputLocked)return props.lockHint||'Показ охоты'
 if(queued.value)return queued.value.kind==='end'?'Завершаем ход…':'Действие принято'
 if(props.view.winner!==null)return 'Бой завершён'
 if(!active.value)return action.value?.play?'Противник разыгрывает карту':action.value?'Атака противника':'Противник делает ход…'
 if(attacker.value)return 'Выбери цель атаки'
 if(selected.value){
   if(!plays.value.length){
    if(card.value && card.value.cost>player.value.mana)return 'Не хватает маны'
    if(card.value?.kind==='unit'&&player.value.board.every(Boolean))return 'Нет места на поле'
    return 'Нет доступного розыгрыша'
   }
   if(rowPlays.value.size)return rowPlays.value.values().next().value?.target?.side===1?'Выбери ряд противника':'Выбери свой ряд'
   if(card.value?.kind==='unit')return placement.value===undefined?'Выбери свободное место':'Выбери цель эффекта'
   if(cast.value)return 'Разыграй заклинание'
   return 'Выбери цель заклинания'
 }
 return 'Выбери карту или готовый отряд'
})
const winnerText=computed(()=>props.view.winner===0?'Победа':props.view.winner===1?'Поражение':'Ничья')
const feedback=computed(()=>eventFeedback(props.view.events,props.catalog))
const fxPlan=shallowRef(planFeedback([]))
const markStyle=(id:string,index:number)=>({'--event-index':index,'--event-delay':(fxPlan.value.delays.get(id)??0)+'ms'})
const armorHit=(side:Side)=>feedback.value.marks.get('hero:'+side)?.some(m=>m.kind==='absorb')
const meleeContact=(id:string)=>fxPlan.value.melee?.contacts.includes(id)
const huntContact=(id:string)=>fxPlan.value.hunt?.contacts.some(c=>c.event.id===id)
const gain=(uid:number)=>frame.value.landed&&!props.reducedMotion
 ?fxPlan.value.cues.find(c=>c.kind==='buff'&&c.targetUid===uid):undefined
const marks=(side:Side,slot?:Slot)=>{
 const batch=feedback.value.marks.get(slot===undefined?'hero:'+side:side+':'+slot)
 const occupant=slot===undefined?undefined:fighters.value[side].board[slot]?.uid
 const hunt=fxPlan.value.hunt
 if(hunt&&hunt.target.side===side&&hunt.target.slot===slot){
  const mark=batch?.find(m=>m.id===frame.value.contactId&&m.uid===hunt.target.uid&&(occupant===undefined||occupant===m.uid))
  return mark?[mark]:[]
 }
 const melee=fxPlan.value.melee
 if(melee&&batch){
  // Render these numbers only on the RAF contact, not on a parallel CSS delay.
  // Exclude a redundant death cross for the two participants.
  const participant=(m:{uid?:number})=>slot===undefined?melee.target.kind==='hero'&&melee.target.side===side:
   m.uid===melee.source.uid||melee.target.kind==='unit'&&m.uid===melee.target.uid
  return batch.filter(m=>(occupant===undefined||m.uid===occupant)&&
   (props.reducedMotion||m.kind!=='buff')&&(props.fxVariant==='classic'||m.kind!=='mark')&&(props.frostVariant==='classic'||m.kind!=='freeze')&&
   !(m.kind==='death'&&participant(m))&&(!meleeContact(m.id)||frame.value.landed)).slice(-3)
 }
 return visibleMarks(batch,occupant).filter(m=>(props.reducedMotion||m.kind!=='buff')&&(props.fxVariant==='classic'||m.kind!=='mark')&&(props.frostVariant==='classic'||m.kind!=='freeze')&&
  !(m.kind==='death'&&fxPlan.value.deathHandoff!==undefined&&fxPlan.value.departures?.some(u=>u.uid===m.uid)))
}
const attacking=(side:Side,slot:Slot)=>feedback.value.attackers.has(fighters.value[side].board[slot]?.uid??-1)
const {drag,released,down:beginDrag,move:moveGesture,up,cancel,captureClick,resetClick,finishTouch}=useBattleGesture(
 origin=>origin.kind==='card'?selectHand(origin.value):selectUnit(0,origin.value as Slot),
 (origin,x,y)=>{
  if(origin.kind==='card'&&rowPlays.value.size){
   const command=rowPlays.value.get(rowAt(x,y)??'')
   if(command)send(command)
   else clear()
   return
  }
  const hit=document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-slot], [data-hero], [data-field]')
  if(origin.kind==='card'){
   if(!hit || !hand.value || y>=hand.value.getBoundingClientRect().top){clear();return}
   dragged=ghost.value?.getBoundingClientRect()
   if(cast.value&&hit.closest('[data-field]')){send(cast.value);return}
  }
  if(hit?.hasAttribute('data-slot')){
   const [side,slot]=(hit.dataset.slot??'').split(':').map(Number)
   if((side===0||side===1)&&slot!==undefined&&slot>=0&&slot<8){
    chooseSlot(side,slot as Slot)
    // A legal deployment may still need a target.
    if(origin.kind==='card'&&side===0&&placement.value===slot&&placeable(slot as Slot))return
   }
  }else if(hit?.hasAttribute('data-hero')){
   const side=Number(hit.dataset.hero);if(side===0||side===1)chooseTarget({kind:'hero',side})
  }
  if(origin.kind==='card')clear()
 },clear
)
const floating=computed(()=>drag.value??released.value)
function down(e:PointerEvent,kind:'card'|'unit',value:number){
 if(!active.value||queued.value)return
 if(kind==='card'?!hasAction(value):handUid.value!==undefined||!ready(value as Slot))return
 beginDrag(e,kind,value)
}
const action=ref<ReturnType<typeof describeAction>>()
const summary=ref({cards:'',changes:''})
let turnEvents:BattleEvent[]=[]
function focus(key:string){
 return {'move-source':action.value?.source===key,'move-target':action.value?.target===key}
}
let tick:(elapsed:number)=>void
watch(()=>props.view,(view,before,onCleanup)=>{
 if(before?.matchId!==view.matchId){before=undefined;turnEvents=[];history.value=[];summary.value={cards:'',changes:''}}
 // Pre-flush: the old hand DOM still identifies the exact copy, even after a draw.
 const transfer=props.reducedMotion?undefined:deployment(before,view)
 const from=transfer && (submitted?.handUid===transfer.handUid ? submitted.from :
  hand.value?.querySelector<HTMLElement>(`[data-hand-uid="${transfer.handUid}"]`)?.getBoundingClientRect())
 const play=view.events.find(e=>e.kind==='play')
 const coinFrom=play?.side===0&&play.cardId===coin.id
  ?submitted?.handUid===play.handUid?submitted.from:
   hand.value?.querySelector<HTMLElement>(`[data-hand-uid="${play.handUid}"] img`)?.getBoundingClientRect()
  :undefined
 submitted=undefined
 fxPlan.value=planFeedback(view.events,transfer&&from?{...transfer,from}:undefined,{coinFrom,variant:props.fxVariant,meleeVariant:props.meleeVariant,deathVariant:props.deathVariant,frostVariant:props.frostVariant,catalog:props.catalog,before,after:view})
 action.value=describeAction(view,before,props.catalog)
 if(view.active===1 && before?.active===1)turnEvents.push(...view.events)
 else if(view.active===1 || before?.active!==1)turnEvents=[]
 const nextSummary=turnSummary(turnEvents,props.catalog)
 const impact=presentImpact(before,view,fxPlan.value,props.reducedMotion,value=>{
  frame.value=value
  if(value.landed)summary.value=nextSummary
  if(!value.pending)emit('settled',view.revision)
 })
 tick=impact.tick
 onCleanup(()=>{impact.cancel();queued.value=undefined})
 clear();cancel()
 if(props.view.winner!==null)historyOpen.value=false
 history.value=[...history.value,...feedback.value.log].slice(-60)
},{immediate:true})
function end(){send(props.legal.find(a=>a.kind==='end'))}
function concede(){
 const command=props.legal.find(a=>a.kind==='concede')
 if(!command||!active.value||queued.value)return
 // Ask before send() clears the selected card or queues the command.
 if(props.confirmConcede)props.confirmConcede(()=>send(command))
 else send(command)
}
</script>
<template>
 <main class="battle-screen" :style="{'--arena-art':'url('+forge+')'}" @pointerdown.capture="resetClick" @click.capture="captureClick" @pointermove="move" @pointerup="up" @pointercancel="cancel" @lostpointercapture="cancel" @touchend="finishTouch">
  <div class="combat-shell" :aria-busy="busy || frame.pending" :data-revision="view.revision" :class="{'player-active':active,'reduced-fx':reducedMotion}">
   <header class="combat-toolbar">
    <button class="combat-icon" aria-label="Покинуть бой" @click="leave">‹</button>
    <div><h1>Кузня разлома</h1><p>{{hint}}</p></div>
    <button class="combat-icon" aria-label="Журнал боя" @click="historyOpen=true">☰</button>
   </header>
   <div class="fighter-hud foe-hud" :style="{'--fighter-art':'url('+art(enemyArt)+')'}">
    <div class="fighter-info"><strong>{{enemyName}}</strong><span>Рука {{enemy.handCount}} · Колода {{enemy.deckCount}}</span></div>
    <button class="hero-portrait" :class="{...focus('hero:1'),targetable:targetable({kind:'hero',side:1})}" data-hero="1" aria-label="Герой противника" @click="chooseTarget({kind:'hero',side:1})">
     <img :src="art(enemyArt)" alt="" draggable="false"><b class="hero-health" :class="statTone(enemy.health,enemy.maxHealth)">{{Math.max(0,enemy.health)}}</b><b v-if="enemy.armor" :key="enemy.armor" class="hero-armor" :class="{dented:armorHit(1)}" :title="'Броня · '+enemy.armor">{{enemy.armor}}</b>
     <span v-for="(mark,i) in marks(1)" :key="mark.id" class="event-float" :class="[mark.kind,{'melee-contact':meleeContact(mark.id)}]" :style="markStyle(mark.id,i)">{{mark.label}}<strong v-if="mark.healthLoss" class="health-spill">−{{mark.healthLoss}}</strong></span>
    </button>
    <div class="mana-hud"><span>Мана</span><b>{{Math.min(enemy.mana,enemy.maxMana)}}/{{enemy.maxMana}}<span v-if="enemy.mana>enemy.maxMana" style="color:#81f4ff"> +1</span></b></div>
   </div>
   <div class="combat-board" data-field :style="{backgroundImage:'url('+forge+')'}">
    <template v-for="side in ([1,0] as const)" :key="side">
     <div v-for="(row,r) in ROWS" :key="side+':'+r" class="board-row" :data-row="side+':row:'+r" :class="[focus(side+':row:'+r),side===1?'foe-row':'own-row',{'row-legal':rowPlays.has(side+':row:'+r),'row-aim':aimedRow===side+':row:'+r}]">
      <button v-if="rowPlays.has(side+':row:'+r)" class="row-choice" :aria-label="(side===1?'Ряд противника ':'Ваш ряд ')+(Number(r)+1)" @click="send(rowPlays.get(side+':row:'+r))"></button>
      <button v-for="slot in row" :key="slot" class="board-slot" :inert="rowPlays.size>0" :class="{...focus(side+':'+slot),occupied:!!fighters[side].board[slot],attacking:attacking(side,slot),ready:side===0&&ready(slot),placeable:side===0&&placeable(slot),targetable:targetable(unitTarget(side,slot)),chosen:side===0&&(attacker?.slot===slot||placement===slot)}" :data-slot="side+':'+slot" :data-unit-uid="fighters[side].board[slot]?.uid" :aria-label="(side===0?'Ваш':'Вражеский')+' слот '+(slot+1)+(fighters[side].board[slot]?' · '+catalog[fighters[side].board[slot]!.cardId]?.name+(fighters[side].board[slot]!.marked?' · Метка':'')+(fighters[side].board[slot]!.frozenUntil?' · Заморожен':'')+(covered(side,slot)?' · Прикрыт':''):'')" @pointerdown="side===0&&down($event,'unit',slot)" @click="chooseSlot(side,slot)">
       <UnitToken v-if="fighters[side].board[slot]" :key="fighters[side].board[slot]!.uid" :unit="fighters[side].board[slot]!" :active="view.active===side" :covered="covered(side,slot)" :gain="gain(fighters[side].board[slot]!.uid)" :fx-variant="fxVariant" :frost-variant="frostVariant" :card="catalog[fighters[side].board[slot]!.cardId]!" :url="art(catalog[fighters[side].board[slot]!.cardId]!.artId)"/>
       <span v-else class="empty-slot"></span>
       <span v-for="(mark,i) in marks(side,slot)" :key="mark.id" class="event-float" :class="[mark.kind,{'hunt-contact':huntContact(mark.id),'melee-contact':meleeContact(mark.id)}]" :style="markStyle(mark.id,i)">{{mark.label}}</span>
      </button>
     </div>
     <div v-if="side===1" class="board-divider" aria-hidden="true"><i></i><span>◇</span><i></i></div>
    </template>
   </div>
   <div class="fighter-hud player-hud" :style="{'--fighter-art':'url('+art(playerArt)+')'}">
    <div class="fighter-info"><strong>{{playerName}}</strong><div class="player-mana"><b>{{Math.min(player.mana,player.maxMana)}}/{{player.maxMana}}<span v-if="player.mana>player.maxMana" style="color:#81f4ff"> +1</span></b> <span>маны · колода {{player.deckCount}}</span></div></div>
    <button class="hero-portrait" :class="{...focus('hero:0'),targetable:targetable({kind:'hero',side:0})}" data-hero="0" aria-label="Ваш герой" @click="chooseTarget({kind:'hero',side:0})">
     <img :src="art(playerArt)" alt="" draggable="false"><b class="hero-health" :class="statTone(player.health,player.maxHealth)">{{Math.max(0,player.health)}}</b><b v-if="player.armor" :key="player.armor" class="hero-armor" :class="{dented:armorHit(0)}" :title="'Броня · '+player.armor">{{player.armor}}</b>
     <span v-for="(mark,i) in marks(0)" :key="mark.id" class="event-float" :class="[mark.kind,{'melee-contact':meleeContact(mark.id)}]" :style="markStyle(mark.id,i)">{{mark.label}}<strong v-if="mark.healthLoss" class="health-spill">−{{mark.healthLoss}}</strong></span>
    </button>
    <button class="end-turn" :disabled="!active || !!queued" @click="end">{{active?'Конец хода':'Ожидание'}}</button>
   </div>
   <div class="card-detail" aria-live="polite">
    <template v-if="card">
     <div class="hand-preview" :style="{'--preview-art':art(card.artId)?'url('+art(card.artId)+')':'none'}">
      <strong><b class="preview-price" :aria-label="card.cost+' маны'">{{card.cost}}</b>{{card.name}}
       <small v-if="card.kind==='unit'" aria-label="Атака и здоровье"><b :class="statTone(inspectedUnit?.attack??card.attack,card.attack)">{{inspectedUnit?.attack??card.attack}}</b> / <b :class="statTone(inspectedUnit?.health??card.health,card.health)">{{inspectedUnit?.health??card.health}}</b></small>
      </strong>
      <span><template v-if="inspectedUnit?.flurry&&card.kind==='unit'&&!card.keywords?.includes('flurry')">Шквал. Две атаки за ход. </template>{{inspectedMarked?'Метка. Каждое попадание наносит существу на 1 урон больше. Метки не складываются':previewText}}</span>
     </div>
     <aside class="preview-controls">
      <button class="dismiss-button" aria-label="Отменить выбор" @click="clear">×</button>
      <button v-if="cast" class="cast-button" @click="send(cast)">Разыграть</button>
     </aside>
    </template>
    <div v-else-if="action || summary.cards || summary.changes" class="turn-report">
     <strong>{{action?.line || ('Ваш ход · ' + (summary.cards || 'Итог атаки'))}}</strong>
     <span>{{summary.changes || (active ? 'Карты противника за ход' : 'Ход противника')}}</span>
    </div>
    <div v-else><strong>{{view.active===0?'Ваш ход':'Ход противника'}} · {{Math.ceil(view.turn/2)}}</strong><span>Нажми карту или перетащи её на поле.</span></div>
   </div>
   <div ref="hand" class="combat-hand" :class="{'crowded':view.hand.length>5}" aria-label="Ваша рука">
    <button v-for="h in view.hand" :key="h.uid" class="hand-card" :class="{selected:h.uid===handUid,playable:hasAction(h.uid)}" :aria-pressed="h.uid===handUid" :aria-label="catalog[h.cardId]?.name" @pointerdown="down($event,'card',h.uid)" @click="selectHand(h.uid)" :data-hand-uid="h.uid" :data-card-id="h.cardId">
     <CardFace :card="catalog[h.cardId]!" :url="art(catalog[h.cardId]!.artId)"/>
    </button>
   </div>
   <CoinBurst :view="view" :url="art(coin.artId)" :reduced="reducedMotion"/>
   <FxLayer :tick="tick" :plan="fxPlan" :reduced-motion="reducedMotion"/>
  </div>
  <div ref="ghost" v-if="floating?.moved&&floating.kind==='card'&&card" class="drag-ghost" :class="{'row-drag':rowPlays.size}" :style="{left:floating.x+'px',top:floating.y+'px'}"><CardFace :card="card" :url="art(card.artId)"/></div>
  <div v-if="historyOpen" class="combat-overlay" @click.self="historyOpen=false"><section role="dialog" aria-modal="true" class="combat-dialog"><button class="dialog-close" aria-label="Закрыть журнал" @click="historyOpen=false">×</button><h2>Журнал боя</h2><ol><li v-for="(line,i) in history.slice().reverse()" :key="i">{{line}}</li></ol><button class="dialog-secondary" @click="historyOpen=false">Вернуться в бой</button><button class="dialog-secondary" :disabled="busy" @click="historyOpen=false;concede()">Сдаться</button></section></div>
  <div v-if="view.winner!==null && !frame.pending" class="combat-overlay result-overlay"><section class="combat-dialog result" role="dialog" aria-modal="true"><img class="result-emblem" :src="art(playerArt)" alt=""><h2>{{winnerText}}</h2><p>{{Math.ceil(view.turn/2)}} раундов</p><slot name="resultActions"><button class="end-turn" @click="emit('restart')">Сыграть снова</button><button class="dialog-secondary" @click="leave">Выбор колоды</button><a class="dialog-secondary" href="#/">Главное меню</a></slot></section></div>
 </main>
</template>
