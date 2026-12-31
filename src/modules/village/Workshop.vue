<script setup lang="ts">
import { computed } from 'vue'
import { TICK_MS, startError, type StartError, type VillageState, type VillageAction } from './production.ts'
import type { Recipe } from './catalog.ts'

const props = defineProps<{ recipe: Recipe; state: VillageState; image?: string }>()
const emit = defineEmits<{ action: [action: VillageAction] }>()
const job = computed(() => props.state.jobs.find(j => j.recipe.site === props.recipe.site))
const blocked = computed(() => startError(props.state, props.recipe.site))
const reasons: Record<StartError, string> = {
  paused: 'Пауза', busy: 'Занято', shortage: 'Нет сырья', full: 'Нет места',
  'invalid-recipe': 'Нет рецепта', 'id-limit': 'Лимит операций',
}
const seconds = (n: number) => (n * TICK_MS / 1000).toLocaleString('ru-RU') + ' с'
const ingredients = computed(() => Object.entries(props.recipe.cost)
  .map(([key, n]) => props.state.materials[key]!.name + ' ×' + n).join(' + '))
</script>

<template>
  <article :class="{ active: job }">
    <img v-if="image" :src="image" alt="" loading="lazy" />
    <div class="order">
      <h3>{{ recipe.name }}</h3>
      <div class="formula">{{ ingredients }} <span>→</span> {{ state.materials[recipe.output]!.name }}</div>
      <div class="controls">
        <div v-if="job" class="time">
          {{ state.paused ? 'Пауза' : 'Осталось' }} {{ seconds(job.remaining) }}
          <progress :aria-label="recipe.name" :max="recipe.ticks" :value="recipe.ticks - job.remaining" />
        </div>
        <div v-else class="time">{{ seconds(recipe.ticks) }}</div>
        <button v-if="job" @click="emit('action', { type: 'cancel', id: job.id })">Отменить</button>
        <button v-else :disabled="!!blocked" @click="emit('action', { type: 'start', site: recipe.site })">
          {{ blocked ? reasons[blocked] : 'Запустить' }}
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
article {
  display: flex; isolation: isolate; overflow: hidden; position: relative; align-items: center;
  background: #1a2130; border: 1px solid #42495a; border-radius: 14px;
}
article.active { border-color: #71cbb6; }
img { position: absolute; inset: 0; width: 46%; height: 100%; object-fit: cover; z-index: -2; }
article::before {
  content: ''; position: absolute; inset: 0; z-index: -1;
  background: linear-gradient(90deg, transparent 12%, #161c29c9 29%, #161c29fa 43%, #20293a);
}
.order { width: 69%; margin-left: auto; padding: 14px 14px 12px 0; min-width: 0; }
h3 { margin: 0; font-size: 18px; line-height: 1.2; }
.formula { margin: 5px 0 11px; font-size: 13px; color: #e0e4ef; }
.formula span { color: #e8c284; }
.controls { display: flex; align-items: center; gap: 6px; justify-content: space-between; }
.time { min-width: 0; flex: 1; font-variant-numeric: tabular-nums; color: #c1cade; font-size: 13px; }
.active .time { color: #99edd6; }
progress { width: 100%; height: 7px; display: block; margin-top: 6px; accent-color: #74e9ce;
  appearance: none; border: 0; background: #414e62; border-radius: 4px; overflow: hidden; }
progress::-webkit-progress-bar { background: #414e62; }
progress::-webkit-progress-value { background: linear-gradient(90deg,#409987,#98f4d6); }
progress::-moz-progress-bar { background: #74e9ce; }
button { background: linear-gradient(120deg, #f2d599, #d3a665); color: #1a1816; border-color: transparent; }
.active button, button:disabled { background: #111827ad; color: #eff1f6; border-color: #596174; }
button:disabled { color: #b2bcd0; border-color: #394255; cursor: default; }
@media (max-width: 370px) {
  .order { width: 72%; padding: 9px 9px 9px 0; }
  .formula { margin: 4px 0 7px; font-size: 12px; }
  h3 { font-size: 16px; }
  .time { font-size: 12px; }
}
@media (min-width: 760px) {
  article { min-height: 174px; }
  .order { width: 64%; padding-right: 20px; }
  h3 { font: 26px Georgia, serif; }
  .formula { margin: 8px 0 20px; font-size: 15px; }
}
</style>
