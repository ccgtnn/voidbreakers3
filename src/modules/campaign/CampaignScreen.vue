<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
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
const heading = ref<HTMLElement>()
const count = computed(() => completedCount(props.story, props.progress))
const finished = computed(() => count.value === props.story.chapters.length)
const active = computed(() => selected.value
  ? resolveScenario(props.story, props.progress, selected.value, props.decks)
  : undefined)
const available = computed(() => props.story.chapters.map(chapter =>
  resolveScenario(props.story, props.progress, chapter.scenario.id, props.decks)))
const cleared = computed(() => active.value && active.value.index < count.value)

function image(cardId: string) {
  const card = props.catalog[cardId]
  return card && props.art(card.artId)
}
function show(scenarioId?: string) {
  selected.value = scenarioId
  nextTick(() => heading.value?.focus())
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
    <div v-if="!active" class="spread">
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
          <h2>Главы</h2>
          <span class="counter">{{ finished ? 'Пройдено' : 'Завершено' }} {{ count }} / {{ story.chapters.length }}</span>
        </div>
        <ol>
          <li v-for="(chapter, i) in story.chapters" :key="chapter.id">
            <button type="button" class="entry" :class="{ current: i === count }"
                    :disabled="!available[i]"
                    @click="show(chapter.scenario.id)">
              <img :src="image(chapter.portrait)" alt="" loading="lazy" decoding="async">
              <span>
                <small>Глава {{ i + 1 }} · {{ i > count ? 'Закрыта' : !available[i] ? 'Нет колоды' : i < count ? 'Пройдена' : 'Доступна' }}</small>
                <strong>{{ chapter.title }}</strong>
              </span>
              <span v-if="i <= count" aria-hidden="true">{{ i < count ? '✓' : '→' }}</span>
              <svg v-else aria-hidden="true" width="18" height="20" viewBox="0 0 18 20" fill="none" stroke="currentColor" stroke-width="1.6">
                <rect x="2" y="8" width="14" height="10" rx="2"/><path d="M5 8V6a4 4 0 0 1 8 0v2M9 12v3"/>
              </svg>
            </button>
          </li>
        </ol>
        <p class="hint">{{ finished ? 'История завершена. Любой бой можно повторить.' : 'Победи в бою, чтобы пройти главу.' }}</p>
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
        <p>{{ active.chapter.briefing }}</p>
        <div v-if="cleared" class="ending">
          <p class="label">{{ active.index + 1 === story.chapters.length ? 'Конец истории' : 'После победы' }}</p>
          <p>{{ active.chapter.ending }}</p>
        </div>
        <div class="row deck">
          <span>Твоя колода</span><strong>{{ active.player.name }}</strong>
        </div>
        <button v-if="cleared && available[active.index + 1]" type="button" class="action"
                @click="show(story.chapters[active.index + 1]?.scenario.id)">Следующая глава →</button>
        <button type="button" class="action" :class="{ replay: cleared }"
                @click="emit('requestBattle', active.chapter.scenario.id)">
          {{ cleared ? 'Повторить бой' : 'Начать бой' }}
        </button>
      </div>
    </article>
  </main>
</template>

<style scoped src="./screen.css"></style>
