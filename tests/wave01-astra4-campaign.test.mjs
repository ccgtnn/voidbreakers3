import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { zeroPier as story } from '../src/modules/campaign/story.ts'
import { applyBattleResult, completedCount, resolveScenario } from '../src/modules/campaign/session.ts'
import { starterCatalog as catalog, starterDecks, cardArtUrl, CARD_CATALOG_VERSION } from '../src/modules/cards/index.ts'
import { startBattle, project, getLegalActions, dispatch } from '../src/modules/battle/index.ts'

const [first, second, last] = story.chapters
const empty = Object.freeze([])
const attempt = { scenarioId: first.scenario.id, matchId: 'attempt-1' }
const win = { matchId: attempt.matchId, winner: 0 }

test('Zero Pier has distinct chapters, encounters and existing public artwork', () => {
  assert.equal(story.chapters.length, 3)
  const ids = new Set()
  for (const chapter of story.chapters) {
    for (const id of [chapter.id, chapter.scenario.id]) {
      assert.ok(id.trim() && !ids.has(id))
      ids.add(id)
    }
    for (const text of [chapter.title, chapter.opponent, chapter.briefing, chapter.ending]) assert.ok(text.trim())
  }
  for (const id of [story.cover, ...story.chapters.map(c => c.portrait)]) {
    assert.ok(catalog[id])
    assert.ok(existsSync(new URL(cardArtUrl(catalog[id].artId))))
  }
})

test('Unknown, locked and unresolved scenarios cannot start, including on a broken chapter prefix', () => {
  for (const id of ['unknown', second.scenario.id, last.scenario.id]) {
    assert.equal(resolveScenario(story, empty, id, starterDecks), undefined)
  }
  assert.equal(completedCount(story, [first.id, last.id]), 1)
  assert.equal(resolveScenario(story, [first.id, last.id], last.scenario.id, starterDecks), undefined)
  for (const deck of starterDecks) {
    assert.equal(resolveScenario(story, empty, attempt.scenarioId, [deck]), undefined)
  }
})

test('Defeat, draw, unfinished, stale, unknown and out-of-order results have no effect', () => {
  for (const winner of [1, 'draw', null]) {
    assert.equal(applyBattleResult(story, empty, attempt, { ...win, winner }), empty)
  }
  for (const scenarioId of ['unknown', second.scenario.id, last.scenario.id]) {
    assert.equal(applyBattleResult(story, empty, { ...attempt, scenarioId }, win), empty)
  }
  assert.equal(applyBattleResult(story, empty, attempt, { ...win, matchId: 'previous' }), empty)
  assert.equal(applyBattleResult(story, empty, { ...attempt, matchId: '' }, { ...win, matchId: '' }), empty)
})

test('A victory unlocks exactly one chapter. A replay or duplicate cannot advance it again', () => {
  const progress = Object.freeze(applyBattleResult(story, empty, attempt, win))
  assert.deepEqual(progress, [first.id])
  assert.equal(applyBattleResult(story, progress, attempt, win), progress)
  assert.equal(applyBattleResult(story, progress, { ...attempt, matchId: 'retry' }, { ...win, matchId: 'retry' }), progress)
  assert.equal(applyBattleResult(story, progress, { scenarioId: second.scenario.id, matchId: 'new' }, win), progress)
  assert.equal(resolveScenario(story, progress, first.scenario.id, starterDecks).chapter, first)
  assert.equal(resolveScenario(story, progress, second.scenario.id, starterDecks).chapter, second)
  assert.equal(resolveScenario(story, progress, last.scenario.id, starterDecks), undefined)
})

test('All encounters run to victory through Battle v1 with real lists, then the story ends', () => {
  let progress = empty
  for (const chapter of story.chapters) {
    const scenarioId = chapter.scenario.id
    const matchId = 'test-' + scenarioId
    const { player, enemy, decks } = resolveScenario(story, progress, scenarioId, starterDecks.toReversed())
    assert.equal(player.id, chapter.scenario.player)
    assert.equal(enemy.id, chapter.scenario.enemy)
    assert.notEqual(player.id, enemy.id)
    assert.deepEqual(decks, [player.cards, enemy.cards])
    assert.ok(enemy.cards.includes(chapter.portrait))
    let state = startBattle(catalog, { matchId, decks, seed: 42, catalogVersion: CARD_CATALOG_VERSION })
    // Passive opposition exercises the win path, without claiming a balance measurement.
    for (let i = 0; i < 250 && state.winner === null; i++) {
      const actions = getLegalActions(catalog, state, state.active)
      const end = actions.find(a => a.kind === 'end')
      const attack = actions.find(a => a.kind === 'attack' && a.target.kind === 'hero')
      const deploy = actions.find(a => a.kind === 'play' && !a.target)
      const command = state.active === 0 ? attack ?? deploy ?? end : end
      const result = dispatch(catalog, state, command)
      assert.ok(result.ok, result.reason)
      state = result.state
    }
    const view = project(state, 0)
    assert.equal(view.winner, 0)
    progress = applyBattleResult(story, progress, { scenarioId, matchId }, view)
    assert.equal(applyBattleResult(story, progress, { scenarioId, matchId }, view), progress)
  }
  assert.deepEqual(progress, story.chapters.map(c => c.id))
  assert.equal(completedCount(story, progress), 3)
})
