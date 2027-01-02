import { shallowRef } from 'vue'
import { collectibles, pveDecks } from '../../modules/cards'
import { checkDeck } from '../../modules/decks'

const key = 'vb3.pve.drafts.v1'
const slots = shallowRef<Record<string,readonly string[]>>({})
export const saved = shallowRef(true)
export const template = shallowRef(0)
export const format = { size: 20, maxCopies: 2 }
export const copies = Object.fromEntries(Object.values(collectibles).map(c => [c.id,c.rarity === 'legendary' ? 1 : 2]))
export function pool(index: number) {
  return Object.fromEntries(Object.entries(collectibles).filter(([,c]) =>
    c.faction === 'neutral' || c.faction === pveDecks[index]!.faction))
}
try {
  const data = JSON.parse(localStorage.getItem(key) ?? '{}')
  pveDecks.forEach(({id},i) => {
    const cards: unknown = data?.[id]
    const allowed = pool(i)
    if (Array.isArray(cards) && cards.length <= format.size &&
      cards.every(x => typeof x === 'string' && Object.hasOwn(allowed,x))) slots.value[id] = cards
  })
} catch { saved.value = false }

export function draft(index: number) {
  const d = pveDecks[index]!
  return slots.value[d.id] ?? d.cards
}
export function updateDraft(index: number, cards?: readonly string[]) {
  const next = {...slots.value}, id = pveDecks[index]!.id
  if (cards) next[id] = cards
  else delete next[id]
  slots.value = next
  try { localStorage.setItem(key,JSON.stringify(next)); saved.value = true }
  catch { saved.value = false }
}
export function playable(index: number) {
  return checkDeck({catalog:pool(index),owned:copies,format},draft(index)).valid
}
