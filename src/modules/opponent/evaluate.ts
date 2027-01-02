import { other, ROWS, rowOf } from '../../shared/contracts/battle.ts'
import type { BattleView, CharacterView, Command, UnitView } from '../../shared/contracts/battle.ts'
import type { CardDefinition, Catalog, Effect, UnitCard } from '../../shared/contracts/cards.ts'

type Play = Extract<Command, { kind: 'play' }>
export const durability = (v: CharacterView) => v.health + v.armor

// Scores are preferences, not combat results. Re-evaluate after each dispatch.
function body(card: UnitCard) {
  return 1.8 * card.attack + card.health + (card.keywords?.includes('ward') ? 2 : 0) + (card.keywords?.includes('flurry') ? card.attack : 0)
}

export function evaluate(view: BattleView, catalog: Catalog) {
  const own = view.viewer, enemy = other(own)
  const us = view.fighters[own], them = view.fighters[enemy]
  const pressure = them.board.reduce((sum, u) => sum + (u?.attack ?? 0), 0)
  const danger = pressure >= durability(us)
  const spaces = us.board.filter(u => !u).length
  const load = ROWS.map(row => row.reduce<number>((n, slot) => n + (us.board[slot]?.attack ?? 0), 0))

  function value(u: UnitView) {
    const card = catalog[u.cardId]
    const recurring = card?.kind === 'unit' && card.abilities.some(a => a.on === 'turnEnd' || a.on === 'turnStart')
    return 2 * u.attack + 0.7 * durability(u) + (recurring ? 3 : 0)
  }

  function harm(u: UnitView, amount: number) {
    if (!amount) return 0
    if (u.ward) return 1.5
    if (amount < durability(u)) return 0.55 * amount
    return value(u) + (danger ? u.attack : 0)
  }

  function trade(attacker: UnitView, victim: UnitView, needsGroup: boolean) {
    let gain = harm(victim, attacker.attack)
    // Give partial credit for setting up a kill with several smaller units.
    if (!victim.ward && needsGroup) {
      gain += value(victim) * attacker.attack / durability(victim)
    }
    const loss = attacker.ward ? 0 : victim.attack >= durability(attacker)
      ? value(attacker) : victim.attack * 0.45
    // Spend the smallest sufficient attack first, especially against a ward.
    const excess = Math.max(0, attacker.attack - (victim.ward ? 1 : durability(victim)))
    return gain - loss - 0.2 * excess + (attacker.heroRestricted ? 0.5 : 0)
  }

  function play(a: Play, card: CardDefinition) {
    const target = a.target
    let summonValue: number | undefined
    let slots = card.kind === 'unit' ? 1 : 0
    function effect(e: Effect): number {
      if (e.kind === 'wardFormation') return 0 // turnStart only; no deployment effect
      if (e.kind === 'temporaryMana') {
        return view.hand.some(h => catalog[h.cardId]?.cost === us.mana + 1) ? 2 : 0
      }
      if (e.kind === 'combo') return view.playedThisTurn ? effect(e.bonus) : e.base ? effect(e.base) : 0
      if (e.kind === 'consumeTokens') {
        return us.board.reduce((sum,u) => u?.cardId === e.cardId
          ? sum + 2 * e.attack + e.health - value(u) : sum, 0)
      }
      if (e.kind === 'armorShot') {
        const spent = Math.min(us.armor, e.cap)
        return effect({ kind:'damage', scope:e.scope, amount:e.amount + spent }) - spent
      }
      if (e.kind === 'sequence') return e.effects.reduce((n, part) => n + effect(part), 0)
      if (e.kind === 'summon') {
        const token = catalog[e.cardId]
        if (token?.kind !== 'unit') return 0
        const count = Math.min(spaces - slots, e.count)
        slots += count
        const value = body(token)
        if (card.kind === 'spell' && card.effect === e) summonValue = value
        return count * value
      }
      if (e.kind === 'draw') {
        const room = view.rules.handLimit - view.hand.length + 1
        return 3 * Math.min(e.count, room, us.deckCount) - 4 * Math.max(0, e.count - us.deckCount)
      }
      const score = (v: CharacterView | UnitView, friendly: boolean) => {
        const unit = 'attack' in v ? v : undefined
        const sign = friendly ? 1 : -1
        switch (e.kind) {
          case 'damage': case 'woundedDamage': {
            const amount = e.kind === 'woundedDamage' && v.health < v.maxHealth ? e.woundedAmount : e.amount
            return -sign * (unit ? harm(unit, amount) : amount * (friendly ? 2 : 0.5))
          }
          case 'markEnemy': return unit && !unit.marked ? -sign * 2 : 0
          case 'destroyMarked': return unit?.marked ? -sign * (value(unit) + Math.min(unit.attack, e.maxHeroDamage)) : 0
          case 'heal': return sign * Math.min(e.amount, v.maxHealth - v.health) * (unit ? 1.6 : danger ? 3 : 0.65)
          case 'armor': return sign * e.amount * (danger && !unit ? 2 : 0.7)
          case 'freeze': return unit && !unit.frozenUntil ? -sign * unit.attack * 1.5 : 0
          case 'grantWard': return unit && !unit.ward ? sign * (2 + unit.attack) : 0
          case 'grantFlurry': return unit && !unit.flurry ? sign * unit.attack * (unit.frozenUntil ? 0.8 : 1.5) : 0
          case 'buffStats': return sign * (e.attack * (unit?.canAttack ? 3 : 2) + e.health)
        }
      }
      switch (e.scope) {
        case 'ownHero': return score(us, true)
        case 'enemyHero': return score(them, false)
        case 'chosen': {
          if (!target || target.kind === 'row') return 0
          const f = view.fighters[target.side]
          const v = target.kind === 'hero' ? f : f.board[target.slot]
          return v ? score(v, target.side === own) : 0
        }
        case 'source': return e.kind === 'buffStats' ? 2 * e.attack + e.health : e.kind === 'grantWard' ? 2 : e.kind === 'grantFlurry' && card.kind === 'unit' && !card.keywords?.includes('flurry') ? card.attack : 0
        case 'otherBeasts':
          return us.board.reduce((sum,u) => {
            const ally = u && catalog[u.cardId]
            return u && ally?.kind === 'unit' && ally.beast ? sum + score(u, true) : sum
          }, 0)
        case 'enemyFrozenUnits': return them.board.reduce((n,u)=>n+(u?.frozenUntil?score(u,false):0),0)
        case 'chosenRow': case 'allyUnits': case 'enemyUnits': {
          const row = e.scope === 'chosenRow' && target?.kind === 'row' ? target : undefined
          const side = row?.side ?? (e.scope === 'allyUnits' ? own : enemy)
          return view.fighters[side].board.reduce((sum, u, slot) =>
            u && (!row || ROWS[row.row].some(s => s === slot)) ? sum + score(u, side === own) : sum, 0)
        }
      }
    }

    // A spell should earn its card. Keep a small ping for a trade or lethal.
    if (card.kind === 'spell') {
      const score = effect(card.effect) - 1.6
      return { score, slots, summonValue }
    }
    let score = body(card) - 1
    if (card.keywords?.includes('taunt')) score += danger ? 9 : 1
    if (card.keywords?.includes('rush') || card.keywords?.includes('charge')) score += 1
    for (const ability of card.abilities) {
      score += ability.on === 'deploy' ? effect(ability.effect) : ability.on === 'death' ? 1 : 2
    }
    // Spread attack across rows as a tie-breaker against row effects.
    if (a.slot !== undefined) score -= Math.min(0.05, load[rowOf(a.slot)]! * 0.001)
    return { score, slots }
  }

  return { trade, play, spaces }
}
