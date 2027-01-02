<script setup lang="ts">
import wind from './fx/flurry-wind.webp'
defineProps<{remaining:number}>()
</script>
<template>
 <span class="flurry-vortex" :class="{'flurry-rest':remaining===0,'flurry-double':remaining===2}"
  :data-attacks-left="remaining" :style="{'--wind-texture':'url('+wind+')'}"
  :title="'Шквал · осталось атак: '+remaining" aria-hidden="true">
  <i v-for="depth in ['back','front']" :key="depth" class="wind-depth" :class="'wind-'+depth">
   <i class="wind-orbit"><i class="wind-stream wind-first"/><i class="wind-stream wind-second"/></i>
  </i>
 </span>
</template>
<style scoped>
/* One textured crescent, two opposing streams. Separate dim rear and bright
   front halves preserve depth without covering stats or adding a canvas clock. */
.flurry-vortex{position:absolute;z-index:1;left:-25%;right:-25%;top:-23%;bottom:-18%;pointer-events:none;transform:rotate(-12deg);isolation:isolate}
.wind-depth{position:absolute;inset:0;display:block;pointer-events:none}
.wind-back{clip-path:inset(0 0 50% 0);opacity:.73}
.wind-front{clip-path:inset(50% 0 0 0);opacity:.98}
.wind-orbit{position:absolute;inset:0;display:block;transform:scaleY(.87)}
.wind-stream{position:absolute;inset:0;display:block;background:var(--wind-texture) center/100% 100% no-repeat;animation:flurry-orbit 2.15s linear infinite;transition:opacity .23s ease-out;--phase:0deg;opacity:1}
.wind-second{--phase:180deg;opacity:0}
.flurry-double .wind-second{opacity:.88}
.flurry-rest .wind-first{opacity:.4;animation:none;transform:rotate(33deg)}
.flurry-rest .wind-second{animation:none;transform:rotate(213deg)}
@keyframes flurry-orbit{from{transform:rotate(var(--phase))}to{transform:rotate(calc(var(--phase) + 360deg))}}
:global(.reduced-fx .flurry-vortex .wind-stream),:global(.reduce-motion .flurry-vortex .wind-stream){animation:none;transform:rotate(var(--phase));transition:none}
@media(prefers-reduced-motion:reduce){.wind-stream{animation:none;transform:rotate(var(--phase));transition:none}}
</style>
