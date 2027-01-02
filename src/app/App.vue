<script setup lang="ts">
import { defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue'
import { lazyViewOptions } from '../shared/lazyView'
const BattlePage = defineAsyncComponent({ ...lazyViewOptions, loader: () => import('./battle/BattlePage.vue') })
const CampaignPage = defineAsyncComponent({ ...lazyViewOptions, loader: () => import('./battle/CampaignPage.vue') })
const CardLibrary = defineAsyncComponent({ ...lazyViewOptions, loader: () => import('./CardLibrary.vue') })
const MainMenu = defineAsyncComponent({ ...lazyViewOptions, loader: () => import('./menu/MainMenu.vue') })
import { parseRoute, routes, routeHref } from '../shared/routes'
import { SettingsScreen, loadPreferences, savePreferences } from '../modules/settings'
import type { Preferences } from '../modules/settings'
function getStorage() { try { return window.localStorage } catch { return undefined } }
const storage = getStorage()
const route = ref(parseRoute(window.location.hash))
const preferences = ref(loadPreferences(storage))
const persisted = ref(!!storage)
function syncRoute() { route.value = parseRoute(window.location.hash) }
function changePreferences(value: Preferences) {
  preferences.value = value
  persisted.value = savePreferences(storage, value)
}
onMounted(() => window.addEventListener('hashchange', syncRoute))
onUnmounted(() => window.removeEventListener('hashchange', syncRoute))
watch(route, (value) => { document.title = value === 'menu' ? 'Voidbreakers III' : routes[value] + ' — Voidbreakers III' }, { immediate: true })
const descriptions = {
 expedition: 'Здесь появится атмосферное 2D-приключение: исследование, сражения и добыча ресурсов для покупки бустеров.',
 village: 'Здесь появятся здания, производство и развитие поселения.',
 terminal: 'Здесь будут журнал, задания и инструменты командования.',
}
</script>
<template>
  <div class="app-shell" :class="{ 'reduce-motion': preferences.reducedMotion }">
    <MainMenu v-if="route === 'menu'" />
    <BattlePage v-else-if="route === 'battle'" :reduced-motion="preferences.reducedMotion" />
    <CampaignPage v-else-if="route === 'campaigns'" :reduced-motion="preferences.reducedMotion" />
    <CardLibrary v-else-if="route === 'collection' || route === 'decks'" :editor="route === 'decks'" />
    <main v-else class="section-screen">
      <a :href="routeHref('menu')" class="back-link">← Главное меню</a>
      <h1>{{ routes[route] }}</h1>
      <SettingsScreen v-if="route === 'settings'" :value="preferences" :persisted="persisted" @change="changePreferences" />
      <div v-else class="empty-state">
        <span class="empty-mark" aria-hidden="true">✧</span>
        <h2>В разработке</h2>
        <p>{{ descriptions[route] }}</p>
        <a :href="routeHref('menu')" class="secondary-button">Вернуться в меню</a>
      </div>
    </main>
  </div>
</template>
