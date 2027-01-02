import type { Campaign, CampaignAttempt, CampaignDeck, CampaignProgress } from '../../modules/campaign/index.ts'
import type { BattleSetup, BattleView } from '../../shared/contracts/battle.ts'

type CampaignApi = Pick<typeof import('../../modules/campaign/index.ts'), 'resolveScenario' | 'applyBattleResult'>

// One owner per story, retained across screen mounts. The host passes the lazy
// campaign module and the same catalog version it uses for startBattle.
export function createCampaignMatches(api: CampaignApi, story: Campaign, initial: CampaignProgress,
                                      decks: readonly CampaignDeck[], catalogVersion: string) {
  // Also available on a phone using a local HTTP development server.
  const session = crypto.getRandomValues(new Uint32Array(4)).join('-')
  let sequence = 0
  let progress: CampaignProgress = Object.freeze([...initial])
  let active: CampaignAttempt | undefined

  return {
    get progress() { return progress },

    // A retry is allowed only after finish or an explicit leave.
    begin(scenarioId: string, seed: number) {
      if (active) return
      const scenario = api.resolveScenario(story, progress, scenarioId, decks)
      if (!scenario || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return
      const matchId = session + '-' + ++sequence
      const setup: BattleSetup = { matchId, seed, catalogVersion, decks: scenario.decks }
      active = { scenarioId, matchId }
      return { setup, player: scenario.player, enemy: scenario.enemy }
    },

    leave(matchId: string) {
      if (active?.matchId === matchId) active = undefined
    },

    // Consume all terminal outcomes, including defeats, draws and replays.
    finish(view: Pick<BattleView, 'matchId' | 'winner'>) {
      if (!active || active.matchId !== view.matchId || view.winner === null) return false
      progress = Object.freeze(api.applyBattleResult(story, progress, active, view))
      active = undefined
      return true
    },
  }
}
