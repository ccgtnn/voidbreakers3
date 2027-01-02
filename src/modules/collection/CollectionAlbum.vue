<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { ArtId, CardId, Catalog } from '../../shared/contracts/cards.ts'
import { cardType, defaultFilters, factionName, filterCatalog, rarities, receivedCopies } from './album.ts'

const props = defineProps<{
  catalog: Catalog
  art: (id: ArtId) => string | undefined
  owned?: Readonly<Record<CardId, number>>
}>()
const emit = defineEmits<{ inspect: [id: CardId] }>()
const types = { unit: 'Отряд', spell: 'Заклинание', token: 'Токен' }
const filters = reactive({ ...defaultFilters })
const expanded = ref(false)
const active = computed(() => [filters.kind, filters.faction, filters.rarity, filters.cost !== '', filters.received].filter(Boolean).length)
const cards = computed(() => Object.values(props.catalog))
const factions = computed(() => new Set(cards.value.map(c => c.faction)))
const costs = computed(() => [...new Set(cards.value.map(c => c.cost))].sort((a,b) => a-b))
const results = computed(() => filterCatalog(props.catalog, filters, props.owned))
const dialog = ref<HTMLDialogElement>()
const selectedId = ref<CardId>()
const selected = computed(() => selectedId.value && Object.hasOwn(props.catalog, selectedId.value)
  ? props.catalog[selectedId.value] : undefined)

function inspect(id: CardId) {
  selectedId.value = id
  dialog.value?.showModal()
  emit('inspect', id)
}
watch(selected, card => { if (!card) dialog.value?.close() })
watch(() => props.owned, owned => { if (!owned) filters.received = false })
</script>

<template>
  <section class="album" aria-label="Коллекция">
    <header>
      <div>
        <small>{{ owned ? 'Полученные карты и каталог' : 'Обзор каталога' }}</small>
        <h1>Коллекция</h1>
      </div>
      <span role="status">{{ results.length }} из {{ cards.length }}</span>
    </header>
    <div class="search">
      <input v-model="filters.query" type="search" aria-label="Поиск карт" placeholder="Название, эффект, ID">
      <button :aria-expanded="expanded" :class="{ on: active || expanded }" @click="expanded = !expanded">
        Фильтры{{ active ? ' · ' + active : '' }}
      </button>
    </div>
    <div v-if="expanded" class="filters">
      <select v-model="filters.faction" aria-label="Фракция">
        <option value="">Все фракции</option>
        <option v-for="id in factions" :key="id" :value="id">{{ factionName(id) }}</option>
      </select>
      <select v-model="filters.kind" aria-label="Тип">
        <option value="">Все типы</option>
        <option v-for="(label, type) in types" :key="type" :value="type">{{ label }}</option>
      </select>
      <select v-model="filters.rarity" aria-label="Редкость">
        <option value="">Любая редкость</option>
        <option v-for="(label, rarity) in rarities" :key="rarity" :value="rarity">{{ label }}</option>
      </select>
      <select v-model="filters.cost" aria-label="Стоимость">
        <option value="">Стоимость</option>
        <option v-for="cost in costs" :key="cost" :value="cost">{{ cost }} маны</option>
      </select>
      <label v-if="owned"><input v-model="filters.received" type="checkbox"> Полученные</label>
      <button @click="Object.assign(filters, defaultFilters)">Сбросить</button>
    </div>
    <div v-if="!results.length" class="empty">
      <p>Карты не найдены</p>
      <button v-if="!expanded" @click="Object.assign(filters, defaultFilters)">Сбросить</button>
    </div>
    <div class="grid">
      <button v-for="card in results" :key="card.id" class="card" :class="card.rarity"
        :aria-label="'Открыть «' + card.name + '»'" @click="inspect(card.id)">
        <img v-if="art(card.artId)" :src="art(card.artId)" alt="" loading="lazy" decoding="async">
        <b class="mana">{{ card.cost }}</b>
        <span v-if="owned && cardType(card) !== 'token'" class="copies">×{{ receivedCopies(owned, card.id) ?? '?' }}</span>
        <span class="caption">
          <strong>{{ card.name }}</strong>
          <span class="meta">
            <span>{{ types[cardType(card)] }}</span>
            <b v-if="card.kind === 'unit'">{{ card.attack }} / {{ card.health }}</b>
          </span>
        </span>
      </button>
    </div>
    <dialog ref="dialog" aria-labelledby="card-name" @close="selectedId = undefined" @click.self="dialog?.close()">
      <article v-if="selected">
        <img v-if="art(selected.artId)" :src="art(selected.artId)" :alt="selected.name" decoding="async">
        <button aria-label="Закрыть" class="close" @click="dialog?.close()">×</button>
        <div class="info">
          <small>{{ factionName(selected.faction) }} · {{ rarities[selected.rarity] }}</small>
          <h2 id="card-name">{{ selected.name }}</h2>
          <div class="stats">
            {{ types[cardType(selected)] }} · Мана {{ selected.cost }}
            <template v-if="selected.kind === 'unit'"> · Атака {{ selected.attack }} · Здоровье {{ selected.health }}</template>
          </div>
          <p v-if="selected.text">{{ selected.text }}</p>
          <footer>
            <span v-if="cardType(selected) === 'token'">Токен нельзя включить в колоду</span>
            <span v-else-if="owned">Получено копий — {{ receivedCopies(owned, selected.id) ?? 'нет данных' }}</span>
            <span v-else>Обзор каталога</span>
            <span>{{ selected.id }}</span>
          </footer>
        </div>
      </article>
    </dialog>
  </section>
</template>

<style scoped>
.album{width:min(100%,1120px);margin:auto;padding:20px clamp(12px,3vw,30px) 40px}
header,.search,.meta,footer{display:flex;align-items:center;justify-content:space-between;gap:8px}
header{margin:0 0 16px;align-items:end}
small{font-size:10px;letter-spacing:.14em;text-transform:uppercase;font-weight:700;color:var(--accent)}
h1,h2{font:500 clamp(34px,6vw,54px)/1.08 Georgia,serif;margin:5px 0 0}
header span,footer{font-size:13px;color:#c3cad8}
header span{padding-bottom:4px;white-space:nowrap}
button,select,input{color:inherit;background:#192130;border:1px solid #414b60;border-radius:10px;min-height:44px;padding:0 10px;min-width:0;font:inherit}
button,select,label{cursor:pointer;transition:border-color .16s,transform .16s}
button:focus-visible,select:focus-visible{outline:2px solid #ffe0a3;outline-offset:2px}
button:hover,.on,select:hover{border-color:var(--accent);color:#ffe2ac}
.search,.filters{font-size:14px}
.search input{flex:1;background:#101621}
input::placeholder{color:#a8b2c6}
.filters{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));margin-top:8px}
label{display:flex;gap:6px;align-items:center}
input[type=checkbox]{width:18px;margin:0;accent-color:var(--accent)}
.empty{text-align:center;padding:35px}
.grid{display:grid;gap:clamp(9px,1.7vw,19px);grid-template-columns:repeat(auto-fill,minmax(min(44%,172px),1fr));margin-top:18px}
.card{--edge:#a7b4c7;display:flex;align-items:end;text-align:left;position:relative;isolation:isolate;overflow:hidden;padding:0;
  aspect-ratio: .76;width:100%;border-radius:14px;border:1px solid color-mix(in srgb,var(--edge) 65%,black);box-shadow:0 6px 14px #0004}
.rare{--edge:#77c6ff}.epic{--edge:#db95ff}.legendary{--edge:#ffc263}
.card:hover{transform:translateY(-2px);border-color:var(--edge);box-shadow:0 0 16px color-mix(in srgb,var(--edge) 25%,transparent)}
.card:active{transform:scale(.98)}
.card img,.card::after{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
.card::after{content:'';background:linear-gradient(0deg,#090e18 0%,#080d18e8 19%,transparent 56%);z-index:-1}
.mana,.copies,.close{position:absolute;top:8px;background:#0a101fdf;box-shadow:0 2px 7px #0008}
.mana{left:8px;width:32px;line-height:30px;text-align:center;color:white;border:1px solid #9edcfe;border-radius:50%;background:radial-gradient(at 35% 20%,#367ec4,#0e2252)}
.copies{right:8px;border-radius:7px;font-weight:700;font-size:13px;padding:3px 7px}
.caption{width:100%;padding:10px;overflow-wrap:anywhere}
strong{font:600 clamp(15px,2vw,18px)/1.12 Georgia,serif;color:white;text-shadow:0 1px 4px black}
.meta{color:var(--edge);font-size:12px;margin-top:7px}
.meta span::before{content:'◆';font-size:9px;margin-right:5px}
.meta b{color:#f2dbac}
dialog{width:min(94%,440px);padding:0;background:#151c29;color:inherit;border:1px solid #957e56;border-radius:18px;overflow-wrap:anywhere;max-height:94dvh}
dialog::backdrop{background:#040711d9}
article img{width:100%;max-height:44dvh;object-fit:contain;display:block;background:#0d121d}
.close{right:8px;width:44px;border-radius:50%;font-size:26px}
.info{padding:18px}
h2{font-size:29px;margin-bottom:10px}
.stats{color:#bcd8f7;font-size:14px}
p{line-height:1.5}
footer{border-top:1px solid var(--line);margin-top:16px;padding-top:12px;flex-wrap:wrap}
</style>
