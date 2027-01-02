import { createApp, shallowRef, h } from 'vue'
import '../../../../src/style.css'
import { cardArtUrl } from '../../../../src/modules/cards/index.ts'
import { loadVillageScreen, createVillage, applyVillage } from '../../../../src/modules/village/index.ts'
import { outpost } from './outpost.mjs'

if (!import.meta.env.DEV) throw Error('Test mount requires Vite dev')
const Screen = await loadVillageScreen()
const state = shallowRef(createVillage(outpost()))
const events = shallowRef([])
const art = {
  panorama: cardArtUrl('vb2-087'),
  sites: { kiln: cardArtUrl('vb2-015'), dock: cardArtUrl('vb2-068') },
}
function dispatch(command) {
  const result = applyVillage(state.value, command)
  if (result.error) throw Error(result.error)
  state.value = result.state
  if (result.events.length) events.value = result.events
}
const app = createApp({
  render: () => h(Screen, {
    title: 'Кряж', state: state.value, events: events.value, art,
    onAction: dispatch, onBack: () => app.unmount(),
  }),
})
window.fixture = {
  reset: patch => {
    state.value = createVillage({ ...outpost(), ...patch })
    events.value = []
  },
  advance: ticks => dispatch({ type: 'advance', ticks }),
  state: () => state.value,
}
app.mount('#app')
