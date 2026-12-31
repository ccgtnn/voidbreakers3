import type { ArtId, CardDefinition } from '../../../../shared/contracts/cards.ts'

// Keep VB2's faction key ("college") and release IDs, including reinforcement 005.
export const collegium: readonly CardDefinition[] = [
  {
    id: 'VB2-041', faction: 'college', name: 'Магический разряд', artId: 'vb2-041',
    rarity: 'common', cost: 2, text: 'Нанесите 3 урона любой цели.',
    kind: 'spell', aim: 'anyCharacter',
    effect: { kind: 'damage', scope: 'chosen', amount: 3 },
  },
  {
    id: 'VB2-042', faction: 'college', name: 'Огненная сфера', artId: 'vb2-042',
    rarity: 'common', cost: 4, text: 'Нанесите 6 урона любой цели.',
    kind: 'spell', aim: 'anyCharacter',
    effect: { kind: 'damage', scope: 'chosen', amount: 6 },
  },
  {
    id: 'VB2-205', faction: 'college', name: 'Ледяной фамильяр', artId: 'vb2-r1-005',
    rarity: 'common', cost: 3, text: 'При выходе заморозьте вражеское существо.',
    kind: 'unit', attack: 3, health: 3, aim: 'enemyUnit',
    abilities: [{ on: 'deploy', effect: { kind: 'freeze', scope: 'chosen' } }],
  },
]

export const collegiumArt: Readonly<Record<ArtId, string>> = Object.freeze({
  'vb2-041': new URL('./art/vb2-041.webp', import.meta.url).href,
  'vb2-042': new URL('./art/vb2-042.webp', import.meta.url).href,
  'vb2-r1-005': new URL('./art/vb2-r1-005.webp', import.meta.url).href,
})

export function collegiumArtUrl(id: ArtId): string | undefined {
  return Object.hasOwn(collegiumArt, id) ? collegiumArt[id] : undefined
}
