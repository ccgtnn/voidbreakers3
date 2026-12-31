import { other } from '../../shared/contracts/battle.ts'
import type { BattleView, Command, Target } from '../../shared/contracts/battle.ts'
import type { Catalog } from '../../shared/contracts/cards.ts'
import { durability, evaluate } from './evaluate.ts'

type Attack = Extract<Command, { kind: 'attack' }>
interface Choice { action: Command; score: number; cost: number }
interface Burn extends Choice { woundedAmount?: number }

function prefer(best: Choice | undefined, next: Choice) {
  return !best || next.score > best.score ? next : best
}

// One option per hand UID, even when the engine offers many targets and slots.
// Keep only the first move of a high-value affordable set. No simulated state.
function plan(options: Iterable<Choice>, mana: number) {
  const totals = Array<number>(mana + 1).fill(0)
  const first: (Choice | undefined)[] = []
  for (const item of options) {
    for (let m = mana; m >= item.cost; --m) {
      const rest = m - item.cost
      const total = totals[rest]! + item.score
      if (total > totals[m]!) {
        totals[m] = total
        first[m] = prefer(first[rest], item)
      }
    }
  }
  return { total: totals[mana]!, first: first[mana] }
}

export function chooseOpponent(view: BattleView, actions: readonly Command[], catalog: Catalog): Command | undefined {
  const own = view.viewer, enemy = other(own)
  if (view.winner !== null || view.active !== own) return undefined
  const us = view.fighters[own], them = view.fighters[enemy]
  const rank = evaluate(view, catalog)
  const hand = new Map(view.hand.map(h => [h.uid, catalog[h.cardId]]))
  const plays = new Map<number, Choice>(), burn = new Map<number, Burn>()
  const face = new Map<number, Choice>()
  const attacks = new Map<number, Map<number, Attack>>()
  let end: Command | undefined, trade: Choice | undefined
  const current = (t: Target) => t.kind !== 'unit' || view.fighters[t.side].board[t.slot]?.uid === t.uid

  for (const a of actions) {
    if (a.revision !== view.revision || a.side !== own || a.kind === 'concede') continue
    if (a.kind === 'end') end = a
    if (a.kind === 'attack') {
      if (a.source.side !== own || a.target.side !== enemy || !current(a.source) || !current(a.target)) continue
      const u = us.board[a.source.slot]!
      if (a.target.kind === 'hero') {
        if (u.attack >= durability(them)) return a
        face.set(u.uid, { action: a, score: u.attack, cost: 0 })
      } else {
        const slot = a.target.slot
        if (!attacks.has(slot)) attacks.set(slot, new Map())
        attacks.get(slot)!.set(u.uid, a)
      }
    }
    if (a.kind !== 'play') continue
    const card = hand.get(a.handUid)
    if (!card || (a.target && !current(a.target))) continue
    const cost = card.cost
    const direct = card.kind === 'spell' ? card.effect :
      card.abilities.find(b => b.on === 'deploy')?.effect
    if ((direct?.kind === 'damage' || direct?.kind === 'woundedDamage') &&
        (direct.scope === 'enemyHero' || (direct.scope === 'chosen' && a.target?.kind === 'hero' && a.target.side === enemy))) {
      const damage = direct.kind === 'woundedDamage' && them.health < them.maxHealth ? direct.woundedAmount : direct.amount
      if (damage >= durability(them)) return a
      if (card.kind === 'spell') {
        const woundedAmount = direct.kind === 'woundedDamage' ? direct.woundedAmount : undefined
        burn.set(a.handUid, { action: a, score: damage, cost, woundedAmount })
      }
    }
    const score = rank.play(a, card)
    if (score > 0) plays.set(a.handUid, prefer(plays.get(a.handUid), { action: a, score, cost }))
  }

  // Only count attacks explicitly offered against the hero. No inference of
  // taunt, rush or other targeting rules. A new projection follows every hit.
  let damage = 0, attack: Choice | undefined
  for (const hit of face.values()) {
    damage += hit.score
    attack = prefer(attack, hit)
  }
  const remaining = durability(them) - damage
  if (remaining <= 0) return attack?.action
  if (burn.size) {
    const spells = [...burn.values()]
    const boosted = spells.map(s => ({ ...s, score: s.woundedAmount ?? s.score }))
    const wounded = them.health < them.maxHealth || damage > them.armor
    const burst = plan(wounded ? boosted : spells, us.mana)
    if (burst.total >= remaining) return attack?.action ?? burst.first?.action

    // A first spell can enable a wound bonus on a different card. Try at
    // most one opener per hand UID, excluding its cost and card from the rest.
    if (!wounded && spells.some(s => s.woundedAmount !== undefined)) {
      for (const [i, opener] of spells.entries()) {
        if (damage + opener.score <= them.armor) continue
        const rest = plan(boosted.filter((_, j) => j !== i), us.mana - opener.cost)
        if (opener.score + rest.total >= remaining) return attack?.action ?? opener.action
      }
    }
  }

  for (const [slot, hits] of attacks) {
    const victim = them.board[slot]!
    let available = 0, strongest = 0
    for (const hit of hits.values()) {
      const power = us.board[hit.source.slot]!.attack
      available += power
      strongest = Math.max(strongest, power)
    }
    const needsGroup = strongest < durability(victim) && available >= durability(victim)
    for (const hit of hits.values()) {
      const u = us.board[hit.source.slot]!
      trade = prefer(trade, { action: hit, score: rank.trade(u, victim, needsGroup), cost: 0 })
    }
  }
  const play = plan(plays.values(), us.mana).first
  if (trade && trade.score > 0 && trade.score >= (play?.score ?? 0)) return trade.action
  return play?.action ?? attack?.action ?? end
}
