import type { BattleEvent, BattleView, Target } from '../../shared/contracts/battle.ts'
import type { Catalog } from '../../shared/contracts/cards.ts'
import { targetKey } from './eventFeedback.ts'
import { planFeedback } from './fx/plan.ts'

// Leave room for three staggered 800 ms labels after contact. Particle
// lifetimes do not hold the next command or block player input.
export function opponentDelay(events: readonly BattleEvent[], reduced: boolean) {
  if (reduced) return 35
  if (!events.some(e => e.kind === 'play' || e.kind === 'attack')) return 360
  const plan=planFeedback(events)
  if(plan.cues[0]?.kind==='coin')return plan.duration
  return 960 + Math.max(0, ...plan.delays.values())
}

export function describeAction(view: BattleView, before: BattleView | undefined, catalog: Catalog) {
  const action = view.events.find(e => e.kind === 'play' || e.kind === 'attack')
  if (!action || action.side !== 1) return
  function label(t: Target) {
    if (t.kind === 'hero') return t.side ? 'Их герой' : 'Ваш герой'
    if (t.kind === 'row') return 'Ряд ' + (t.row + 1)
    const unit = before?.fighters[t.side].board[t.slot]
    return unit?.uid === t.uid ? catalog[unit.cardId]?.name : 'Отряд ' + (t.slot + 1)
  }
  const play = action.kind === 'play'
  const source = play ? (action.slot === undefined ? 'hero:1' : '1:' + action.slot) : targetKey(action.source)
  const title = play ? catalog[action.cardId]?.name : label(action.source)
  const target = action.target && targetKey(action.target)
  const line = title + (action.target ? ' → ' + label(action.target) : '')
  return { source, target, line, play }
}

export function turnSummary(events: readonly BattleEvent[], catalog: Catalog) {
  const cards: string[] = []
  const sides = [0, 1].map(side => {
    let health = 0, armor = 0, deaths = 0
    for (const e of events) {
      if (e.kind === 'play' && e.side === 1 && side === 1) cards.push(catalog[e.cardId]?.name ?? e.cardId)
      if (!('target' in e) || e.target?.side !== side) continue
      if (e.kind === 'death') deaths++
      if (e.kind === 'damage' || e.kind === 'heal' || e.kind === 'armor' || e.kind === 'armorSpent') {
        health += Math.max(0, e.after.health) - e.before.health
        armor += e.after.armor - e.before.armor
      }
    }
    const signed = (n: number) => n > 0 ? '+' + n : String(n)
    const changes = [health && signed(health) + ' ОЗ', armor && signed(armor) + ' брони',
      deaths && 'потери ' + deaths].filter(Boolean)
    return changes.length ? (side ? 'Враг ' : 'Вы ') + changes.join(', ') : ''
  })
  return { cards: cards.join(', '), changes: sides.filter(Boolean).join(' · ') }
}
