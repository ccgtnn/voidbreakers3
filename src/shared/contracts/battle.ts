import type { CardId } from './cards.ts'
export type Side = 0 | 1
export type Slot = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type Row = 0 | 1
export type UnitId = number
export const SLOTS = [0,1,2,3,4,5,6,7] as const
export const ROWS = [[0,1,2,3],[4,5,6,7]] as const
export const other = (side: Side): Side => side === 0 ? 1 : 0
export const rowOf = (slot: Slot): Row => slot < 4 ? 0 : 1
// The rows are drawn top-to-bottom on both sides. Front faces the center.
export const frontRow = (side: Side): Row => side === 0 ? 0 : 1
export const columnOf = (slot: Slot): number => slot % 4
/** M06 experiment: same-column living front unit, if this slot is in the rear. */
export function coveringSlot(side:Side,slot:Slot,board:readonly ({health:number}|null)[]):Slot|undefined{
  const front=side===0?0:1
  if(rowOf(slot)===front)return
  const candidate=(front*4+columnOf(slot)) as Slot
  return (board[candidate]?.health??0)>0?candidate:undefined
}
export type HeroTarget = { readonly kind: 'hero'; readonly side: Side }
export type UnitTarget = { readonly kind: 'unit'; readonly side: Side; readonly slot: Slot; readonly uid: UnitId }
export type RowTarget = { readonly kind: 'row'; readonly side: Side; readonly row: Row }
export type CharacterTarget = HeroTarget | UnitTarget
export type Target = CharacterTarget | RowTarget
export interface BattleRules {
  readonly version: 'vb3-core-v1'
  readonly heroHealth: number
  readonly openingHand: number
  readonly maxMana: number
  readonly handLimit: number
  readonly cover?: boolean
}
export const DEFAULT_RULES: BattleRules = Object.freeze({version:'vb3-core-v1',heroHealth:24,openingHand:3,maxMana:10,handLimit:10})
export interface BattleSetup {
  readonly matchId: string
  readonly catalogVersion: string
  readonly decks: readonly [readonly CardId[], readonly CardId[]]
  readonly seed: number
  /** Side that starts without drawing. The other receives the Coin. Omit for legacy matches. */
  readonly coinOpeningFirst?: Side
  readonly shuffle?: boolean
  readonly rules?: Partial<Omit<BattleRules, 'version'>>
}
type CommandBase = { readonly side: Side; readonly revision: number }
export type Command = CommandBase & (
  | { readonly kind: 'play'; readonly handUid: number; readonly slot?: Slot; readonly target?: Target }
  | { readonly kind: 'attack'; readonly source: UnitTarget; readonly target: CharacterTarget }
  | { readonly kind: 'end' | 'concede' }
)
export interface CharacterView { readonly health: number; readonly maxHealth: number; readonly armor: number }
export interface UnitView extends CharacterView {
  readonly uid: UnitId
  readonly cardId: CardId
  readonly attack: number
  readonly canAttack: boolean
  readonly heroRestricted: boolean
  readonly frozenUntil: number
  readonly ward: boolean
  readonly marked: boolean
  /** Present only for units with Flurry; attacks spent in their current/last turn. */
  readonly charges?: number
  readonly flurry?: true
  readonly attacksUsed?: number
}
export interface HandCard { readonly uid: number; readonly cardId: CardId }
export interface FighterView extends CharacterView {
  readonly mana: number; readonly maxMana: number; readonly turns: number
  readonly handCount: number; readonly deckCount: number; readonly fatigue: number
  readonly board: readonly (UnitView | null)[]
}
export type Winner = Side | 'draw'
type EventBase = { readonly id: string; readonly revision: number; readonly index: number; readonly side: Side }
export type EventBody =
  | { readonly kind: 'draw'; readonly side: Side; readonly cardId?: CardId; readonly handUid?: number }
  | { readonly kind: 'burn'; readonly side: Side }
  | { readonly kind: 'play'; readonly side: Side; readonly cardId: CardId; readonly handUid: number; readonly slot?: Slot; readonly target?: Target }
  | { readonly kind: 'summon' | 'death'; readonly side: Side; readonly cardId: CardId; readonly target: UnitTarget }
  | { readonly kind: 'attack'; readonly side: Side; readonly source: UnitTarget; readonly target: CharacterTarget }
  | { readonly kind: 'armorSpent'; readonly side: Side; readonly target: HeroTarget; readonly amount: number; readonly before: CharacterView; readonly after: CharacterView }
  | { readonly kind: 'damage' | 'heal' | 'armor'; readonly side: Side; readonly source?: UnitTarget; readonly target: CharacterTarget; readonly amount: number; readonly before: CharacterView; readonly after: CharacterView }
  | { readonly kind: 'wardBreak' | 'ward' | 'freeze' | 'buff' | 'mark' | 'flurry'; readonly side: Side; readonly source?: UnitTarget; readonly target: UnitTarget; readonly before: UnitView; readonly after: UnitView }
  | { readonly kind: 'turn'; readonly side: Side; readonly turn: number; readonly mana: number }
  | { readonly kind: 'fatigue'; readonly side: Side; readonly amount: number }
  | { readonly kind: 'finish'; readonly side: Side; readonly winner: Winner; readonly reason: 'lethal' | 'concede' }
export type BattleEvent = EventBase & EventBody
export interface BattleView {
  readonly playedThisTurn: boolean
  readonly matchId: string; readonly catalogVersion: string; readonly rules: BattleRules
  readonly viewer: Side; readonly revision: number; readonly turn: number; readonly active: Side
  readonly winner: Winner | null
  readonly fighters: readonly [FighterView, FighterView]
  readonly hand: readonly HandCard[]
  readonly events: readonly BattleEvent[]
}
export type Rejection = 'finished' | 'stale_revision' | 'wrong_turn' | 'illegal_command' | 'resolution_limit' | 'invalid_catalog'
export const BATTLE_SCHEMA_VERSION = 1
