<script lang="ts">
import * as campaign from '../../modules/campaign'
import { CARD_CATALOG_VERSION, cardArtUrl, starterCatalog, starterDecks } from '../../modules/cards'
import { createCampaignMatches } from './campaignMatch'

// One in-memory story per page load, including trips through the main menu.
const matches = createCampaignMatches(campaign, campaign.zeroPier, [], starterDecks, CARD_CATALOG_VERSION)
</script>

<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, shallowRef } from 'vue'
import { lazyViewOptions } from '../../shared/lazyView'
import { routeHref } from '../../shared/routes'
import { createCampaignFlow, type CampaignFight } from './campaignFlow'

defineProps<{ reducedMotion: boolean }>()
const BattlePage = defineAsyncComponent({ ...lazyViewOptions, loader: () => import('./BattlePage.vue') })
const flow = createCampaignFlow(matches)
const fight = shallowRef<CampaignFight>()
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]!

function begin(id: string) {
  const next = flow.begin(id, seed())
  if (next) fight.value = next
}
function restart(id: string) {
  const next = flow.restart(id, seed())
  if (next) fight.value = next
}
function leave(id: string, fromResult: boolean) {
  if (flow.leave(id, fromResult)) fight.value = undefined
}
function menu() { window.location.hash = routeHref('menu') }
onBeforeUnmount(() => {
  if (fight.value) flow.leave(fight.value.setup.matchId)
})
</script>

<template>
  <BattlePage v-if="fight" :key="fight.setup.matchId" :fight="fight" :reduced-motion="reducedMotion"
              @finish="flow.finish" @leave="leave" @restart="restart" />
  <campaign.CampaignScreen v-else :story="campaign.zeroPier" :progress="matches.progress"
      :initial-scenario-id="flow.initialScenarioId" :catalog="starterCatalog" :decks="starterDecks"
      :art="cardArtUrl" @request-battle="begin" @leave="menu" />
</template>
