<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { storageView } from './resources.ts'
import type { VillageProps, VillageEmits } from './screen.ts'
import Workshop from './Workshop.vue'

const props = defineProps<VillageProps>()
const emit = defineEmits<VillageEmits>()
const storage = computed(() => storageView(props.state))
const notices = computed(() => props.events?.flatMap(({ type, job }) => {
  if (type === 'crafted') return ['На складе +1 · ' + props.state.materials[job.recipe.output]!.name]
  if (type === 'cancelled') return [job.recipe.name + ' · Сырьё возвращено']
  return []
}).join(' · '))

function pauseHidden() {
  if (document.hidden && !props.state.paused) emit('action', { type: 'pause' })
}
onMounted(() => {
  document.addEventListener('visibilitychange', pauseHidden)
  pauseHidden()
})
onUnmounted(() => document.removeEventListener('visibilitychange', pauseHidden))
</script>

<template>
  <main class="village" :class="{ quiet: reducedMotion }">
    <header>
      <button @click="emit('back')"><span aria-hidden="true">‹</span> Меню</button>
      <strong>ПОСЕЛЕНИЕ</strong>
      <button @click="emit('action', { type: state.paused ? 'resume' : 'pause' })">
        {{ state.paused ? 'Продолжить' : 'Пауза' }}
      </button>
    </header>
    <div class="landscape">
      <img v-if="art.panorama" :src="art.panorama" alt="" />
      <div>
        <small>Кочующий форпост</small>
        <h1>{{ title }}</h1>
      </div>
    </div>
    <section class="depot" aria-label="Склад">
      <div class="capacity">
        <h2>Склад</h2>
        <span class="wide">Резерв {{ storage.reserved }}</span>
        <b class="wide">{{ storage.total }} / {{ state.capacity }} мест</b>
        <b class="phone">Всего мест {{ state.capacity }}</b>
      </div>
      <div class="scale" aria-hidden="true">
        <i :style="{ width: storage.stored / state.capacity * 100 + '%' }"></i>
        <i :style="{ width: storage.reserved / state.capacity * 100 + '%' }"></i>
      </div>
      <div class="phone places">
        <span>Занято <b>{{ storage.stored }}</b></span>
        <span>Резерв <b>{{ storage.reserved }}</b></span>
        <span>Свободно <b>{{ storage.free }}</b></span>
      </div>
      <div class="stock">
        <span class="phone">Доступно</span>
        <dl>
          <div v-for="(item, key) in state.materials" :key="key">
            <dt>{{ item.name }}</dt><dd>{{ state.stock[key] ?? 0 }}</dd>
          </div>
        </dl>
      </div>
    </section>
    <div class="line">
      <h2>Производство</h2>
      <span>{{ state.paused ? 'Пауза' : 'В работе · ' + state.jobs.length }}</span>
    </div>
    <div class="sites">
      <Workshop v-for="recipe in state.recipes" :key="recipe.site"
        :recipe="recipe" :state="state" :image="art.sites[recipe.site]"
        @action="emit('action', $event)" />
    </div>
    <p role="status">{{ notices }}</p>
  </main>
</template>

<style scoped src="./village.css"></style>
