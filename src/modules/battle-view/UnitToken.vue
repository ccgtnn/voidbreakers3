<script setup lang="ts">
import {statTone} from './statTone'
import type { UnitView } from '../../shared/contracts/battle.ts'
import type { CardDefinition } from '../../shared/contracts/cards.ts'
import {computed,ref,watch} from 'vue'
import FlurryVortex from './FlurryVortex.vue'
import type {Cue} from './fx/plan'
const portrait=ref<HTMLElement>()
const props=defineProps<{gain?:Cue;covered?:boolean;active?:boolean;unit:UnitView;card:CardDefinition;url?:string;fxVariant?:'classic'|'hunt';frostVariant?:'classic'|'frost'}>()
const remaining=computed(()=>props.active&&props.unit.canAttack&&!props.unit.frozenUntil&&props.unit.attack>0
 ?2-(props.unit.attacksUsed??0):0)
watch(()=>props.gain,(cue,_,cleanup)=>{
 const node=portrait.value
 if(!cue||!node?.animate)return
 const animations=[node.animate([
  {translate:'0 0',scale:'1'},{translate:'0 2px',scale:'.95',offset:.1},
  {translate:'0 -7px',scale:'1.12',offset:.36},{translate:'0 1px',scale:'.99',offset:.78},
  {translate:'0 0',scale:'1'}
 ],{duration:540,easing:'ease-out'})]
 for(const [selector,value,color] of [['.unit-atk',cue.gainAttack,'#ffbd2a'],['.unit-hp',cue.gainHealth,'#ff587a']] as const){
  const stat=node.querySelector(selector)
  if(value&&stat)animations.push(stat.animate([
   {scale:'1'},{scale:'1.36',background:'#6e3218',boxShadow:'0 0 4px white,0 0 12px '+color,offset:.27},
   {scale:'1.1',boxShadow:'0 0 7px '+color,offset:.62},{scale:'1'}
  ],{duration:590,easing:'ease-out'}))
 }
 cleanup(()=>animations.forEach(a=>a.cancel()))
},{flush:'post'})
</script>
<template>
 <div ref="portrait" class="unit-portrait" :class="{guard:card.kind==='unit'&&card.keywords?.includes('taunt'),shield:unit.ward,frost:unit.frozenUntil!==0&&frostVariant==='classic','frost-bound':unit.frozenUntil!==0&&frostVariant!=='classic'}" :title="card.name+(unit.frozenUntil?' · Заморожен':'')+(unit.flurry?' · Шквал'+(active?' · осталось атак: '+remaining:''):'')" :data-cost="card.cost">
  <img v-if="url" :src="url" alt="" draggable="false">
  <span v-if="unit.frozenUntil&&frostVariant!=='classic'" class="frost-rim" :style="{scale:unit.uid%2?'1 1':'-1 1'}" aria-hidden="true"></span>
  <i v-if="unit.ward" class="aegis" aria-hidden="true">
   <i v-if="url" class="refraction" :style="{backgroundImage:'url('+url+')'}"/>
  </i>
  <span v-if="card.kind==='unit'&&card.keywords?.includes('taunt')" class="unit-guard" title="Провокация">Провок.</span>
  <span v-if="unit.marked" class="unit-mark" :class="{'hunt-mark':fxVariant!=='classic'}" aria-label="Метка" title="Метка. Каждое попадание наносит существу на 1 урон больше. Метки не складываются">{{fxVariant==='classic'?'Метка':''}}</span>
  <span v-if="card.kind==='unit'&&card.legend==='heart'" class="spore-meter" :title="'Заряды Грибницы: '+(unit.charges??0)">{{unit.charges??0}}/6</span>
  <FlurryVortex v-if="unit.flurry" :remaining="remaining"/>
  <span v-if="covered" class="cover-tag" title="Прикрыт передним отрядом от обычных атак">Прикрыт</span>
  <b class="unit-atk" :class="statTone(unit.attack,card.kind==='unit'?card.attack:unit.attack)">{{unit.attack}}</b><b class="unit-hp" :class="statTone(unit.health,card.kind==='unit'?card.health:unit.maxHealth)">{{Math.max(0,unit.health)}}</b>
  <small v-if="unit.armor" class="unit-armor">{{unit.armor}}</small>
 </div>
</template>
<style scoped>
.spore-meter{position:absolute;top:40%;left:50%;transform:translateX(-50%);z-index:3;border:1px solid #9bc378;background:#172918ef;color:#ddffb9;border-radius:8px;padding:1px 4px;font:bold 11px/1.1 system-ui;pointer-events:none}
.unit-portrait{position:relative;width:100%;height:100%;max-width:72px;max-height:72px;margin:auto;border:2px solid #b4a084;border-radius:44% 44% 28% 28%;background:#1c1c20;box-shadow:0 3px 5px #000b,inset 0 0 0 2px #1f2027;isolation:isolate}.unit-portrait img{width:100%;height:100%;object-fit:cover;object-position:center 40%;border-radius:inherit;pointer-events:none}.unit-portrait.guard{border:3px double #e2c38e;border-radius:30% 30% 36% 36%;box-shadow:0 0 7px #b9975877,0 3px 5px #000c}.unit-portrait.shield{box-shadow:0 2px 9px #000b,0 0 12px #f8ae505e}
.aegis{position:absolute;inset:-19%;pointer-events:none;animation:condense .46s cubic-bezier(.2,.72,.26,1) both}

.aegis::before,.aegis::after,.refraction{content:"";position:absolute;inset:0;border-radius:50%}
.aegis::before{inset:4%;background:radial-gradient(ellipse at 38% 30%,#fff2be26,transparent 45%,#ffae2414 67%,#ffb34a66 78%,transparent 86%);box-shadow:inset 0 -4px 8px #fba22166,inset 2px 3px 6px #fff3b378}
.refraction{inset:7%;background-size:cover;background-position:center 40%;mask-image:radial-gradient(ellipse,transparent 49%,#0009 65%,transparent 71%)}
.aegis::after{background:url('./fx/aegis.webp') center/100% 100% no-repeat;animation:glint 6s ease-in-out infinite alternate}
@keyframes condense{0%{transform:scale(.58);opacity:0;clip-path:inset(100% 0 0)}55%{transform:scale(1.09);opacity:1;clip-path:inset(0)}80%{transform:scale(.965)}100%{transform:scale(1)}}
@keyframes glint{from{transform:rotate(-9deg)}to{transform:rotate(24deg)}}
:global(.reduced-fx .aegis),:global(.reduced-fx .aegis::after){animation:none!important}
@media(prefers-reduced-motion:reduce){.aegis,.aegis::after{animation:none!important}}
.unit-portrait.frost{filter:contrast(.85) saturate(.5);outline:2px solid #9dd6ef}.unit-atk,.unit-hp,.unit-armor{position:absolute;bottom:-3px;display:grid;place-items:center;width:23px;height:23px;border:1px solid #ead7b4;border-radius:50%;box-shadow:0 2px 4px #000b;text-shadow:0 1px 2px #000;font:bold 15px Georgia,serif;color:#fff}.unit-atk{left:-3px;background:linear-gradient(135deg,#e5b36b,#8c4a1d)}.unit-hp{right:-3px;background:linear-gradient(135deg,#e37e71,#802c35)}.unit-armor{bottom:22px;right:-3px;background:#435b75;width:19px;height:19px;font-size:11px}.unit-guard{position:absolute;top:-4px;left:50%;transform:translateX(-50%);background:#232321;color:#f4d798;border:1px solid #bba16d;border-radius:8px;padding:1px 4px;font-size:8px;line-height:1.2;white-space:nowrap}

.frost-rim{position:absolute;inset:-17% -8% -6%;pointer-events:none;background:url('./fx/frost-rim.webp') center/100% 100% no-repeat;animation:crystallize .34s ease-out both}
.shield .frost-rim{inset:-20% -1% 0;filter:saturate(1.38) brightness(1.18)}
.shield .frost-rim::after{content:"";position:absolute;inset:0;background:inherit;opacity:.68}
@keyframes crystallize{from{clip-path:inset(100% 0 0)}to{clip-path:inset(0)}}
:global(.reduced-fx .frost-rim){animation:none}
@media(prefers-reduced-motion:reduce){.frost-rim{animation:none}}
.unit-portrait b,.unit-portrait small,.unit-guard{z-index:2}
.unit-mark{position:absolute;top:11px;left:50%;transform:translateX(-50%);z-index:1;background:#3d2025f5;color:#ffe1af;border:1px solid #f6ae71;border-radius:6px;padding:1px 4px;font:700 9px/1.1 system-ui;white-space:nowrap;pointer-events:none;box-shadow:0 1px 3px #000b}
.unit-mark.hunt-mark{top:12px;left:-4px;transform:none;width:18px;height:18px;padding:0;border-radius:50%;border:1px solid #e6bd7d;background:#34251c;box-shadow:0 0 3px #efba72,0 2px 4px #000c}.hunt-mark::before{content:"";position:absolute;inset:3px;border:1px solid #ffdf99;border-radius:50%}.hunt-mark::after{content:"";position:absolute;inset:0;background:linear-gradient(#e7b976,#e7b976) center/1px 100% no-repeat,linear-gradient(90deg,#e7b976,#e7b976) center/100% 1px no-repeat;clip-path:polygon(0 38%,38% 38%,38% 0,62% 0,62% 38%,100% 38%,100% 62%,62% 62%,62% 100%,38% 100%,38% 62%,0 62%)}
.unit-portrait[data-flying-from]{pointer-events:none;z-index:9;transform-origin:center;box-shadow:0 4px 10px #000a,0 0 7px #ffce7780;border-color:#ecc37e}
[data-flying-from]::before,[data-flying-from]::after{position:absolute;transform:scaleY(var(--text-scale));opacity:var(--card-fade);color:#fff4df;text-shadow:0 1px 2px #000}
[data-flying-from]::before{content:attr(data-cost);transform-origin:top left;left:0;top:0;background:#375784;border:1px solid #e2c58d;border-radius:50%;font:bold 11px/16px Georgia;width:16px}
[data-flying-from]::after{content:attr(title);inset:27% 0 15%;display:grid;place-content:center;background:linear-gradient(transparent,#10121be0 42%,#10121b);font:700 8px/1.08 system-ui;overflow-wrap:anywhere}
[data-flying-from] span,[data-flying-from] b,[data-flying-from] small{opacity:calc(1 - var(--card-fade))}
.cover-tag{position:absolute;bottom:20px;left:50%;transform:translateX(-50%);font:700 8px/1.3 system-ui;color:#d6effc;background:#193745ec;border:1px solid #75a8bf;border-radius:4px;padding:1px 3px;z-index:2;white-space:nowrap;pointer-events:none}
</style>
