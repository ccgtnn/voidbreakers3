import { other } from '../../shared/contracts/battle.ts'
import type { BattleView, Command, Target } from '../../shared/contracts/battle.ts'
import type { Catalog } from '../../shared/contracts/cards.ts'
import { durability, evaluate } from './evaluate.ts'

type Attack = Extract<Command, { kind: 'attack' }>
interface Choice { action: Command; score: number; cost: number; slots?: number; summonValue?: number }
interface Burn extends Choice { woundedAmount?: number }

function prefer(best: Choice | undefined, next: Choice) {
  return !best || next.score > best.score ? next : best
}

// Fast path for independent card values and direct hero damage.
// Keep only the first move of a high-value affordable set. No simulated state.
function plan(options: readonly Choice[], mana: number, spaces?: number) {
  // One row per slot budget only if the options compete for board space.
  const limited = spaces !== undefined && options.reduce((n, item) => n + (item.slots ?? 0), 0) > spaces
  const capacity = limited ? spaces : 0
  const width = mana + 1
  const totals = Array<number>((capacity + 1) * width).fill(0)
  const first: (Choice | undefined)[] = []
  for (const item of options) {
    const slots = limited ? item.slots ?? 0 : 0
    // Descend both budgets so even a free card is used at most once.
    for (let s = capacity; s >= slots; --s) {
      for (let m = mana; m >= item.cost; --m) {
        const at = s * width + m
        const rest = at - slots * width - item.cost
        const total = totals[rest]! + item.score
        if (total > totals[at]!) {
          totals[at] = total
          first[at] = prefer(first[rest], item)
        }
      }
    }
  }
  const full = totals.length - 1
  return { total: totals[full]!, first: first[full] }
}

// A pure summon can fill the remaining spaces after other plays. Reserve
// its full mana cost and count only the tokens that still fit. Never issue a
// reduced summon command: only the engine decides how many tokens appear.
function independentPlay(options: Choice[], mana: number, spaces: number) {
  let { total, first } = plan(options, mana, spaces)
  for (const spell of options) {
    const count = spell.slots ?? 0
    if (!spell.summonValue || count < 2 || spell.cost > mana) continue
    const others = options.filter(item => item !== spell)
    const demand = others.reduce((n, item) => n + (item.slots ?? 0), 0)
    for (let keep = Math.max(1, spaces - demand); keep < count; keep++) {
      const partial = spell.score - (count - keep) * spell.summonValue
      if (partial <= 0) continue
      const before = plan(others, mana - spell.cost, spaces - keep)
      if (before.first && before.total + partial > total) {
        total = before.total + partial
        first = before.first
      }
    }
  }
  return first
}

// Each hand UID has one best placement per removable enemy, plus a possible
// non-removal option. A slot bit identifies one checked UID in this projection.
type Plays = Map<number, Map<number, Choice>>
const MAX_PLANS = 64

function planPlays(plays: Plays, mana: number, spaces: number) {
  const preferred: Choice[] = []
  let claimed = 0, conflict = false
  for (const options of plays.values()) {
    let best: Choice | undefined, target = 0
    for (const [mask, option] of options) {
      if (!best || option.score > best.score) {
        best = option
        target = mask
      }
    }
    if (claimed & target) conflict = true
    claimed |= target
    if (best) preferred.push(best)
  }
  if (!conflict) return independentPlay(preferred, mana, spaces)

  // Only contested kills need a target budget. Keep alternatives so two
  // copies can still remove two units. Nonlethal hits reserve no target.
  type Bundle = { mana: number; slots: number; kills: number; score: number; first?: Choice }
  let best: Bundle = { mana: 0, slots: 0, kills: 0, score: 0 }
  let plans = new Map([[0, best]])
  let remaining = plays.size
  for (const options of plays.values()) {
    const next = new Map(plans)
    for (const prev of plans.values()) {
      for (const [mask, item] of options) {
        if (prev.kills & mask) continue
        const cost = prev.mana + item.cost, slots = prev.slots + (item.slots ?? 0)
        if (cost > mana || slots > spaces) continue
        const kills = prev.kills | mask, score = prev.score + item.score
        const key = (kills * (spaces + 1) + slots) * (mana + 1) + cost
        if ((next.get(key)?.score ?? 0) >= score) continue
        const bundle = { mana: cost, slots, kills, score, first: prefer(prev.first, item) }
        next.set(key, bundle)
        if (score > best.score) best = bundle
      }
    }
    if (--remaining === 0) break
    if (next.size <= MAX_PLANS) {
      plans = next
      continue
    }
    // Bound the next layer, not the set of legal targets. Always keep the
    // zero-resource plan so a late card can still use every target and all mana.
    plans = new Map([[0, next.get(0)!]])
    next.delete(0)
    const ranked = [...next].sort(([, a], [, b]) =>
      b.score - a.score || a.mana - b.mana || a.slots - b.slots)
    for (const [key, bundle] of ranked) {
      plans.set(key, bundle)
      if (plans.size === MAX_PLANS) break
    }
  }
  return best.first
}

export function chooseOpponent(view: BattleView, actions: readonly Command[], catalog: Catalog): Command | undefined {
  const own = view.viewer, enemy = other(own)
  if (view.winner !== null || view.active !== own) return undefined
  const us = view.fighters[own], them = view.fighters[enemy]
  const rank = evaluate(view, catalog)
  const hand = new Map(view.hand.map(h => [h.uid, catalog[h.cardId]]))
  const plays: Plays = new Map(), burn = new Map<number, Burn>()
  const face = new Map<number, Choice>()
  const attacks = new Map<number, Map<number, Attack>>()
  let removal: Extract<Command, { kind: 'play' }> | undefined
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
        face.set(u.uid, { action: a, score: u.attack * (u.flurry ? 2 - (u.attacksUsed ?? 0) : 1), cost: 0 })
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
    let mask = 0
    if (a.target?.kind === 'unit' && a.target.side === enemy &&
        (direct?.kind === 'damage' || direct?.kind === 'woundedDamage') && direct.scope === 'chosen') {
      const victim = them.board[a.target.slot]!
      const def = catalog[victim.cardId]
      const amount = direct.kind === 'woundedDamage' && victim.health < victim.maxHealth
        ? direct.woundedAmount : direct.amount
      if (!victim.ward && amount >= durability(victim)) {
        mask = 1 << a.target.slot
        if (!removal && card.kind === 'spell' && def?.kind === 'unit' &&
            def.keywords?.includes('taunt') && !def.abilities.some(b => b.on === 'death')) removal = a
      }
    }
    const rating = rank.play(a, card)
    if (rating.score <= 0) continue
    if (!plays.has(a.handUid)) plays.set(a.handUid, new Map())
    const options = plays.get(a.handUid)!
    options.set(mask, prefer(options.get(mask), { action: a, cost, ...rating }))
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

  // Prefer removing one blocker only when the ready attackers alone suffice.
  // Return the supplied spell. The next decision still requires fresh legal attacks.
  if (removal?.target?.kind === 'unit' && attacks.size === 1 && !face.size) {
    const slot = removal.target.slot
    const hits = attacks.get(slot)
    if (hits && them.board.every((u, i) => {
      if (!u || i === slot) return true
      const def = catalog[u.cardId]
      return def?.kind === 'unit' && !def.keywords?.includes('taunt')
    })) {
      let ready = 0
      for (const hit of hits.values()) {
        const u = us.board[hit.source.slot]!
        if (u.canAttack && !u.heroRestricted) ready += u.attack
      }
      if (ready >= durability(them)) return removal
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
  const play = planPlays(plays, us.mana, rank.spaces)
  if (trade && trade.score > 0 && trade.score >= (play?.score ?? 0)) return trade.action
  return play?.action ?? attack?.action ?? end
}
