import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseOpponent as baseline } from '../src/app/battle/opponent.ts'
import { chooseOpponent as candidate } from '../src/modules/opponent/index.ts'
import { startBattle, dispatch, project, getLegalActions } from '../src/modules/battle/index.ts'
import { starterCatalog as catalog, starterDecks, CARD_CATALOG_VERSION } from '../src/modules/cards/index.ts'

const lists = ['hounds', 'mammoths'].map(id => starterDecks.find(d => d.id === id).cards)

function summary(samples) {
  samples.sort((a, b) => a - b)
  const us = ms => (1000 * ms).toFixed(2)
  return { n: samples.length, meanUs: us(samples.reduce((a,b) => a+b, 0) / samples.length),
    p95Us: us(samples[Math.ceil(0.95 * samples.length) - 1]) }
}

for (const firstSeed of [1, 101]) test(`paired starter tournament, seeds ${firstSeed}–${firstSeed + 15}, policies swapped`, t => {
  const times = [[], []], wins = [0, 0]
  let losses = 0, draws = 0, longest = 0, maxTurnActions = 0
  for (const left of lists) for (const right of lists) {
    for (let seed = firstSeed; seed < firstSeed + 16; seed++) for (const seat of [0, 1]) {
      let state = startBattle(catalog, { matchId: 'paired', catalogVersion: CARD_CATALOG_VERSION,
        decks: [left, right], seed, shuffle: true })
      let count = 0, turnActions = 0
      while (state.winner === null) {
        assert.ok(++count <= 500, 'match did not finish')
        const side = state.active, bot = Number(side === seat)
        const choose = bot ? candidate : baseline
        const view = project(state, side), actions = getLegalActions(catalog, state, side)
        const before = performance.now()
        const action = choose(view, actions, catalog)
        times[bot].push(performance.now() - before)
        assert.ok(actions.includes(action))
        assert.notEqual(action.kind, 'concede')
        const result = dispatch(catalog, state, action)
        assert.ok(result.ok, result.reason)
        maxTurnActions = Math.max(maxTurnActions, ++turnActions)
        if (action.kind === 'end') turnActions = 0
        state = result.state
      }
      longest = Math.max(longest, count)
      if (state.winner === 'draw') draws++
      else if (state.winner === seat) wins[seat]++
      else losses++
    }
  }
  assert.equal(wins[0] + wins[1] + draws + losses, 128)
  assert.ok(maxTurnActions <= 40, 'existing app turn budget')
  t.diagnostic(JSON.stringify({ wins, losses, draws, longest, maxTurnActions,
    baseline: summary(times[0]), candidate: summary(times[1]) }))
})
