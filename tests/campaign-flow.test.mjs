import test from 'node:test'
import assert from 'node:assert/strict'
import { createCampaignFlow } from '../src/app/battle/campaignFlow.ts'
import { createCampaignMatches } from '../src/app/battle/campaignMatch.ts'
import { starterDecks, CARD_CATALOG_VERSION } from '../src/modules/cards/index.ts'
import * as api from '../src/modules/campaign/session.ts'
import { zeroPier } from '../src/modules/campaign/story.ts'

const session = () => createCampaignMatches(api, zeroPier, [], starterDecks, CARD_CATALOG_VERSION)
const first = zeroPier.chapters[0].scenario.id

test('only the displayed fight can leave, return from a result or restart', () => {
  const matches = session(), flow = createCampaignFlow(matches)
  const a = flow.begin(first, 0).setup.matchId
  assert.equal(flow.begin(first, 0), undefined)
  assert.equal(flow.finish({matchId:a, winner:null}), false)
  assert.equal(flow.leave(a, true), false)
  assert.equal(flow.restart(a, 0), undefined)
  assert.ok(flow.leave(a))
  assert.equal(flow.initialScenarioId, first)
  const b = flow.begin(first, 0).setup.matchId
  assert.equal(flow.finish({matchId:a, winner:0}), false)
  assert.equal(flow.leave(a), false)
  assert.ok(flow.finish({matchId:b, winner:1}))
  assert.equal(flow.finish({matchId:b, winner:0}), false)
  assert.equal(flow.restart(a, 0), undefined)
  const c = flow.restart(b, 0).setup.matchId
  assert.notEqual(c, b)
  assert.equal(flow.restart(b, 0), undefined)
  assert.equal(flow.leave(b, true), false)
  assert.ok(flow.finish({matchId:c, winner:'draw'}))
  assert.ok(flow.leave(c, true))
  assert.equal(flow.leave(c, true), false)
  assert.deepEqual(matches.progress, [])
})

test('route remount keeps all three wins and replay does not advance another chapter', () => {
  const matches = session()
  for (const [index, chapter] of zeroPier.chapters.entries()) {
    const flow = createCampaignFlow(matches)
    const id = chapter.scenario.id
    const {setup,player,enemy} = flow.begin(id, 42)
    assert.deepEqual([player.id,enemy.id], [chapter.scenario.player,chapter.scenario.enemy])
    assert.ok(flow.finish({matchId:setup.matchId,winner:0}))
    const retry = flow.restart(setup.matchId, 42)
    assert.ok(flow.finish({matchId:retry.setup.matchId,winner:0}))
    assert.ok(flow.leave(retry.setup.matchId,true))
    assert.equal(flow.initialScenarioId,id)
    assert.deepEqual(matches.progress,zeroPier.chapters.slice(0,index+1).map(c=>c.id))
  }
})
