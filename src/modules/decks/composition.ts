import type { CardId, Catalog } from '../../shared/contracts/cards.ts'

export interface DeckFormat {
  readonly size: number
  readonly maxCopies: number
}

export interface DeckContext {
  readonly catalog: Catalog
  readonly format: DeckFormat
  readonly owned?: Readonly<Record<CardId, number>>
}

function countCards(cards: readonly CardId[]) {
  const counts = new Map<CardId, number>()
  for (const id of cards) counts.set(id, (counts.get(id) ?? 0) + 1)
  return counts
}

function positive(n: number) {
  return Number.isSafeInteger(n) && n > 0
}

function constraints({ format, owned }: DeckContext) {
  const issues: string[] = []
  if (!positive(format.size)) issues.push('Размер колоды должен быть целым числом больше нуля.')
  if (!positive(format.maxCopies)) issues.push('Лимит копий должен быть целым числом больше нуля.')
  if (!owned) issues.push('Только обзор. Нет данных о полученных картах.')
  return issues
}

export function ownedCopies(owned: NonNullable<DeckContext['owned']>, id: CardId) {
  if (!(id in owned) || !Object.hasOwn(owned, id)) return 0
  const n = owned[id]
  return n !== undefined && Number.isSafeInteger(n) && n >= 0 ? n : undefined
}

// Check one group, including malformed entries in a draft supplied by the caller.
function groupIssues({ catalog, format, owned }: DeckContext, id: CardId, count: number, adding = false) {
  const card = Object.hasOwn(catalog, id) ? catalog[id] : undefined
  if (!card) return ['Неизвестная карта «' + id + '».']
  if (card.kind === 'unit' && card.token) return ['Токен нельзя включить в колоду.']
  const issues: string[] = []
  if (positive(format.maxCopies) && count > format.maxCopies)
    issues.push(adding ? `Лимит копий исчерпан (${format.maxCopies}).` : `Лимит копий — ${format.maxCopies}, в колоде ${count}.`)
  if (owned) {
    const n = ownedCopies(owned, id)
    if (n === undefined)
      issues.push('Некорректное количество полученных копий.')
    else if (count > n)
      issues.push(adding ? (n ? `Все полученные копии в колоде (${n}).` : 'Карта ещё не получена.') : `Получено копий — ${n}, требуется ${count}.`)
  }
  return issues
}

export function checkDeck(context: DeckContext, cards: readonly CardId[]) {
  const { catalog, format } = context
  const counts = countCards(cards)
  const blocked = constraints(context)
  const issues = [...blocked]
  const difference = format.size - cards.length
  if (positive(format.size) && difference)
    issues.push((difference > 0 ? 'Осталось мест — ' : 'Лишних карт — ') + Math.abs(difference) + '.')
  for (const [id, count] of counts) {
    const label = Object.hasOwn(catalog, id) ? catalog[id]?.name : undefined
    for (const issue of groupIssues(context, id, count))
      issues.push(label ? label + ' — ' + issue : issue)
  }

  function additionIssue(id: CardId) {
    if (blocked.length) return blocked[0]
    const problem = groupIssues(context, id, (counts.get(id) ?? 0) + 1, true)[0]
    if (problem) return problem
    if (cards.length >= format.size) return 'В колоде нет свободных мест.'
  }

  function add(id: CardId): readonly CardId[] {
    return additionIssue(id) ? cards : [...cards, id]
  }

  function remove(id: CardId): readonly CardId[] {
    const at = cards.lastIndexOf(id)
    if (!context.owned || at < 0) return cards
    return [...cards.slice(0, at), ...cards.slice(at + 1)]
  }

  return { valid: !issues.length, issues, counts: counts as ReadonlyMap<CardId, number>, additionIssue, add, remove }
}
