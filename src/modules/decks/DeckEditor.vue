<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { ArtId, CardId } from '../../shared/contracts/cards.ts'
import { checkDeck, type DeckContext } from './composition.ts'
import { filters, pickCards, type Availability, type CardFilters } from './picker.ts'
import { useDeckUndo } from './undo.ts'
import CardPreview from './CardPreview.vue'
import { costLabels } from './mana.ts'
import ManaCurve from './ManaCurve.vue'

const props = defineProps<DeckContext & {
  art: (id: ArtId) => string | undefined
  deck: { readonly name: string; readonly cards: readonly CardId[] }
}>()
const emit = defineEmits<{ 'update:cards': [cards: readonly CardId[]] }>()
const result = computed(() => checkDeck(props, props.deck.cards))
const query = ref('')
const picking = ref(false)
const columns = ref<HTMLElement>()
function switchTab(next: boolean) {
  if (picking.value === next) return
  picking.value = next
  nextTick(() => {
    if (columns.value && columns.value.getBoundingClientRect().top < 0)
      columns.value.scrollIntoView({ block: 'start' })
  })
}
const previewId = ref<CardId>()
const preview = computed(() => previewId.value && Object.hasOwn(props.catalog, previewId.value)
  ? props.catalog[previewId.value] : undefined)
const progress = computed(() => Math.min(100, props.deck.cards.length / props.format.size * 100))
const availability = ref<Availability>('all')
watch(() => props.owned, owned => { if (!owned) availability.value = 'all' })
const criteria = ref<CardFilters>({})
const hasCriteria = computed(() => criteria.value.cost !== undefined || !!criteria.value.kind)
function resetFilters() {
  criteria.value = {}
  query.value = ''
  availability.value = 'all'
}
const pool = computed(() => pickCards(props, result.value, query.value, availability.value, criteria.value))
const full = computed(() => props.format.size > 0 && props.deck.cards.length >= props.format.size)
const groups = computed(() => [...result.value.counts].map(([id, count]) => {
  const card = Object.hasOwn(props.catalog, id) ? props.catalog[id] : undefined
  return { id, count, name: card?.name ?? id, url: card && props.art(card.artId), issue: result.value.additionIssue(id) }
}))

const { commit, undo, canUndo } = useDeckUndo(props, cards => emit('update:cards', cards))

function change(id: CardId, action: 'add' | 'remove') {
  commit(result.value[action](id))
}
</script>

<template>
  <section class="editor" aria-label="Редактор колоды">
    <header>
      <small>Черновик колоды</small>
      <h1 class="title">{{ deck.name }}</h1>
      <div class="track"><div :style="{ width: progress + '%' }"></div></div>
      <div class="summary">
        <span>Пробный формат · Лимит копий — {{ format.maxCopies }}</span>
        <div role="status">
          <b v-if="result.valid">Состав допустим</b>
          <ul v-else>
            <li v-for="(issue, i) in result.issues" :key="i">{{ issue }}</li>
          </ul>
        </div>
      </div>
    </header>
    <div class="tabs">
      <button :aria-pressed="!picking" @click="switchTab(false)">Состав</button>
      <button :aria-pressed="picking" @click="switchTab(true)">Подбор карт</button>
      <button v-if="owned" class="undo" :disabled="!canUndo" aria-label="Отменить последнюю правку"
        title="Отменить последнюю правку" @click="undo">
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 4 3 10l6 6M3 10h11a6 6 0 0 1 0 12h-2" />
        </svg>
      </button>
      <span class="total" aria-live="polite">{{ deck.cards.length }} / {{ format.size }}</span>
    </div>
    <div ref="columns" class="columns">
      <section :class="{ hidden: !picking }" aria-label="Подбор карт">
        <h2>Подбор карт</h2>
        <input v-model="query" type="search" aria-label="Найти карту" placeholder="Название, эффект, ID">
        <div v-if="owned" class="filters" role="group" aria-label="Доступность карт">
          <button v-for="(label, key) in filters" :key="key" :aria-pressed="availability === key"
            @click="availability = key">{{ label }}</button>
        </div>
        <div class="criteria">
          <select v-model="criteria.cost" aria-label="Стоимость в мане">
            <option :value="undefined">Мана</option>
            <option v-for="(label, cost) in costLabels" :key="cost" :value="cost">Мана {{ label }}</option>
          </select>
          <select v-model="criteria.kind" aria-label="Тип карты">
            <option :value="undefined">Все типы</option>
            <option value="unit">Отряд</option>
            <option value="spell">Заклинание</option>
          </select>
          <button :disabled="!hasCriteria && !query && availability === 'all'" @click="resetFilters">Сбросить</button>
        </div>
        <div v-if="!pool.length" class="empty" role="status">
          <template v-if="owned && availability === 'addable' && full">
            <p>Колода заполнена. Уберите карту, чтобы освободить место.</p>
            <button @click="switchTab(false)">К составу</button>
          </template>
          <p v-else-if="query.trim()">По вашему запросу карты не найдены.</p>
          <p v-else-if="hasCriteria">Нет карт с такими фильтрами.</p>
          <p v-else-if="availability === 'addable'">Сейчас нет карт, которые можно добавить.</p>
          <p v-else-if="availability === 'owned'">Нет карт в наличии.</p>
          <p v-else>Карты не найдены</p>
        </div>
        <div v-for="{ card, count, copies, issue } in pool" :key="card.id" class="candidate">
          <button class="inspect" :aria-label="'Посмотреть эффект «' + card.name + '»'" @click="previewId = card.id">
            <span class="portrait">
              <img v-if="art(card.artId)" :src="art(card.artId)" alt="" loading="lazy" decoding="async">
              <b :aria-label="'Мана ' + card.cost">{{ card.cost }}</b>
            </span>
            <span class="details">
              <strong>{{ card.name }}</strong>
              <span v-if="card.kind === 'unit'">Отряд · {{ card.attack }} / {{ card.health }}</span>
              <span v-else>Заклинание</span>
              <span v-if="card.text">{{ card.text }}</span>
              <span v-if="owned" class="stock">В наличии {{ copies ?? '—' }} · В колоде {{ count }}</span>
              <span v-if="issue && owned" class="reason">{{ issue }}</span>
            </span>
          </button>
          <div class="copies">
            <button :disabled="!!issue" :aria-label="'Добавить «' + card.name + '»'" @click="change(card.id, 'add')">+</button>
            <b :class="{ included: count }" :aria-label="'В колоде: ' + count">{{ count }}</b>
            <button :disabled="!owned || !count" :aria-label="'Убрать из подбора «' + card.name + '»'" @click="change(card.id, 'remove')">−</button>
          </div>
        </div>
      </section>
      <section :class="{ hidden: picking }" aria-label="Состав">
        <h2>Состав</h2>
        <ManaCurve :catalog="catalog" :cards="deck.cards" />
        <p v-if="!groups.length">В колоде пока нет карт.</p>
        <div v-for="group in groups" :key="group.id" class="row">
          <img v-if="group.url" :src="group.url" loading="lazy" decoding="async" alt="">
          <strong>{{ group.name }}</strong>
          <button :disabled="!owned" :aria-label="'Убрать «' + group.name + '»'" @click="change(group.id, 'remove')">−</button>
          <b>{{ group.count }}</b>
          <button :disabled="!!group.issue" :title="group.issue" :aria-label="'Ещё «' + group.name + '»'"
            @click="change(group.id, 'add')">+</button>
        </div>
      </section>
    </div>
    <CardPreview v-if="preview" :card="preview" :url="art(preview.artId)" @close="previewId = undefined" />
  </section>
</template>

<style scoped>
.editor{width:min(100%,1100px);margin:auto;padding:22px clamp(12px,3vw,28px) 40px;overflow-wrap:anywhere}
small{color:var(--accent);text-transform:uppercase;font-weight:700;font-size:11px;letter-spacing:.15em}
.tabs,.row,.candidate{display:flex;gap:8px;align-items:center}
.title{margin:5px 0 13px}
h1,h2{font:500 clamp(32px,6vw,52px)/1.1 Georgia,serif;margin:0}
.total{flex:none;color:var(--accent);font-weight:700;font-size:16px;font-variant-numeric:tabular-nums}
.track{height:4px;border-radius:2px;background:#323d50;overflow:hidden}
.track div{height:100%;background:linear-gradient(90deg,#a88043,#ffe2a0);transition:width .18s}
.summary{font-size:13px;color:#c2cada;line-height:1.5;margin:10px 0 18px}
.summary b{color:#86ddbd}
ul{list-style:none;margin:0;padding:0;color:#ffbf9a}
.tabs{position:sticky;top:0;z-index:1;background:#10121b;padding:6px 0;margin-bottom:8px}
@media(max-width:779px){.tabs{margin-inline:-6px;padding-inline:6px;gap:5px;flex-wrap:wrap}
  .tabs button[aria-pressed]{flex:1 0 auto;padding:0 6px}
  .tabs .undo{flex:none;display:grid;place-items:center;padding:0}}
.filters{display:grid;grid-template-columns:auto auto 1fr;gap:5px;margin:3px 0 6px}
.criteria{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr) auto;gap:5px;margin-bottom:6px}
.criteria select{min-width:0;padding:0 5px;font:inherit;font-size:13px;cursor:pointer}
.filters button,.criteria button,.empty button{font-size:13px;font-weight:600;padding:0 9px}
.stock{color:#afe0ff;font-variant-numeric:tabular-nums}
.empty{font-size:15px;line-height:1.5;text-align:center;color:#c6d0df;padding:10px 8px}
.empty button{padding:0 24px}
.copies{display:grid;justify-items:center;gap:3px;font-variant-numeric:tabular-nums;color:var(--muted)}
.copies .included{color:var(--accent)}
.columns,.columns :is(button,input,select){scroll-margin-top:60px}
button,input,select{min-height:44px;color:inherit;border:1px solid #455167;background:#182130;border-radius:10px}
button{min-width:44px;cursor:pointer;font-size:21px;color:var(--accent);transition:background .15s,border-color .15s}
.tabs button{flex:1;font-weight:600;font-size:14px}
button[aria-pressed=true]{color:#19160f;background:linear-gradient(125deg,#eccf93,#cca35f)}
button:disabled{color:#8994a7;background:#141c28;border-color:#303b4e;cursor:default}
button:enabled:hover{border-color:var(--accent)}
button:enabled:active{background:#79633f;color:white}
button:focus-visible,select:focus-visible{outline:2px solid #ffdd92;outline-offset:1px}
h2,.hidden{display:none}
input{width:100%;padding:0 12px;font-size:15px;background:#101621;margin-bottom:6px}
input::placeholder{color:#a8b2c6}
.row{isolation:isolate;position:relative;overflow:hidden;min-height:66px;padding:6px 6px 6px 14px;margin-bottom:7px;
  background:#182130;border:1px solid var(--line);border-radius:12px;gap:5px}
.row img,.row::before{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 38%;z-index:-2}
.row::before{content:'';background:linear-gradient(90deg,#080e19cc,#11172577 48%,#101623 85%);z-index:-1}
.row strong{flex:1;font-size:15px;text-shadow:0 1px 3px #000,0 2px 6px #000;color:white}
.row b{min-width:19px;text-align:center}
.candidate{border-bottom:1px solid var(--line);padding:12px 0;gap:12px}
.inspect,.inspect *{-webkit-tap-highlight-color:transparent}
.inspect{display:flex;align-items:center;gap:12px;text-align:left;flex:1;min-width:44px;padding:0;border:0;background:transparent}
.inspect:enabled:active{background:#253044}
.portrait::after{content:'ⓘ';position:absolute;bottom:2px;right:2px;color:#fff;background:#0a101fe6;border-radius:50%;font:18px/22px system-ui;width:22px;text-align:center}
.portrait{position:relative;flex:none;width:clamp(56px,17vw,82px);aspect-ratio:.85}
.portrait img{width:100%;height:100%;border-radius:10px;object-fit:cover}
.portrait b{position:absolute;top:-4px;left:-4px;width:26px;text-align:center;line-height:24px;background:#1d487e;border:1px solid #93c4f7;border-radius:50%;font-size:14px}
.details{flex:1;min-width:0;overflow-wrap:anywhere;display:grid;gap:3px;font-size:13px;color:#c6d0df}
.details strong{font-size:15px;color:#fff}
.reason{color:#ecc590}
@media(min-width:780px){
  .tabs{position:static;justify-content:flex-end;background:transparent}
  .tabs button{display:none}
  h2,.hidden{display:block}
  h2{font-size:27px;margin:12px 0 18px}
  .columns{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:36px}
  .summary{display:flex;justify-content:space-between;gap:22px;font-size:14px}
  .summary>span{flex:none}
  .row{padding-left:20px;gap:10px}
}
</style>
