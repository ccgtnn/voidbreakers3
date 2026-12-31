import type { CardDefinition } from '../../shared/contracts/cards.ts'
import { costBucket } from './mana.ts'
import { ownedCopies, type checkDeck, type DeckContext } from './composition.ts'

export const filters = { all: 'Все', owned: 'В наличии', addable: 'Можно добавить' }
export type Availability = keyof typeof filters
export type CardFilters = { cost?: number; kind?: CardDefinition['kind'] }
const normalize = (s: string) => s.toLowerCase().trim().replaceAll('ё', 'е')

export function pickCards({ catalog, owned }: DeckContext, result: ReturnType<typeof checkDeck>,
  query: string, filter: Availability, { cost, kind }: CardFilters = {}) {
  const q = normalize(query)
  return Object.values(catalog)
    .filter(c => {
      if (c.kind === 'unit' && c.token) return false
      if (kind && c.kind !== kind) return false
      if (cost !== undefined && costBucket(c.cost) !== cost) return false
      return !q || normalize([c.name, c.id, c.text].join(' ')).includes(q)
    })
    .map(card => ({
      card,
      count: result.counts.get(card.id) ?? 0,
      copies: owned && ownedCopies(owned, card.id),
      issue: result.additionIssue(card.id),
    }))
    .filter(row => !owned || filter === 'all' || (filter === 'owned' ? !!row.copies : !row.issue))
    .sort((a,b) => a.card.cost - b.card.cost || a.card.name.localeCompare(b.card.name, 'ru'))
}
