<script setup lang="ts">
import {computed,ref} from 'vue'
import UnitToken from '../../../src/modules/battle-view/UnitToken.vue'
import type {UnitView} from '../../../src/shared/contracts/battle'
import type {UnitCard} from '../../../src/shared/contracts/cards'
import portrait from '../../../src/modules/cards/art/vb2-075.webp'
import guard from '../../../src/modules/cards/art/vb2-069.webp'
import other from '../../../src/modules/cards/art/vb2-071.webp'
import forge from '../../../src/modules/battle-view/art/forge.webp'
const card:UnitCard={id:'preview',faction:'neutral',kind:'unit',rarity:'common',name:'Дуэлянт рубежа',artId:'preview',cost:3,attack:2,health:3,abilities:[],keywords:['flurry'],text:'Шквал.'}
const normal:UnitCard={...card,id:'normal',name:'Обычный отряд',keywords:[]}
const base:UnitView={uid:1,cardId:card.id,attack:2,health:3,maxHealth:3,armor:0,canAttack:true,heroRestricted:false,frozenUntil:0,ward:false,marked:false,flurry:true,attacksUsed:0}
const spent=ref(0),ward=ref(false),freeze=ref(false),mark=ref(false),reduced=ref(false),enabled=ref(true),guardOn=ref(false)
const unit=computed<UnitView>(()=>({...base,flurry:enabled.value?true:undefined,canAttack:spent.value<(enabled.value?2:1),attacksUsed:spent.value,ward:ward.value,frozenUntil:freeze.value?2:0,marked:mark.value}))
const remaining=computed(()=>freeze.value?0:Math.max(0,(enabled.value?2:1)-spent.value))
const selectedCard=computed<UnitCard>(()=>({...card,keywords:[...(enabled.value?['flurry' as const]:[]),...(guardOn.value?['taunt' as const]:[])]}))
function hit(){if(remaining.value>0)spent.value++}
const examples=[0,1,2].map((n,i)=>({...base,uid:i+2,attacksUsed:n,canAttack:n<2}))
</script>
<template>
 <main :class="{'reduced-fx':reduced}">
  <header><h1>Шквал</h1><p>Визуальный полигон · VoidBreakers III</p></header>
  <section class="arena" :style="{backgroundImage:'url('+forge+')'}">
   <div class="row" aria-label="Сравнение состояний">
    <div v-for="(example,i) in examples" :key="example.uid" class="sample">
     <div class="slot" :class="{ready:i<2}"><UnitToken :card="card" :unit="example" :active="true" :url="portrait" frost-variant="frost"/></div>
     <small>{{i===0?'2 атаки':i===1?'1 атака':'0 атак'}}</small>
    </div>
    <div class="sample"><div class="slot"><UnitToken :card="normal" :unit="{...base,flurry:undefined,uid:9}" :active="true" :url="other"/></div><small>Без эффекта</small></div>
   </div>
   <div class="rule"></div>
   <div class="row interactive">
    <div class="sample"><div class="slot"><UnitToken :card="normal" :unit="{...base,flurry:undefined,uid:10,ward:true}" :active="true" :url="guard"/></div></div>
    <div class="sample"><div class="slot target" :class="{ready:remaining>0}"><UnitToken :card="selectedCard" :unit="unit" :active="true" :url="portrait" frost-variant="frost" fx-variant="hunt"/></div></div>
    <div class="sample"><div class="slot"><UnitToken :card="normal" :unit="{...base,flurry:undefined,uid:11,marked:true}" :active="true" :url="other" fx-variant="hunt"/></div></div>
    <div class="sample"><div class="slot vacant"></div></div>
   </div>
   <div class="status" aria-live="polite">Осталось атак: <b>{{remaining}}</b></div>
  </section>
  <div class="actions">
   <button class="attack" :disabled="remaining===0" @click="hit">Атаковать</button><button @click="spent=0">Новый ход</button>
  </div>
  <section class="settings">
   <label><input v-model="enabled" type="checkbox" @change="spent=0">Шквал</label>
   <label><input v-model="ward" type="checkbox">Щит</label>
   <label><input v-model="freeze" type="checkbox">Заморозка</label>
   <label><input v-model="mark" type="checkbox">Метка</label>
   <label><input v-model="guardOn" type="checkbox">Провокация</label>
   <label><input v-model="reduced" type="checkbox">Меньше движения</label>
  </section>
  <p class="note">Нажимай «Атаковать»: две струи → одна → спокойный след. Это демонстрация только визуала, без симуляции боя.</p>
 </main>
</template>
<style>
:root{color-scheme:dark;font:15px system-ui;color:#f4e5cc;background:#111218}*{box-sizing:border-box}body{min-height:100dvh}main{container-type:inline-size;width:min(100%,430px);margin:auto;padding:18px 10px 24px}header{margin:0 5px 18px}h1{font:500 35px Georgia,serif;margin:0 0 4px;color:#fff2d6}header p{margin:0;color:#b6a491;font-size:13px}
.arena{background-position:center;background-size:cover;border:1px solid #9c7b47;border-radius:12px;box-shadow:0 12px 32px #0009;padding:17px 6px 10px;overflow:hidden}.row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1.6cqw;align-items:start}.sample{display:grid;justify-items:center;min-width:0;gap:12px}.slot{display:grid;grid-template-rows:minmax(0,1fr);place-items:center;width:min(100%,72px);height:min(19cqw,72px);min-height:45px;padding:2px}.slot .unit-portrait{min-height:0;min-width:0}.slot.ready .unit-portrait{box-shadow:0 0 0 2px #a4d6969c,0 0 10px #8ad78b61}.sample small{color:#f4ddc1;text-align:center;font-size:11px;line-height:1.05;text-shadow:0 1px 3px #000}.rule{height:1px;background:#f4c58460;margin:16px 4px}.interactive{align-items:center}.vacant{border-radius:15%;border:1px solid #9e846455;background:#1210177a;width:84%;height:min(16cqw,63px)}.status{text-align:center;margin-top:16px;font-size:14px;color:#eedcb9;text-shadow:0 1px 3px #000}.status b{font-size:19px;color:#bde7e8}
.actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:17px 0}.actions button{font:bold 15px system-ui;min-height:46px;border-radius:10px;border:1px solid #a88a58;color:#f6e6c9;background:#25272c;cursor:pointer}.actions .attack{background:linear-gradient(#e8c98c,#a57538);color:#23180d}.actions button:disabled{opacity:.45;cursor:default}
.settings{display:grid;grid-template-columns:1fr 1fr;gap:5px 10px}.settings label{min-height:44px;display:flex;align-items:center;gap:8px;padding:3px 5px;font-size:13px}.settings input{width:20px;height:20px;flex:none;accent-color:#dab374}.note{font-size:12px;line-height:1.45;color:#b9ac98;margin:10px 5px 0}
@media(min-width:650px){main{padding-top:30px}}
</style>
