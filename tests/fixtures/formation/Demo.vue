<script setup lang="ts">
import {computed,ref,shallowRef,onBeforeUnmount} from 'vue'
import {catalog,setup,legal,run,end,opponent,prism,helios} from './scene'
import type {Mode} from './scene'
import {project} from '../../../src/modules/battle/index'
import type {Command,Side,Slot,Row} from '../../../src/shared/contracts/battle'
import UnitToken from '../../../src/modules/battle-view/UnitToken.vue'
import {eventFeedback} from '../../../src/modules/battle-view/eventFeedback'
import prismArt from '../../../src/modules/cards/pve-art/tempest-courier.webp'
import heliosArt from '../../../src/modules/cards/pve-art/sun-ordeal.webp'
import praetorArt from '../../../src/modules/cards/pve-art/sun-praetor.webp'
import vanguardArt from '../../../src/modules/cards/pve-art/sun-vanguard.webp'
import crabArt from '../../../src/modules/cards/art/vb2-076.webp'
import lizardArt from '../../../src/modules/cards/art/vb2-085.webp'
import titanArt from '../../../src/modules/cards/art/vb2-087.webp'

const art:Record<string,string>={[prism.id]:prismArt,[helios.id]:heliosArt,'VB3-SUN-01':vanguardArt,'VB3-SUN-02':praetorArt,'VB2-076':crabArt,'VB2-085':lizardArt,'VB2-087':titanArt}
const modes:Record<Mode,string>={'prism-front':'Призма · передний ряд','prism-back':'Призма · задний ряд','helios-intact':'Гелиос · целый строй','helios-broken':'Гелиос · сломан Щит'}
const mode=ref<Mode>('prism-front'),state=shallowRef(setup(mode.value)),row=ref<Row>(1),log=ref<string[]>([]),busy=ref(false)
const view=computed(()=>project(state.value,0))
const actions=computed(()=>!busy.value&&state.value.active===0?legal(state.value):[])
const isPrism=computed(()=>mode.value.startsWith('prism'))
const chosen=computed(()=>isPrism.value?prism:helios)
const boards=[{side:1,row:0,label:'Тыл врага'},{side:1,row:1,label:'Передний ряд врага'},{side:0,row:0,label:'Ваш передний ряд'},{side:0,row:1,label:'Ваш тыл'}] as const
const slots=(r:Row)=>[0,1,2,3].map(i=>(r*4+i) as Slot)
const spellIds=['VB2-034','VB2-024','VB3-AIR-03','VB3-AIR-04']
const spells=computed(()=>spellIds.map(id=>({id,card:catalog[id]!,held:view.value.hand.some(h=>h.cardId===id),
 action:actions.value.find(a=>a.kind==='play'&&a.target?.kind==='row'&&a.target.row===row.value&&view.value.hand.find(h=>h.uid===a.handUid)?.cardId===id)})))
const shielded=computed(()=>view.value.fighters[0].board.filter(u=>u?.ward).length)
const rewarded=computed(()=>view.value.fighters[0].board.filter(u=>u?.flurry).length)
const attack=(slot:Slot)=>actions.value.find(a=>a.kind==='attack'&&a.source.slot===slot&&a.target.kind==='hero')
const unit=(side:Side,slot:Slot)=>view.value.fighters[side].board[slot]
let timer:ReturnType<typeof setTimeout>|undefined
function record(){const messages=eventFeedback(view.value.events,catalog).log;log.value=[...messages.reverse(),...log.value].slice(0,8)}
function reset(){clearTimeout(timer);busy.value=false;state.value=setup(mode.value);row.value=1;log.value=[]}
function choose(m:Mode){mode.value=m;reset()}
function execute(action?:Command){if(!action||busy.value)return;state.value=run(state.value,action);record()}
function finish(){
 if(busy.value||state.value.winner!==null)return
 execute(actions.value.find(a=>a.kind==='end'));if(state.value.winner!==null)return
 busy.value=true
 timer=setTimeout(()=>{
  const before=state.value
  state.value=opponent(before,mode.value)
  if(state.value!==before){record();timer=setTimeout(enemyEnd,650)}else enemyEnd()
 },450)
}
function enemyEnd(){if(state.value.winner===null){state.value=end(state.value);record()}busy.value=false}
onBeforeUnmount(()=>clearTimeout(timer))
</script>
<template>
 <main>
  <header><h1>База 03 · Полигон</h1><button class="reset" @click="reset">Заново</button></header>
  <div class="modes"><button v-for="(name,key) in modes" :key="key" :aria-pressed="mode===key" @click="choose(key)">{{name}}</button></div>
  <section class="rule"><b>{{chosen.name}} · {{chosen.cost}} маны · {{chosen.attack}}/{{chosen.health}}</b><p>{{chosen.text}}</p></section>
  <section class="board">
   <div class="hero">Противник <b>♥ {{view.fighters[1].health}}</b></div>
   <div v-for="r in boards" :key="r.side+':'+r.row" class="rank" :class="{seam:r.side===0&&r.row===0,selected:isPrism&&r.side===1&&r.row===row}">
    <button v-if="r.side===1&&isPrism" class="rank-label target" :aria-pressed="r.row===row" @click="row=r.row">{{r.label}}</button>
    <span v-else class="rank-label">{{r.label}}</span>
    <div class="slots">
     <button v-for="i in slots(r.row)" :key="i" class="cell" :class="{vacant:!unit(r.side,i),ready:r.side===0&&!isPrism&&!!attack(i)}" :disabled="r.side!==0||isPrism||!attack(i)" :aria-label="unit(r.side,i)?catalog[unit(r.side,i)!.cardId]?.name:'Пустая клетка'" @click="execute(attack(i))">
      <UnitToken v-if="unit(r.side,i)" :unit="unit(r.side,i)!" :card="catalog[unit(r.side,i)!.cardId]!" :url="art[unit(r.side,i)!.cardId]" :active="r.side===view.active" frost-variant="frost" fx-variant="hunt"/>
     </button>
    </div>
   </div>
   <div class="hero">Вы <b>♥ {{view.fighters[0].health}}</b><b>◆ {{view.fighters[0].mana}}/{{view.fighters[0].maxMana}}</b></div>
  </section>
  <div v-if="isPrism" class="spells">
   <button v-for="s in spells" :key="s.id" :disabled="!s.action" @click="execute(s.action)"><b>{{s.card.name}}</b><small>{{s.held?s.card.cost+' маны':'Разыграно'}}</small></button>
  </div>
  <p v-else class="notice" aria-live="polite">Щиты: <b>{{shielded}}</b> · Получили Шквал: <b>{{rewarded}}</b><br>{{rewarded?'Нажми на отряд, чтобы атаковать героя.':mode==='helios-broken'?'Враг собьёт один Щит перед вашим ходом.':'Враг пропустит ход. Проверь усиление.'}}</p>
  <button class="end" :disabled="busy||view.winner!==null" @click="finish">{{view.winner!==null?'Бой завершён':busy?'Ход противника…':'Конец хода'}}</button>
  <details :open="log.length>0"><summary>События движка</summary><div class="log" aria-live="polite"><div v-for="(message,i) in log" :key="i">{{message}}</div></div></details>
  <p class="note">Тестовые позиции с полной маной, временные арты. Противник действует по сценарию, не через ИИ. Карты не входят в коллекцию.</p>
 </main>
</template>
<style>
:root{font:14px system-ui;color:#f5e7d0;background:#14151b;color-scheme:dark}*{box-sizing:border-box}body{margin:0}main{width:min(100%,440px);margin:auto;padding:10px 10px 24px}header{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px}h1{font:500 clamp(19px,5vw,26px) Georgia;margin:0;color:#f5dcb7}button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;border:1px solid #746044;border-radius:7px;background:#24252b}button:disabled{cursor:default;opacity:.46}button[aria-pressed=true]{border-color:#edc788;background:#51412e;color:#ffedc9}.reset{padding:9px;min-height:38px}.modes,.spells{display:grid;grid-template-columns:1fr 1fr;gap:5px}.modes button{font-size:12px;min-height:42px;padding:5px}.rule{padding:9px 8px;margin:7px 0;background:#23242a;border-left:3px solid #bb9462;border-radius:5px;font-size:13px}.rule p{margin:4px 0 0;font-size:12px;line-height:1.3;color:#ccc3b5}.board{border:1px solid #75634f;border-radius:8px;background:linear-gradient(175deg,#302a29,#1b2226);padding:4px 7px}.hero{min-height:27px;display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#d9c0a0}.hero b{color:#f4d4a8}.rank{padding:3px 1px 6px;border:1px solid #6d5b4933;border-radius:6px}.rank.selected{border-color:#c0a37a;background:#ac885115}.rank.seam{margin-top:4px;border-top-color:#c0a37a}.rank-label{display:block;font-size:11px;color:#c6b59d;line-height:1.1;padding:2px 5px;margin:0 auto 3px}.rank-label.target{width:100%;min-height:24px}.slots{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;align-items:center;justify-items:center}.cell{width:min(100%,68px);aspect-ratio:1;padding:4px;border:1px solid transparent;background:none;display:grid;place-items:center;min-width:0}.cell:disabled{opacity:1}.cell.vacant{border-color:#9e846435;background:#0a0b0e45;border-radius:8px;transform:scale(.78)}.cell.ready{border-color:#97c289;background:#58725232}.cell .unit-portrait{min-width:0;min-height:0}.spells{margin:8px 0}.spells button{min-height:42px;padding:5px;display:grid;gap:2px;line-height:1.1}.spells b{font-size:12px}.spells small{font-size:10px;color:#c7b699}.notice{font-size:12px;color:#d6c6b1;line-height:1.4;margin:9px 1px}.end{width:100%;min-height:44px;background:linear-gradient(#e4c28a,#a67537);color:#21150b;font-weight:bold;margin:5px 0 8px}.note{font-size:11px;color:#b3a796;line-height:1.35;margin:8px 0}details{color:#c3b39e;font-size:12px}.log{font-size:11px;line-height:1.4;padding:6px;background:#0e1014;max-height:92px;overflow:auto}
@media(max-height:700px){.cell{width:min(100%,53px)}.board{padding:2px 6px}.rank{padding:1px 0 3px}.rank-label{margin-bottom:1px}.rank-label.target{min-height:22px}.hero{min-height:23px}}
</style>
