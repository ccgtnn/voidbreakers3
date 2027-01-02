import type { CardDefinition, CardId, Catalog, Rarity } from '../../shared/contracts/cards.ts'

export interface Filters {
  query: string
  kind: '' | 'unit' | 'spell' | 'token'
  faction: string
  rarity: Rarity | ''
  cost: number | ''
  received: boolean
}

export const defaultFilters: Filters = {
  query: '', kind: '', faction: '', rarity: '', cost: '', received: false,
}

export const rarities = {
  common: 'Обычная', rare: 'Редкая', epic: 'Эпическая', legendary: 'Легендарная',
}

export function factionName(id: string) {
  if (id === 'sun') return 'Орден Солнца'
  if (id === 'growth') return 'Поросль'
  if (id === 'arcanum') return 'Арканум'
  if (id === 'mirage') return 'Мираж'
  if (id === 'cult') return 'Культ Бездны'
  if (id === 'flawless') return 'Безупречные'
  if (id === 'neutral') return 'Нейтральные'
  if (id === 'college') return 'Коллегия стихий'
  if (id === 'legions') return 'Вольные легионы'
  return id
}

export function cardType(card: CardDefinition) {
  return card.kind === 'unit' && card.token ? 'token' : card.kind
}

export function receivedCopies(owned: Readonly<Record<CardId, number>> | undefined, id: CardId) {
  if (!owned) return undefined
  const n = Object.hasOwn(owned, id) ? owned[id] : 0
  return n !== undefined && Number.isSafeInteger(n) && n >= 0 ? n : undefined
}

const normalize = (s: string) => s.toLowerCase().replaceAll('ё', 'е').trim()

export function filterCatalog(catalog: Catalog, filters: Filters, owned?: Readonly<Record<CardId, number>>) {
  const query = normalize(filters.query)
  return Object.values(catalog).filter(card => {
    if (filters.kind && cardType(card) !== filters.kind) return false
    if (filters.faction && filters.faction !== card.faction) return false
    if (filters.rarity && filters.rarity !== card.rarity) return false
    if (filters.cost !== '' && filters.cost !== card.cost) return false
    if (owned && filters.received && (cardType(card) === 'token' || !receivedCopies(owned, card.id))) return false
    return !query || normalize([card.name, card.text, card.id].join(' ')).includes(query)
  }).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'ru'))
}
