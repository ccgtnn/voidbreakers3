import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createCatalog } from '../src/shared/contracts/catalog.ts'
import { starterCatalog, starterDecks, cardArtUrl } from '../src/modules/cards/index.ts'
import { collegium, collegiumArt, collegiumArtUrl } from '../src/modules/cards/packs/collegium/index.ts'
import { startBattle, dispatch, getLegalActions, project } from '../src/modules/battle/index.ts'
import source from './fixtures/wave01/astra1/vb2.json' with { type: 'json' }

const definitions = [...Object.values(starterCatalog), ...collegium]
const catalog = createCatalog(definitions)
const familiar = 'VB2-205'
const cub = 'VB2-067'

test('only the three complete recipes join the test catalog, with original IDs and metadata', () => {
  assert.equal(source.source, 'ccgtnn/shtab2@bb37fb5f480d1deee69a1dd25f00d6f1eb799752')
  assert.deepEqual(collegium.map(c => c.id), ['VB2-041', 'VB2-042', familiar])
  assert.deepEqual(source.cards.map(c => c.card.id), collegium.map(c => c.id))
  for (const { card, recipe, artId } of source.cards) {
    const { id, name, cost, text } = card
    assert.equal(starterCatalog[id], undefined)
    const base = { id, name, cost, text, artId, faction: 'college', rarity: 'common' }
    if (id === familiar) {
      assert.equal(card.faction, base.faction)
      assert.equal(card.rarity, base.rarity)
      const [attack, health] = card.stats.split('/').map(Number)
      assert.deepEqual(recipe, { version: 3, keywords: [], auras: [], effects: [{
        when: 'enter', steps: [{ action: 'freeze', target: 'chosenUnit', filter: { side: 'enemy', health: 'any' } }],
      }] })
      assert.deepEqual(catalog[id], { ...base, kind: 'unit', attack, health, aim: 'enemyUnit',
        abilities: [{ on: 'deploy', effect: { kind: 'freeze', scope: 'chosen' } }] })
    } else {
      assert.equal(card.faction, 'Коллегия стихий')
      assert.equal(card.rarity, 'Обычная')
      assert.equal(card.type, 'Заклинание')
      assert.equal(card.stats, null)
      const amount = recipe.effects[0].steps[0].amount
      assert.deepEqual(recipe, { version: 2, keywords: [], effects: [{
        when: 'play', steps: [{ action: 'damage', target: 'chosenCharacter', amount }],
      }] })
      assert.deepEqual(catalog[id], { ...base, kind: 'spell', aim: 'anyCharacter',
        effect: { kind: 'damage', scope: 'chosen', amount } })
    }
  }
  assert.throws(() => createCatalog([...definitions, collegium[0]]), /duplicate/)
})

test('local WebP URLs resolve to the three original VB2 Git blobs only', () => {
  assert.deepEqual(Object.keys(collegiumArt).sort(), source.cards.map(c => c.artId).sort())
  for (const { artId, path, sha } of source.cards) {
    assert.equal(cardArtUrl(artId), undefined)
    assert.equal(path, 'card-game/public/art/cards/' + artId + '.webp')
    const url = new URL(collegiumArtUrl(artId))
    assert.ok(url.pathname.endsWith('/packs/collegium/art/' + artId + '.webp'))
    const data = readFileSync(url)
    assert.equal(data.toString('ascii', 8, 12), 'WEBP')
    assert.equal(createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex'), sha, path)
  }
  for (const id of ['constructor', '__proto__', 'vb2-205', 'vb2-043']) assert.equal(collegiumArtUrl(id), undefined)
})

// Fixed draws, no state injection. One friendly unit and two opposing units in different rows.
const deck = (...ids) => [...ids, ...Array(10).fill(cub)]
const start = id => startBattle(catalog, {
  matchId: 'college', catalogVersion: 'test-college', decks: [deck(id), deck()], seed: 1, shuffle: false,
})
const legal = s => getLegalActions(catalog, s, s.active)
const view = s => project(s, s.active)
const hero = side => ({ kind: 'hero', side })
const unit = (s, side, slot) => ({ kind: 'unit', side, slot, uid: view(s).fighters[side].board[slot].uid })
function play(s, id, target, slot) {
  const handUid = view(s).hand.find(h => h.cardId === id).uid
  return { kind: 'play', revision: s.revision, side: s.active, handUid, target, slot }
}
function apply(s, cmd) {
  const result = dispatch(catalog, s, cmd)
  assert.ok(result.ok, result.reason)
  return result.state
}
function reject(s, cmd) {
  const result = dispatch(catalog, s, cmd)
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'illegal_command')
  assert.equal(result.state, s)
}
const end = s => apply(s, legal(s).find(a => a.kind === 'end'))
const round = s => end(end(s))
function position(id) {
  let s = start(id)
  s = end(apply(s, play(s, cub, undefined, 1)))
  s = end(apply(s, play(s, cub, undefined, 0)))
  s = end(s)
  s = end(apply(s, play(s, cub, undefined, 7)))
  return catalog[id].cost === 4 ? round(s) : s
}

for (const [id, damage, cost] of [['VB2-041', 3, 2], ['VB2-042', 6, 4]]) {
  test(id + ' hits either hero or unit for exactly ' + damage + ' and requires a character', () => {
    const s = position(id)
    for (const target of [hero(0), hero(1), unit(s, 0, 1), unit(s, 1, 7)]) {
      const after = view(apply(s, play(s, id, target)))
      assert.equal(after.fighters[0].mana, view(s).fighters[0].mana - cost)
      assert.ok(!after.hand.some(h => h.cardId === id))
      const hits = after.events.filter(e => e.kind === 'damage')
      assert.equal(hits.length, 1)
      assert.deepEqual(hits[0].target, target)
      assert.equal(hits[0].amount, damage)
      const fighter = after.fighters[target.side]
      if (target.kind === 'hero') assert.equal(fighter.health, view(s).fighters[target.side].health - damage)
      else assert.equal(fighter.board[target.slot], null)
    }
    reject(s, play(s, id))
    reject(s, play(s, id, { kind: 'row', side: 1, row: 0 }))
    const early = start(id)
    reject(early, play(early, id, hero(1)))
  })
}

test('Ледяной фамильяр freezes only the chosen enemy for its next turn', () => {
  const s = position(familiar)
  const target = unit(s, 1, 7)
  for (const bad of [undefined, hero(1), unit(s, 0, 1), { ...target, uid: target.uid + 1 }]) {
    reject(s, play(s, familiar, bad, 5))
  }
  const deployed = apply(s, play(s, familiar, target, 5))
  const { events, fighters } = view(deployed)
  assert.equal(fighters[0].mana, 0)
  assert.equal(fighters[0].board[5].cardId, familiar)
  assert.deepEqual(events.map(e => e.kind), ['play', 'summon', 'freeze'])
  assert.deepEqual(events[2].target, target)
  assert.deepEqual(events[2].source, unit(deployed, 0, 5))
  const enemy = end(deployed)
  const canAttack = (state, slot) => legal(state).some(a => a.kind === 'attack' && a.source.slot === slot)
  assert.ok(canAttack(enemy, 0))
  assert.ok(!canAttack(enemy, 7))
  assert.ok(canAttack(round(enemy), 7))
})

test('Ледяной фамильяр deploys without a freeze when no enemy unit exists', () => {
  const s = round(round(start(familiar)))
  const after = view(apply(s, play(s, familiar, undefined, 2)))
  assert.equal(after.fighters[0].board[2].cardId, familiar)
  assert.deepEqual(after.events.map(e => e.kind), ['play', 'summon'])
})

// A scripted match, not a balance comparison. Fixed draws exercise both seats.
test('a mixed deck can play all three Collegium cards and finish from either seat', () => {
  const hounds = starterDecks.find(d => d.id === 'hounds').cards
  const opening = [cub, 'VB2-041', familiar, 'VB2-042']
  const mixed = [...opening, ...opening, ...hounds.slice(8)]
  for (const side of [0, 1]) {
    const foe = 1 - side
    let s = startBattle(catalog, {
      matchId: 'mixed-' + side, catalogVersion: 'test-college', seed: 1, shuffle: false,
      decks: side === 0 ? [mixed, hounds] : [hounds, mixed],
    })
    let played = 0
    for (let turn = 0; turn < 8 && s.winner === null; turn++) {
      if (s.active === foe) s = end(s)
      const id = opening[turn]
      if (id) {
        const uid = view(s).hand.find(card => card.cardId === id)?.uid
        const action = legal(s).find(a => a.kind === 'play' && a.handUid === uid &&
          (catalog[id].kind === 'unit' || (a.target?.kind === 'hero' && a.target.side === foe)))
        assert.ok(action, 'expected legal play: ' + id)
        s = apply(s, action)
        played++
      }
      for (let attack = 0; attack < 2 && s.winner === null; attack++) {
        const hit = legal(s).find(a => a.kind === 'attack' && a.target.kind === 'hero' && a.target.side === foe)
        if (!hit) break
        s = apply(s, hit)
      }
      if (s.winner === null) s = end(s)
    }
    assert.equal(played, opening.length)
    assert.equal(s.winner, side)
  }
})
