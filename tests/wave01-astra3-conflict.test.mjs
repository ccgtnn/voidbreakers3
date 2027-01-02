import test from 'node:test'
import assert from 'node:assert/strict'
import { createCatalog } from '../src/shared/contracts/catalog.ts'
import { startBattle, getLegalActions, dispatch, project, validate } from '../src/modules/battle/index.ts'
import { chooseOpponent } from '../src/modules/opponent/index.ts'

const base = (id, cost) => ({ id, cost, name:id, artId:id, text:'', rarity:'common', faction:'fixture' })
const hit = { kind:'damage', scope:'chosen', amount:1 }
const cards = Array.from({length:10}, (_, i) => ({
  ...base('hit'+i, i%3), aim:'enemyUnit',
  ...(i < 5 ? {kind:'spell', effect:hit} : {
    kind:'unit', attack:2, health:2, abilities:[{on:'deploy', effect:hit}]
  })
}))
const foe = {...base('foe', 0), kind:'unit', attack:4, health:1, abilities:[]}
const alternative = (id, attack) => ({ ...base(id, 10), kind:'unit', attack, health:8, abilities:[] })
const catalog = createCatalog([...cards, foe, alternative('medium', 8), alternative('strong', 14)])
const legal = s => getLegalActions(catalog, s, s.active)
function step(s, action) {
  assert.ok(action)
  const result = dispatch(catalog, s, action)
  assert.ok(result.ok, result.reason)
  return result.state
}

function crowded(hand = cards.map(c => c.id)) {
  let s = startBattle(catalog, {matchId:'conflict', catalogVersion:'test', seed:1, shuffle:false,
    rules:{openingHand:10, heroHealth:1000}, decks:[hand, Array(8).fill(foe.id)]})
  const pass = () => { s = step(s, legal(s).find(a => a.kind === 'end')) }
  pass()
  for (let slot = 0; slot < 8; slot++) s = step(s, legal(s).find(a => a.kind === 'play' && a.slot === slot))
  for (let i = 0; i < 17; i++) pass()
  const view = project(s, 0)
  assert.equal(view.active, 0)
  assert.equal(view.fighters[0].mana, 10)
  assert.equal(view.hand.length, 10)
  assert.equal(view.fighters[0].board.filter(u => !u).length, 8)
  assert.equal(view.fighters[1].board.filter(Boolean).length, 8)
  return s
}

test('conflicting plans: same public snapshot gives the same legal command', t => {
  const s = crowded(), view = project(s, 0), actions = legal(s)
  assert.equal(actions.length, 362)
  const choose = () => chooseOpponent(view, actions, catalog)
  const first = choose()
  assert.ok(actions.includes(first))
  assert.equal(validate(catalog, s, first), null)
  assert.equal(first.kind, 'play')
  if (process.env.VB3_BENCH !== '1') {
    assert.equal(choose(), first)
    return
  }
  for (let i = 1; i < 8; i++) assert.equal(choose(), first)
  const ms = []
  for (let i = 0; i < 60; i++) {
    const start = performance.now()
    const command = choose()
    ms.push(performance.now() - start)
    assert.equal(command, first)
  }
  ms.sort((a,b) => a-b)
  t.diagnostic(JSON.stringify({medianMs:(ms[29]+ms[30])/2, p95Ms:ms[56], maxMs:ms[59], first}))
})

// Three 2-mana hits against eight targets already give 1 + 8 + 28 + 56
// distinct target sets. A fourth hit must still be able to use a fresh target.
test('conflicting plans: after pruning, four separate kills beat a 10-mana alternative', () => {
  let s = crowded([...Array(4).fill('hit2'), ...Array(6).fill('medium')])
  const removed = new Set()
  for (let i = 0; i < 4; i++) {
    const actions = legal(s)
    const a = chooseOpponent(project(s, 0), actions, catalog)
    assert.ok(actions.includes(a))
    assert.equal(a.target?.kind, 'unit')
    removed.add(a.target.uid)
    s = step(s, a)
  }
  assert.equal(removed.size, 4)
  assert.equal(project(s, 0).fighters[1].board.filter(Boolean).length, 4)
})

test('conflicting plans: a stronger last card can still spend the full mana budget', () => {
  const s = crowded([...Array(4).fill('hit2'), ...Array(5).fill('medium'), 'strong'])
  const actions = legal(s), view = project(s, 0)
  const a = chooseOpponent(view, actions, catalog)
  assert.ok(actions.includes(a))
  assert.equal(a.handUid, view.hand.find(h => h.cardId === 'strong').uid)
  assert.equal(project(step(s, a), 0).fighters[0].mana, 0)
})
