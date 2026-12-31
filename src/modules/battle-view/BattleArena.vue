<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ROWS } from '../../shared/contracts/battle.ts'
import type { BattleView, Command, Side, Slot, Target, UnitTarget, CharacterTarget, BattleEvent } from '../../shared/contracts/battle.ts'
import type { ArtId, Catalog } from '../../shared/contracts/cards.ts'
import CardFace from './CardFace.vue'
import UnitToken from './UnitToken.vue'
import './arena.css'
const props=defineProps<{view:BattleView;legal:readonly Command[];catalog:Catalog;art:(id:ArtId)=>string|undefined;playerName:string;enemyName:string;playerArt:ArtId;enemyArt:ArtId;busy:boolean;error:string}>()
const emit=defineEmits<{command:[Command];restart:[];leave:[]}>()
const forge=new URL('./art/forge.webp',import.meta.url).href
type Play=Extract<Command,{kind:'play'}>
type Attack=Extract<Command,{kind:'attack'}>
const handUid=ref<number>(),placement=ref<Slot>(),attacker=ref<UnitTarget>(),inspected=ref<string>()
const historyOpen=ref(false)
const history=ref<string[]>([])
const player=computed(()=>props.view.fighters[0]),enemy=computed(()=>props.view.fighters[1])
const active=computed(()=>props.view.active===0&&!props.busy&&props.view.winner===null)
const selected=computed(()=>props.view.hand.find(h=>h.uid===handUid.value))
const card=computed(()=>props.catalog[selected.value?.cardId??inspected.value??''])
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
function clear(){handUid.value=undefined;placement.value=undefined;attacker.value=undefined;inspected.value=undefined}
function send(a:Command|undefined){if(!a||!active.value)return;clear();emit('command',a)}
function selectHand(uid:number){
 if(!active.value)return
 if(handUid.value!==uid){clear();handUid.value=uid}
}
function selectUnit(side:Side,slot:Slot){
 const t=unitTarget(side,slot)
 if(!t)return
 if(side===0&&active.value&&ready(slot)){
  clear();attacker.value=t;inspected.value=props.view.fighters[side].board[slot]?.cardId
 }else if(!handUid.value&&!attacker.value){inspected.value=props.view.fighters[side].board[slot]?.cardId}
}
function chooseTarget(t:CharacterTarget){
 if(!active.value)return
 if(handUid.value!==undefined){
  send(plays.value.find(a=>a.slot===placement.value&&same(a.target,t)));return
 }
 if(attacker.value)send(attacks.value.find(a=>same(a.target,t)))
}
function chooseSlot(side:Side,slot:Slot){
 const t=unitTarget(side,slot)
 if(t&&targetable(t)){chooseTarget(t);return}
 if(side===0&&handUid.value!==undefined&&placeable(slot)&&!t){
  placement.value=slot
  const p=plays.value.find(a=>a.slot===slot&&a.target===undefined);if(p)send(p)
  return
 }
 if(t)selectUnit(side,slot)
}
const hasAction=(uid:number)=>props.legal.some(a=>a.kind==='play'&&a.handUid===uid)
const hint=computed(()=>{
 if(props.error)return props.error
 if(props.view.winner!==null)return 'Бой завершён'
 if(!active.value)return 'Противник делает ход…'
 if(attacker.value)return 'Выбери цель атаки'
 if(selected.value){
   if(!plays.value.length)return 'Недостаточно маны или нет допустимой цели'
   if(card.value?.kind==='unit')return placement.value===undefined?'Выбери свободное место':'Выбери цель эффекта'
   if(cast.value)return 'Разыграй заклинание'
   return 'Выбери цель заклинания'
 }
 return 'Выбери карту или готовый отряд'
})
const winnerText=computed(()=>props.view.winner===0?'Победа':props.view.winner===1?'Поражение':'Ничья')
function describe(e:BattleEvent){
 if(e.kind==='play')return (e.side===0?'Вы':'Противник')+': '+(props.catalog[e.cardId]?.name??e.cardId)
 if(e.kind==='death')return 'Погиб: '+(props.catalog[e.cardId]?.name??e.cardId)
 if(e.kind==='turn')return (e.side===0?'Ваш ход':'Ход противника')+' · '+e.mana+' маны'
 if(e.kind==='fatigue')return 'Усталость · '+e.amount+' урона'
 if(e.kind==='finish')return winnerText.value
 return ''
}
watch(()=>props.view.revision,()=>{
 clear()
 history.value=[...history.value,...props.view.events.map(describe).filter(Boolean)].slice(-60)
},{immediate:true})
// Only event-driven decoration, never writes combat state.
function mark(side:Side,slot?:Slot){
 const match=(e:BattleEvent)=>'target' in e&&e.target?.side===side&&(slot===undefined?e.target.kind==='hero':e.target.kind==='unit'&&e.target.slot===slot)
 const es=props.view.events.filter(match)
 const e=es.reverse().find(e=>e.kind==='damage'||e.kind==='heal'||e.kind==='armor'||e.kind==='summon'||e.kind==='death'||e.kind==='wardBreak')
 if(!e)return undefined
 const label=e.kind==='damage'?'-'+(e.before.health+e.before.armor-e.after.health-e.after.armor):e.kind==='heal'?'+'+e.amount:e.kind==='armor'?'+'+e.amount:e.kind==='wardBreak'?'Щит':e.kind==='death'?'×':''
 return {id:e.id,kind:e.kind,label}
}
type Gesture={id:number;kind:'card'|'unit';uid?:number;slot?:Slot;startX:number;startY:number;x:number;y:number;moved:boolean}
const drag=ref<Gesture>()
let suppressUntil=0
function down(e:PointerEvent,kind:'card'|'unit',value:number){
 if(!active.value||e.button!==0)return
 if(kind==='card')selectHand(value)
 else if(handUid.value===undefined&&ready(value as Slot))selectUnit(0,value as Slot)
 else return
 if(kind==='card'&&!hasAction(value))return
 drag.value={id:e.pointerId,kind,...(kind==='card'?{uid:value}:{slot:value as Slot}),startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false}
 ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
}
function move(e:PointerEvent){
 const d=drag.value;if(!d||d.id!==e.pointerId)return
 d.x=e.clientX;d.y=e.clientY
 if(Math.hypot(d.x-d.startX,d.y-d.startY)>5)d.moved=true
}
function up(e:PointerEvent){
 const d=drag.value;if(!d||d.id!==e.pointerId)return
 drag.value=undefined;if(!d.moved)return
 suppressUntil=performance.now()+220
 const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-slot], [data-hero], [data-field]')
 if(!hit)return
 if(hit.hasAttribute('data-slot')){
  const [side,slot]=(hit.dataset.slot??'').split(':').map(Number);if((side===0||side===1)&&slot!==undefined&&slot>=0&&slot<8)chooseSlot(side,slot as Slot)
 }else if(hit.hasAttribute('data-hero')){const side=Number(hit.dataset.hero);if(side===0||side===1)chooseTarget({kind:'hero',side})}
 else if(d.kind==='card'&&cast.value)send(cast.value)
}
function cancel(){drag.value=undefined}
function clickSlot(side:Side,slot:Slot){if(performance.now()>suppressUntil)chooseSlot(side,slot)}
function clickHand(uid:number){if(performance.now()>suppressUntil)selectHand(uid)}
function end(){send(props.legal.find(a=>a.kind==='end'))}
function concede(){emit('command',{kind:'concede',side:0,revision:props.view.revision})}
</script>
<template>
 <main class="battle-screen" @pointermove="move" @pointerup="up" @pointercancel="cancel">
  <div class="combat-shell" :aria-busy="busy">
   <header class="combat-toolbar">
    <button class="combat-icon" aria-label="Покинуть бой" @click="emit('leave')">‹</button>
    <div><h1>Кузня разлома</h1><p>{{hint}}</p></div>
    <button class="combat-icon" aria-label="Журнал боя" @click="historyOpen=true">☰</button>
   </header>
   <div class="fighter-hud foe-hud">
    <div class="fighter-info"><strong>{{enemyName}}</strong><span>Рука {{enemy.handCount}} · Колода {{enemy.deckCount}}</span></div>
    <button class="hero-portrait" :class="{targetable:targetable({kind:'hero',side:1})}" data-hero="1" aria-label="Герой противника" @click="chooseTarget({kind:'hero',side:1})">
     <img :src="art(enemyArt)" alt="" draggable="false"><b class="hero-health">{{Math.max(0,enemy.health)}}</b><b v-if="enemy.armor" class="hero-armor">{{enemy.armor}}</b>
     <span v-if="mark(1)" :key="mark(1)?.id" class="event-float" :class="mark(1)?.kind">{{mark(1)?.label}}</span>
    </button>
    <div class="mana-hud"><span>Мана</span><b>{{enemy.mana}}/{{enemy.maxMana}}</b></div>
   </div>
   <div class="combat-board" data-field :style="{backgroundImage:'url('+forge+')'}">
    <template v-for="side in ([1,0] as const)" :key="side">
     <div v-for="(row,r) in ROWS" :key="side+':'+r" class="board-row" :class="side===1?'foe-row':'own-row'">
      <button v-for="slot in row" :key="slot" class="board-slot" :class="{occupied:!!view.fighters[side].board[slot],ready:side===0&&ready(slot),placeable:side===0&&placeable(slot),targetable:targetable(unitTarget(side,slot)),chosen:side===0&&(attacker?.slot===slot||placement===slot)}" :data-slot="side+':'+slot" :aria-label="(side===0?'Ваш':'Вражеский')+' слот '+(slot+1)+(view.fighters[side].board[slot]?' · '+catalog[view.fighters[side].board[slot]!.cardId]?.name:'')" @pointerdown="side===0&&down($event,'unit',slot)" @click="clickSlot(side,slot)">
       <UnitToken v-if="view.fighters[side].board[slot]" :key="view.fighters[side].board[slot]!.uid" :unit="view.fighters[side].board[slot]!" :card="catalog[view.fighters[side].board[slot]!.cardId]!" :url="art(catalog[view.fighters[side].board[slot]!.cardId]!.artId)"/>
       <span v-else class="empty-slot"></span>
       <span v-if="mark(side,slot)" :key="mark(side,slot)?.id" class="event-float" :class="mark(side,slot)?.kind">{{mark(side,slot)?.label}}</span>
      </button>
     </div>
     <div v-if="side===1" class="board-divider" aria-hidden="true"><i></i><span>◇</span><i></i></div>
    </template>
   </div>
   <div class="fighter-hud player-hud">
    <div class="fighter-info"><strong>{{playerName}}</strong><div class="player-mana"><b>{{player.mana}}/{{player.maxMana}}</b> <span>маны · колода {{player.deckCount}}</span></div></div>
    <button class="hero-portrait" :class="{targetable:targetable({kind:'hero',side:0})}" data-hero="0" aria-label="Ваш герой" @click="chooseTarget({kind:'hero',side:0})">
     <img :src="art(playerArt)" alt="" draggable="false"><b class="hero-health">{{Math.max(0,player.health)}}</b><b v-if="player.armor" class="hero-armor">{{player.armor}}</b>
     <span v-if="mark(0)" :key="mark(0)?.id" class="event-float" :class="mark(0)?.kind">{{mark(0)?.label}}</span>
    </button>
    <button class="end-turn" :disabled="!active" @click="end">{{active?'Конец хода':'Ожидание'}}</button>
   </div>
   <div class="card-detail" aria-live="polite">
    <template v-if="card"><div><strong>{{card.name}}</strong><span>{{card.text}}</span></div><button v-if="cast" class="cast-button" @click="send(cast)">Разыграть</button><button class="dismiss-button" aria-label="Отменить выбор" @click="clear">×</button></template>
    <div v-else><strong>{{active?'Ваш ход':'Ход противника'}} · {{Math.ceil(view.turn/2)}}</strong><span>Перетащи карту на поле или нажми на неё.</span></div>
   </div>
   <div class="combat-hand" aria-label="Ваша рука">
    <button v-for="h in view.hand" :key="h.uid" class="hand-card" :class="{selected:h.uid===handUid,unaffordable:!hasAction(h.uid)}" :aria-label="catalog[h.cardId]?.name" @pointerdown="down($event,'card',h.uid)" @click="clickHand(h.uid)">
     <CardFace :card="catalog[h.cardId]!" :url="art(catalog[h.cardId]!.artId)"/>
    </button>
   </div>
  </div>
  <div v-if="drag?.moved&&drag.kind==='card'&&card" class="drag-ghost" :style="{left:drag.x+'px',top:drag.y+'px'}"><CardFace :card="card" :url="art(card.artId)"/></div>
  <div v-if="historyOpen" class="combat-overlay" @click.self="historyOpen=false"><section role="dialog" aria-modal="true" class="combat-dialog"><button class="dialog-close" aria-label="Закрыть журнал" @click="historyOpen=false">×</button><h2>Журнал боя</h2><ol><li v-for="(line,i) in history.slice().reverse()" :key="i">{{line}}</li></ol><button class="dialog-secondary" @click="historyOpen=false">Вернуться в бой</button><button class="dialog-secondary" :disabled="busy" @click="historyOpen=false;concede()">Сдаться</button></section></div>
  <div v-if="view.winner!==null" class="combat-overlay"><section class="combat-dialog result" role="dialog" aria-modal="true"><div class="result-medal">◇</div><h2>{{winnerText}}</h2><p>{{Math.ceil(view.turn/2)}} раундов</p><button class="end-turn" @click="emit('restart')">Сыграть снова</button><button class="dialog-secondary" @click="emit('leave')">Выбор колоды</button><a class="dialog-secondary" href="#/">Главное меню</a></section></div>
 </main>
</template>
