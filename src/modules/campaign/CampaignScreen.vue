<script setup lang="ts">
import { computed, nextTick, onActivated, onUnmounted, ref, watch } from 'vue'
import type { ArtId, Catalog } from '../../shared/contracts/cards.ts'
import type { Campaign } from './story.ts'
import { completedCount, resolveScenario } from './session.ts'
import type { CampaignDeck, CampaignProgress } from './session.ts'

const props = defineProps<{
  story: Campaign
  progress: CampaignProgress
  catalog: Catalog
  decks: readonly CampaignDeck[]
  art: (id: ArtId) => string | undefined
  initialScenarioId?: string
}>()
const emit = defineEmits<{ requestBattle: [scenarioId: string], leave: [] }>()
const selected = ref(props.initialScenarioId)
const returning = ref(!!props.initialScenarioId)
const pending = ref(false)
// A second tap at the route button's position must not launch the new chapter.
const opening = ref(false)
let unlock: ReturnType<typeof setTimeout> | undefined
onUnmounted(() => clearTimeout(unlock))
const picked = ref<number>()
const heading = ref<HTMLElement>()
const count = computed(() => completedCount(props.story, props.progress))
const finished = computed(() => count.value === props.story.chapters.length)
const active = computed(() => selected.value
  ? resolveScenario(props.story, props.progress, selected.value, props.decks)
  : undefined)
const available = computed(() => props.story.chapters.map(chapter =>
  resolveScenario(props.story, props.progress, chapter.scenario.id, props.decks)))
const cleared = computed(() => !!active.value && active.value.index < count.value)
const showEnding = computed(() => returning.value && cleared.value)

// The route selects a chapter. Only its briefing can request a battle.
const focusIndex = computed(() => picked.value ?? Math.min(count.value, props.story.chapters.length - 1))
const choice = computed(() => available.value[focusIndex.value])
const continuation = computed(() => showEnding.value && !finished.value
  ? available.value[count.value] : undefined)

function requestBattle() {
  if (!active.value || opening.value || pending.value) return
  pending.value = true
  emit('requestBattle', active.value.chapter.scenario.id)
}
function resume() {
  pending.value = false
  returning.value = true
}
onActivated(() => { if (pending.value) resume() })
watch(count, resume)

function image(cardId: string) {
  const card = props.catalog[cardId]
  return card && props.art(card.artId)
}
function show(scenarioId?: string) {
  clearTimeout(unlock)
  opening.value = !!scenarioId
  if (opening.value) unlock = setTimeout(() => { opening.value = false }, 350)
  picked.value = undefined
  pending.value = false
  returning.value = false
  selected.value = scenarioId
  nextTick(() => {
    heading.value?.focus({ preventScroll: true })
    heading.value?.closest('main')?.scrollIntoView({ block: 'start' })
  })
}
</script>

<template>
  <main class="campaign">
    <header>
      <button type="button" class="back" @click="active ? show() : emit('leave')">
        <span aria-hidden="true">←</span> {{ active ? 'Все главы' : 'Главное меню' }}
      </button>
      <span class="session">Прогресс до перезагрузки</span>
    </header>

    <h1 ref="heading" tabindex="-1">{{ active ? story.title : 'Кампании' }}</h1>
    <div v-if="!active" class="spread library">
      <article class="poster">
        <img :src="image(story.cover)" alt="" decoding="async">
        <div class="caption">
          <p class="label">{{ story.category }}</p>
          <h2>{{ story.title }}</h2>
          <p>{{ story.synopsis }}</p>
        </div>
      </article>
      <section aria-label="Главы" class="panel">
        <div class="row">
          <h2>{{ finished ? 'История завершена' : 'Маршрут' }}</h2>
          <span class="counter">Пройдено {{ count }} / {{ story.chapters.length }}</span>
        </div>
        <ol>
          <li v-for="(chapter, i) in story.chapters" :key="chapter.id"
              :class="{ done: i < count, current: i === count }">
            <button type="button" class="entry" :disabled="!available[i]"
                    :aria-current="i === count ? 'step' : undefined"
                    :aria-pressed="focusIndex === i && !!available[i]" @click="picked = i">
              <span class="stop" aria-hidden="true">
                <svg v-if="i > count" width="14" height="16" viewBox="0 0 18 20" fill="none" stroke="currentColor" stroke-width="1.8">
                  <rect x="2" y="8" width="14" height="10" rx="2"/><path d="M5 8V6a4 4 0 0 1 8 0v2M9 12v3"/>
                </svg>
                <template v-else>{{ i < count ? '✓' : i + 1 }}</template>
              </span>
              <img :src="image(chapter.portrait)" alt="" loading="lazy" decoding="async">
              <span>
                <strong>{{ chapter.title }}</strong>
                <small v-if="i > count">Закрыта · Пройди главу {{ i }}</small>
                <small v-else-if="!available[i]">Нет колоды для боя</small>
                <small v-else>Глава {{ i + 1 }} · {{ i < count ? 'Пройдена' : 'Текущая' }}</small>
              </span>
            </button>
          </li>
        </ol>
        <button type="button" class="action" :disabled="!choice" @click="show(choice?.chapter.scenario.id)">
          {{ !choice ? 'Нет колоды' : focusIndex < count ? 'Повторить' : count ? 'Продолжить' : 'Начать' }}
          · Глава {{ focusIndex + 1 }} <span aria-hidden="true">→</span>
        </button>
      </section>
    </div>

    <article v-else :key="active.chapter.id" class="spread">
      <div class="poster portrait">
        <img :src="image(active.chapter.portrait)" alt="" decoding="async">
        <div class="caption">
          <p class="label">Противник · {{ active.enemy.name }}</p>
          <h2>{{ active.chapter.opponent }}</h2>
        </div>
      </div>
      <div class="panel">
        <p class="label">Глава {{ active.index + 1 }} из {{ story.chapters.length }}{{ cleared ? ' · Пройдена' : '' }}</p>
        <h2>{{ active.chapter.title }}</h2>
        <p v-if="!showEnding">{{ active.chapter.briefing }}</p>
        <div v-else class="ending">
          <p class="label">{{ active.index + 1 === story.chapters.length ? 'Конец истории' : 'Развязка главы' }}</p>
          <p>{{ active.chapter.ending }}</p>
        </div>
        <button v-if="continuation" type="button" class="action continue"
                @click="show(continuation.chapter.scenario.id)">Продолжить · Глава {{ count + 1 }} →</button>
        <template v-else>
          <div v-if="!showEnding" class="row deck">
            <span>Твоя колода</span><strong>{{ active.player.name }}</strong>
          </div>
          <button type="button" class="action" :class="{ continue: showEnding, opening }" :disabled="pending || opening" @click="requestBattle">
            {{ pending ? 'Запуск боя…' : cleared || returning ? 'Повторить бой' : 'Начать бой' }}
          </button>
        </template>
      </div>
    </article>
  </main>
</template>

<style scoped src="./screen.css"></style>
