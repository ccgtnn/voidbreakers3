import type { BattleSetup, BattleView } from '../../shared/contracts/battle.ts'
import type { CardId } from '../../shared/contracts/cards.ts'
import type { Campaign } from './story.ts'

export interface CampaignDeck {
  readonly id: string
  readonly name: string
  readonly cards: readonly CardId[]
}

// Only the ordered prefix of completed chapters counts. No storage or rewards.
export type CampaignProgress = readonly string[]

export function completedCount(story: Campaign, progress: CampaignProgress): number {
  const next = story.chapters.findIndex((chapter, i) => progress[i] !== chapter.id)
  return next === -1 ? story.chapters.length : next
}

export function resolveScenario(story: Campaign, progress: CampaignProgress, scenarioId: string,
                                decks: readonly CampaignDeck[]) {
  const index = story.chapters.findIndex(c => c.scenario.id === scenarioId)
  const chapter = story.chapters[index]
  if (!chapter || index > completedCount(story, progress)) return
  const player = decks.find(d => d.id === chapter.scenario.player)
  const enemy = decks.find(d => d.id === chapter.scenario.enemy)
  if (!player || !enemy) return
  const lists: BattleSetup['decks'] = [player.cards, enemy.cards]
  return { chapter, index, player, enemy, decks: lists }
}

export interface CampaignAttempt {
  readonly scenarioId: string
  readonly matchId: string
}

export function applyBattleResult(story: Campaign, progress: CampaignProgress, attempt: CampaignAttempt,
                                  result: Pick<BattleView, 'matchId' | 'winner'>): CampaignProgress {
  const count = completedCount(story, progress)
  const next = story.chapters[count]
  if (!next || next.scenario.id !== attempt.scenarioId || !attempt.matchId.trim()
      || result.matchId !== attempt.matchId || result.winner !== 0) return progress
  return [...progress.slice(0, count), next.id]
}
