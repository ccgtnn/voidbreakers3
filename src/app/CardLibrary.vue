<script setup lang="ts">
import { ref } from 'vue'
import { collectibles, pveDecks, pveArtUrl } from '../modules/cards'
import { DeckEditor } from '../modules/decks'
import { CollectionAlbum } from '../modules/collection'
import { template, saved, pool, format, copies, draft, playable, updateDraft } from './battle/pveDraft'
defineProps<{ editor: boolean }>()
const reset = ref(0)
</script>
<template>
 <main class="card-library">
  <div class="links">
   <a href="#/">← Главное меню</a>
   <a :href="editor ? '#/collection' : '#/decks'">{{ editor ? 'Коллекция' : 'Колоды' }}</a>
   <a href="#/battle">Сражение →</a>
  </div>
  <CollectionAlbum v-if="!editor" :catalog="collectibles" :art="pveArtUrl" />
  <template v-else>
   <h1>Колоды</h1>
   <p>Свободная игра · 20 карт одной фракции и нейтральные. До двух копий, легендарные — по одной.</p>
   <select v-model="template" aria-label="Шаблон колоды">
    <option v-for="(d,i) in pveDecks" :key="d.id" :value="i">{{ d.factionName }} · {{ d.name }}</option>
   </select>
   <div class="links">
    <button :disabled="draft(template) === pveDecks[template]!.cards" @click="updateDraft(template);reset++">Вернуть исходную</button>
    <a v-if="playable(template)" href="#/battle">К выбору противника →</a>
   </div>
   <p role="status">{{ saved ? 'Изменения сохраняются на этом устройстве. Исходная колода остаётся доступна.' : 'Хранилище недоступно. Изменения останутся до перезагрузки.' }}</p>
   <DeckEditor :key="template+'-'+reset" :catalog="pool(template)" :format="format" :owned="copies" :art="pveArtUrl"
     :deck="{ name:pveDecks[template]!.name, cards:draft(template) }" @update:cards="updateDraft(template,$event)" />
  </template>
 </main>
</template>
<style scoped>
.card-library{max-width:1100px;margin:auto;padding:12px clamp(10px,3vw,30px) 40px;color:#f5e9d3}
.links{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font-size:14px}
.links a{display:grid;align-items:center;min-height:44px;color:#f0cc91}
select,button{background:#19212b;border:1px solid #95774b;color:#ffe7c2;min-height:44px;border-radius:8px;padding:8px}
select{width:100%;margin-bottom:10px}button:disabled{opacity:.55}
h1{font:36px Georgia,serif;margin:16px 0 0}p{font-size:14px;line-height:1.5;color:#cdc4b5}
</style>
