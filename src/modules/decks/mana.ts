import type { CardId, Catalog } from '../../shared/contracts/cards.ts'

// Display buckets only. Keep invalid deck entries visible without changing legality.
const lastCost = 7
export function manaCurve(catalog: Catalog, cards: readonly CardId[]) {
  const buckets = Array.from({ length: lastCost + 1 }, (_, cost) => ({
    label: cost === lastCost ? cost + '+' : String(cost),
    count: 0,
  }))
  let unknown = 0
  for (const id of cards) {
    const card = Object.hasOwn(catalog, id) ? catalog[id] : undefined
    if (!card) {
      unknown++
      continue
    }
    buckets[Math.min(card.cost, lastCost)]!.count++
  }
  const peak = Math.max(1, ...buckets.map(bucket => bucket.count))
  return { buckets, peak, unknown, total: cards.length }
}
