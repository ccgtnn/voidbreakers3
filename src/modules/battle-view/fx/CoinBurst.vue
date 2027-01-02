<script setup lang="ts">
import { computed } from 'vue'
import { coin } from '../../../shared/contracts/coin.ts'
import type { BattleView } from '../../../shared/contracts/battle.ts'
const props=defineProps<{view:BattleView;url?:string;reduced:boolean}>()
const cast=computed(()=>props.view.events.find(e=>e.kind==='play'&&e.cardId===coin.id))
</script>
<template>
 <div v-if="cast" :key="view.revision" aria-hidden="true" class="coin-burst" :class="{enemy:cast.side===1,quiet:reduced}">
  <template v-if="!reduced">
   <img :src="url" alt="">
   <i v-for="n in 18" :key="n" :style="{'--angle':n*137.5+'deg','--distance':(14+n%5*2)+'cqw'}"/>
  </template>
  <strong>+1 мана</strong>
 </div>
</template>
<style scoped>
.coin-burst{position:absolute;z-index:18;left:50%;top:53%;width:21cqw;aspect-ratio:1;pointer-events:none;transform:translate(-50%,-50%);perspective:340px;animation:fade-coin 940ms both}
.enemy{top:32%}
img{width:100%;border-radius:50%;box-shadow:0 0 8px #ffdf89,0 0 29px #29fff6;animation:mint 780ms ease-out both}
strong{position:absolute;left:50%;top:108%;transform:translateX(-50%);white-space:nowrap;font:bold 5cqw Georgia;color:#c7fffd;text-shadow:0 2px 3px black,0 0 7px #04c4f8;background:#08161ce6;border:1px solid #6bdde3;border-radius:25px;padding:3px 12px}
.quiet{animation:none;height:0;top:56%}
.quiet.enemy{top:25%}
.quiet strong{animation:hide-coin 850ms step-end forwards}
i{position:absolute;left:49%;top:49%;width:3px;height:10px;background:#ffedac;border-radius:80%;box-shadow:0 0 6px #fa8e25;animation:spray 520ms 290ms ease-out both}
i:nth-child(odd){background:#bfffff;box-shadow:0 0 6px #02f7ed}
@keyframes mint{0%{transform:translateY(50%) scale(.2) rotateY(-480deg)}50%{transform:scale(1.15) rotateY(0);filter:brightness(1.5)}100%{transform:scale(.9)}}
@keyframes spray{from{transform:rotate(var(--angle)) translateY(6cqw) scale(0)}35%{opacity:1}to{transform:rotate(var(--angle)) translateY(var(--distance));opacity:0}}
@keyframes fade-coin{0%,100%{opacity:0}16%,75%{opacity:1}}
@keyframes hide-coin{to{visibility:hidden}}
</style>
