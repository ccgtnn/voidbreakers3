// Shared, presentation-independent card definitions. Only implemented V0.2
// primitives appear in this version; additions require a new tested consumer.
export type CardId = string
export type FactionId = string
export type ArtId = string
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'
export type Aim = 'markedEnemyUnit' | 'fullHealthEnemyUnit' | 'enemyUnit' | 'enemyCharacter' | 'enemyRow' | 'allyUnit' | 'allyCharacter' | 'allyRow' | 'anyUnit' | 'anyCharacter'
export type EffectScope = 'chosen' | 'source' | 'ownHero' | 'enemyHero' | 'allyUnits' | 'otherBeasts' | 'enemyUnits' | 'enemyFrozenUnits' | 'chosenRow'
export type Effect =
  | { readonly kind: 'temporaryMana' }
  | { readonly kind: 'damage' | 'heal' | 'armor'; readonly scope: EffectScope; readonly amount: number }
  | { readonly kind: 'armorShot'; readonly scope: 'chosen' | 'chosenRow'; readonly amount: number; readonly cap: number }
  | { readonly kind: 'woundedDamage'; readonly scope: EffectScope; readonly amount: number; readonly woundedAmount: number }
  | { readonly kind: 'buffStats'; readonly scope: EffectScope; readonly attack: number; readonly health: number }
  | { readonly kind: 'freeze' | 'grantWard' | 'grantFlurry'; readonly scope: EffectScope }
  | { readonly kind: 'wardFormation'; readonly minPerRow: number; readonly attack: number; readonly health: number; readonly flurry: true }
  | { readonly kind: 'markEnemy'; readonly scope: 'chosen' }
  | { readonly kind: 'destroyMarked'; readonly scope: 'chosen'; readonly maxHeroDamage: number }
  | { readonly kind: 'draw'; readonly count: number }
  | { readonly kind: 'consumeTokens'; readonly cardId: CardId; readonly attack: number; readonly health: number }
  | { readonly kind: 'summon'; readonly cardId: CardId; readonly count: number }
  | { readonly kind: 'combo'; readonly bonus: Effect; readonly base?: Effect; readonly activeText: string }
  | { readonly kind: 'sequence'; readonly effects: readonly Effect[] }
export type Trigger = 'deploy' | 'death' | 'turnStart' | 'turnEnd' | 'enemyTurnEnd'
export interface Ability { readonly on: Trigger; readonly row?: 'front' | 'back'; readonly effect: Effect }
interface CardBase {
  readonly id: CardId
  readonly faction: FactionId
  readonly name: string
  readonly artId: ArtId
  readonly rarity: Rarity
  readonly cost: number
  readonly text: string
}
export interface UnitCard extends CardBase {
  readonly kind: 'unit'
  readonly attack: number
  readonly health: number
  readonly aim?: Aim
  readonly token?: true
  readonly beast?: true
  readonly onMarkedEnemyDeath?: 'drawOncePerTurn'
  /** Additional damage per target from spells aimed at an enemy row, while in the front row. */
  readonly legend?: 'heart'|'debt'|'keel'|'memory'|'mirror'|'fang'
  readonly frontRowSpellDamage?: number
  readonly onOwnTurnHeroLoss?: 'growSelf' | 'reflectLoss'
  readonly keywords?: readonly ('taunt' | 'ward' | 'rush' | 'charge' | 'healGrowth' | 'flurry')[]
  readonly abilities: readonly Ability[]
}
export interface SpellCard extends CardBase {
  readonly kind: 'spell'
  readonly aim?: Aim
  readonly effect: Effect
}
export type CardDefinition = UnitCard | SpellCard
export type Catalog = Readonly<Record<CardId, CardDefinition>>
export const CARD_SCHEMA_VERSION = 1
