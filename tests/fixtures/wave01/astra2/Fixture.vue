<script setup>
import { shallowRef } from 'vue'
import { starterCatalog as catalog, starterDecks, cardArtUrl as art } from '../../../../src/modules/cards'
import { CollectionAlbum } from '../../../../src/modules/collection'
import { DeckEditor } from '../../../../src/modules/decks'

const params = new URLSearchParams(location.search)
const starter = starterDecks[0]
const owned = shallowRef(params.has('browse') ? undefined : Object.fromEntries(
  Object.values(catalog).filter(c => !c.token && c.id !== 'VB2-013').map(c => [c.id, 2])
))
function initialCards() {
  if (params.has('empty')) return []
  if (params.has('full')) return starter.cards
  if (params.has('invalid')) return ['missing', 'VB2-TOKEN-HOUND-PIRATE']
  return starter.cards.slice(0,-1)
}
const cards = shallowRef(initialCards())
const format = { size: 20, maxCopies: 2 }
</script>
<template>
  <DeckEditor v-if="params.has('editor')" :deck="{ name: starter.name, cards }" :format="format"
    :catalog="catalog" :art="art" :owned="owned" @update:cards="cards = $event" />
  <CollectionAlbum v-else :catalog="catalog" :art="art" :owned="owned" />
  <select v-if="params.has('inventory')" v-model="owned" aria-label="Тестовая выдача">
    <option :value="{}">Пусто</option>
    <option :value="{ 'VB2-002': 1 }">Одна копия</option>
    <option :value="undefined">Обзор</option>
  </select>
</template>
