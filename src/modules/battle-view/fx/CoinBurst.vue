<script setup lang="ts">
import { computed } from 'vue'
import { coin } from '../../../shared/contracts/coin.ts'
import type { BattleView } from '../../../shared/contracts/battle.ts'
const props=defineProps<{view:BattleView;url?:string;reduced:boolean}>()
const cast=computed(()=>props.view.events.find(e=>e.kind==='play'&&e.cardId===coin.id))
</script>
<template>
 <img v-if="url" hidden data-coin-face :src="url" alt="">
 <strong v-if="cast && reduced" :key="view.revision" aria-hidden="true" :class="{enemy:cast.side===1}">+1 мана</strong>
</template>
<style scoped>
strong{position:absolute;pointer-events:none;z-index:18;left:50%;top:56%;transform:translateX(-50%);font:bold 5cqw Georgia;color:#c7fffd;background:#08161ce6;border:1px solid #6bdde3;border-radius:25px;padding:3px 12px;animation:hide-coin 850ms step-end forwards}
.enemy{top:25%}
@keyframes hide-coin{to{visibility:hidden}}
</style>
