import test from 'node:test'
import assert from 'node:assert/strict'
import { createCampaignMatches } from '../src/app/battle/campaignMatch.ts'
import { starterDecks, starterCatalog, CARD_CATALOG_VERSION } from '../src/modules/cards/index.ts'
import { startBattle, project, dispatch } from '../src/modules/battle/index.ts'
// Node loads the headless exports without the screen's Vue loader.
import * as api from '../src/modules/campaign/session.ts'
import { zeroPier } from '../src/modules/campaign/story.ts'

const [first, second, last] = zeroPier.chapters
const matches = (progress = []) =>
  createCampaignMatches(api, zeroPier, progress, starterDecks, CARD_CATALOG_VERSION)
const win = ({ setup }) => ({ matchId: setup.matchId, winner: 0 })

test('the finale passes both Mammoths decks to the engine and consumes its result once', () => {
  const game = matches([first.id, second.id])
  const { setup, player, enemy } = game.begin(last.scenario.id, 0)
  assert.deepEqual([player.id, enemy.id], ['mammoths', 'mammoths'])
  assert.deepEqual(setup.decks, [player.cards, enemy.cards])
  const battle = startBattle(starterCatalog, setup)
  assert.equal(game.finish(project(battle, 0)), false)
  const end = dispatch(starterCatalog, battle, { kind: 'concede', side: 0, revision: battle.revision })
  assert.ok(end.ok)
  assert.equal(game.finish(project(end.state, 0)), true)
  assert.equal(game.finish({ matchId: setup.matchId, winner: 0 }), false)
  assert.deepEqual(game.progress, [first.id, second.id])
  const retry = game.begin(last.scenario.id, 0)
  assert.ok(game.finish(win(retry)))
  assert.equal(game.finish(win(retry)), false)
  assert.deepEqual(game.progress, [first.id, second.id, last.id])
})

test('restart, stale leave, locked chapter and invalid seed cannot misattribute a win', () => {
  const game = matches()
  const old = game.begin(first.scenario.id, 7)
  game.leave(old.setup.matchId)
  const current = game.begin(first.scenario.id, 7)
  assert.notEqual(old.setup.matchId, current.setup.matchId)
  game.leave(old.setup.matchId)
  assert.equal(game.finish(win(old)), false)
  assert.ok(game.finish(win(current)))
  assert.deepEqual(game.progress, [first.id])
  const replay = game.begin(first.scenario.id, 8)
  assert.ok(game.finish(win(replay)))
  assert.deepEqual(game.progress, [first.id])
})

test('leaving, drawing and replacing the session invalidate delayed results', () => {
  const game = matches()
  const left = game.begin(first.scenario.id, 1)
  game.leave(left.setup.matchId)
  assert.equal(game.finish(win(left)), false)
  const drawn = game.begin(first.scenario.id, 1)
  assert.ok(game.finish({ matchId: drawn.setup.matchId, winner: 'draw' }))
  assert.equal(game.finish(win(drawn)), false)
  const fresh = matches()
  const next = fresh.begin(first.scenario.id, 1)
  assert.equal(fresh.finish(win(left)), false)
  assert.ok(fresh.finish(win(next)))
  assert.deepEqual(game.progress, [])
})

test('a duplicate request cannot replace an active battle, even for another open chapter', () => {
  const game = matches([first.id])
  assert.equal(game.begin(last.scenario.id, 7), undefined)
  assert.equal(game.begin(second.scenario.id, -1), undefined)
  const current = game.begin(second.scenario.id, 7)
  assert.equal(game.begin(second.scenario.id, 7), undefined)
  assert.equal(game.begin(first.scenario.id, 8), undefined)
  assert.ok(game.finish(win(current)))
  assert.deepEqual(game.progress, [first.id, second.id])
})
