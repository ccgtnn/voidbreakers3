import { ownedCopies, type checkDeck, type DeckContext } from './composition.ts'

export const filters = { all: 'Все', owned: 'В наличии', addable: 'Можно добавить' }
export type Availability = keyof typeof filters
const normalize = (s: string) => s.toLowerCase().trim().replaceAll('ё', 'е')

export function pickCards({ catalog, owned }: DeckContext, result: ReturnType<typeof checkDeck>,
  query: string, filter: Availability) {
  const q = normalize(query)
  return Object.values(catalog)
    .filter(c => !(c.kind === 'unit' && c.token) && normalize([c.name, c.id, c.text].join(' ')).includes(q))
    .map(card => ({
      card,
      count: result.counts.get(card.id) ?? 0,
      copies: owned && ownedCopies(owned, card.id),
      issue: result.additionIssue(card.id),
    }))
    .filter(row => !owned || filter === 'all' || (filter === 'owned' ? !!row.copies : !row.issue))
    .sort((a,b) => a.card.cost - b.card.cost || a.card.name.localeCompare(b.card.name, 'ru'))
}
