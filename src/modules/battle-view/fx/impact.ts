import type { BattleView, FighterView, Side } from '../../../shared/contracts/battle.ts'
import type { FxPlan } from './plan.ts'

type Fighters = BattleView['fighters']
export interface Display { fighters: Fighters; pending: boolean; landed: boolean }

// Only the public before/after projections and reported damage are used.
// Keep a dying token at its original slot until the canvas takes its portrait.
function stage(before: Fighters, view: BattleView, landed: boolean): Fighters {
  function fighter(side: Side): FighterView {
    const next = view.fighters[side], old = before[side]
    const board = next.board.map((unit, slot) => {
      const prev = old.board[slot]
      if (!prev || (unit && unit.uid !== prev.uid)) return unit
      if (!landed) return prev
      if (unit) return unit
      let dying = prev
      for (const e of view.events) {
        if (e.kind === 'damage' && e.target.kind === 'unit' && e.target.side === side
            && e.target.slot === slot && e.target.uid === prev.uid) dying = {...prev, ...e.after}
      }
      return dying
    })
    return {...next, board, health: landed ? next.health : old.health, armor: landed ? next.armor : old.armor}
  }
  return [fighter(0), fighter(1)]
}

export function presentImpact(before: BattleView | undefined, view: BattleView, plan: FxPlan,
                              reduced: boolean, publish: (frame: Display) => void) {
  const source = before?.matchId === view.matchId && before.revision + 1 === view.revision
    && !reduced ? before.fighters : undefined
  const death = plan.cues.find(c => c.kind === 'death')?.start ?? plan.contact
  let phase = -1
  function tick(elapsed: number) {
    const step = !source || elapsed >= death ? 2 : elapsed >= plan.contact ? 1 : 0
    if (step <= phase) return
    phase = step
    publish({ fighters: step === 2 ? view.fighters : stage(source!, view, step === 1),
      pending: step !== 2, landed: step !== 0 })
  }
  tick(0)
  return {tick, cancel() { phase = 2 }}
}
