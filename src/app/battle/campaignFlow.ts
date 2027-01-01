import type { createCampaignMatches } from './campaignMatch.ts'
import type { BattleView } from '../../shared/contracts/battle.ts'

type Matches = ReturnType<typeof createCampaignMatches>
export type CampaignFight = NonNullable<ReturnType<Matches['begin']>>

// The result dialog stays mounted after the adapter consumes the attempt.
// Keep its identity until exactly one return or rematch takes ownership.
export function createCampaignFlow(matches: Matches) {
  let shown: { fight: CampaignFight, scenarioId: string, settled: boolean } | undefined
  let returning: string | undefined

  function begin(scenarioId: string, seed: number) {
    if (shown) return
    const fight = matches.begin(scenarioId, seed)
    if (fight) shown = { fight, scenarioId, settled: false }
    return fight
  }

  return {
    begin,
    get initialScenarioId() { return returning },
    finish(view: Pick<BattleView, 'matchId' | 'winner'>) {
      if (!shown || shown.fight.setup.matchId !== view.matchId || shown.settled) return false
      shown.settled = matches.finish(view)
      return shown.settled
    },
    leave(matchId: string, fromResult = false) {
      if (!shown || shown.fight.setup.matchId !== matchId) return false
      if (fromResult && !shown.settled) return false
      if (!shown.settled) matches.leave(matchId)
      returning = shown.scenarioId
      shown = undefined
      return true
    },
    restart(matchId: string, seed: number) {
      if (!shown?.settled || shown.fight.setup.matchId !== matchId) return
      const next = matches.begin(shown.scenarioId, seed)
      if (next) shown = { ...shown, fight: next, settled: false }
      return next
    },
  }
}
