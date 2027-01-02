<script setup lang="ts">
import type { CardDefinition } from '../../shared/contracts/cards.ts'
defineProps<{card:CardDefinition;url?:string}>()
</script>
<template>
 <div class="card-face" :class="[card.rarity,card.kind]">
  <img v-if="url" :src="url" alt="" draggable="false">
  <b class="card-cost">{{card.cost}}</b><span class="card-name" :class="{'long-word':card.name.split(/\s+/).some(word=>word.length>=10)}" lang="ru">{{card.name}}</span>
  <template v-if="card.kind==='unit'"><b class="card-atk">{{card.attack}}</b><b class="card-hp">{{card.health}}</b></template>
  <small v-else class="spell-mark">Заклинание</small>
 </div>
</template>
<style scoped>
.card-face{position:relative;aspect-ratio: .73;background:#161a20;border:2px solid #8c7a5e;border-radius:8px;overflow:hidden;box-shadow:inset 0 0 0 1px #1b1816,0 2px 6px #0008;color:#fef2d9;user-select:none}.card-face.rare{border-color:#78b3d3}.card-face.epic{border-color:#be8ed8}.card-face.legendary{border-color:#f3be67}.card-face img{width:100%;height:74%;object-fit:cover;object-position:center;pointer-events:none;display:block}.card-face:after{content:'';position:absolute;inset:50% 0 0;background:linear-gradient(transparent,#201c1ae0 35%,#131417 70%);pointer-events:none}.card-cost,.card-atk,.card-hp{position:absolute;display:grid;place-items:center;border:1px solid #d9bd82;border-radius:50%;z-index:1;width:22px;height:22px;color:white;text-shadow:0 1px 3px black;box-shadow:0 2px 5px #0009;font:bold 14px Georgia,serif}.card-cost{top:1px;left:1px;background:linear-gradient(145deg,#7195c6,#1e3e65 70%)}.card-atk{bottom:1px;left:2px;background:linear-gradient(145deg,#e4b96c,#8f5124)}.card-hp{bottom:1px;right:2px;background:linear-gradient(145deg,#d57468,#802b31)}.card-name{position:absolute;z-index:1;left:2px;right:2px;top:39%;bottom:24px;padding-inline:1px;display:grid;place-items:center;color:#fff2da;font-weight:750;font-size:clamp(10px,2.8cqw,12px);line-height:1.05;text-align:center;overflow-wrap:anywhere;hyphens:auto;overflow:hidden;text-shadow:0 1px 2px #000}.spell-mark{position:absolute;z-index:1;bottom:4px;left:0;right:0;font-size:9px;color:#e7bf84;text-align:center}

.card-face{background:#171a20;box-shadow:inset 0 0 0 1px #1b1816,0 3px 7px #0009}
.card-face::before{content:'';position:absolute;inset:0;z-index:2;border:1px solid #eed8a54d;border-radius:6px;pointer-events:none}
.card-face.rare::before{border-color:#bfeaff85}.card-face.epic::before{border-color:#e7b7ff85}.card-face.legendary::before{border-color:#ffe6a785}
.card-face:after{inset:44% 0 0;background:linear-gradient(transparent,#1d1919e8 40%,#121419 76%)}
.card-name.long-word{font-size:clamp(9px,2.4cqw,11px);letter-spacing:-.18px}
.card-name{text-shadow:0 1px 2px #000,0 0 5px #000}
.card-cost,.card-atk,.card-hp{border:2px double #ecd49a}
</style>
