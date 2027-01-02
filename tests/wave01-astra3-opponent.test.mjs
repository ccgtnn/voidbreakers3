import test from 'node:test'
import assert from 'node:assert/strict'
import { createCatalog } from '../src/shared/contracts/catalog.ts'
import { startBattle, dispatch, getLegalActions, project, validate } from '../src/modules/battle/index.ts'
import { starterCatalog } from '../src/modules/cards/index.ts'
import { chooseOpponent as choose } from '../src/modules/opponent/index.ts'

const base = id => ({ id, faction:'fixture', name:id, artId:id, rarity:'common', text:'', cost:0 })
const unit = (id, attack, health, extra) => ({ ...base(id), kind:'unit', attack, health, abilities:[], ...extra })
const spell = (id, effect, aim) => ({ ...base(id), kind:'spell', effect, aim })
const catalog = createCatalog([...Object.values(starterCatalog),
  unit('filler', 1, 1, { cost:10 }), unit('scout', 2, 2), unit('brute', 5, 2),
  unit('wall', 5, 4, { keywords:['taunt'] }), unit('ward', 5, 1, { keywords:['ward'] }),
  unit('runner', 2, 4, { cost:1 }), unit('large', 4, 4, { cost:2 }),
  unit('post', 0, 1),
  unit('glass', 4, 1),
  unit('rush', 2, 2, { keywords:['rush'] }),
  unit('guard', 0, 1, { keywords:['taunt'] }),
  unit('shield', 0, 1, { keywords:['taunt','ward'] }),
  unit('legacy', 0, 1, { keywords:['taunt'], abilities:[
    {on:'death', effect:{kind:'armor', scope:'ownHero', amount:2}}
  ] }),
  { ...spell('call', {kind:'summon', cardId:'runner', count:1}), cost:1 },
  spell('rows', {kind:'damage', scope:'chosenRow', amount:2}, 'enemyRow'),
  spell('plate', {kind:'armor', scope:'ownHero', amount:2}),
])
const deck = cards => [...cards, ...Array(14).fill('filler')]
const start = (left, right = [], heroHealth = 24) => startBattle(catalog, {
  matchId:'test', catalogVersion:'fixture', decks:[deck(left), deck(right)],
  seed:17, shuffle:false, rules:{ heroHealth }
})
const legal = s => getLegalActions(catalog, s, s.active)
const view = s => project(s, s.active)
function move(s, action) {
  assert.ok(action)
  assert.equal(validate(catalog, s, action), null)
  const result = dispatch(catalog, s, action)
  assert.ok(result.ok, result.reason)
  return result.state
}
function pick(s) {
  const actions = legal(s), action = choose(view(s), actions, catalog)
  assert.ok(actions.includes(action))
  assert.notEqual(action.kind, 'concede')
  return action
}
const end = s => move(s, legal(s).find(a => a.kind === 'end'))
function put(s, id, slot) {
  const uid = view(s).hand.find(c => c.cardId === id).uid
  return move(s, legal(s).find(a => a.kind === 'play' && a.handUid === uid && a.slot === slot))
}
function position(left, right, hand = [], hp = 24) {
  let s = start([...left, ...hand], right, hp)
  for (const [slot, id] of left.entries()) s = put(s, id, slot)
  s = end(s)
  for (const [slot, id] of right.entries()) s = put(s, id, slot)
  return end(s)
}

test('rejects stale revisions, sides, unit identities, missing cards, concede and inactive views', () => {
  const s = position(['scout'], ['scout'], ['VB2-002'])
  const actions = legal(s), v = view(s)
  const hit = actions.find(a => a.kind === 'attack' && a.target.kind === 'unit')
  const play = actions.find(a => a.kind === 'play' && a.target?.kind === 'unit')
  const pass = actions.find(a => a.kind === 'end')
  const invalid = [actions.find(a => a.kind === 'concede'), {...hit, revision:v.revision-1},
    {...play, side:1}, {...hit, source:{...hit.source, side:1}}, {...hit, source:{...hit.source, uid:-1}},
    {...hit, target:{...hit.target, uid:-1}}, {...play, handUid:-1}, {...play, target:{...play.target, uid:-1}}]
  assert.equal(choose(v, [], catalog), undefined)
  assert.equal(choose(v, invalid, catalog), undefined)
  assert.equal(choose(v, [...invalid, pass], catalog), pass)
  assert.equal(choose(project(s, 1), actions, catalog), undefined)
  const finished = move(s, actions.find(a => a.kind === 'concede'))
  assert.equal(choose(view(finished), [{...pass, revision:view(finished).revision}], catalog), undefined)
})

test('same projection despite different hidden cards, no mutations or off-contract reads', () => {
  const s = start(['runner'], ['scout']), twin = start(['runner'], ['wall'])
  const v = view(s), actions = legal(s)
  assert.deepEqual(v, view(twin))
  const snapshot = structuredClone([v, actions])
  const guard = o => new Proxy(o, {get(target, key) {
    assert.ok(Object.hasOwn(target, key), 'unexpected lookup ' + String(key))
    return target[key]
  }})
  const guarded = guard({...v, fighters:v.fighters.map(guard)})
  const choice = choose(guarded, actions, catalog)
  assert.ok(actions.includes(choice))
  assert.deepEqual(choice, pick(twin))
  assert.deepEqual([v, actions], snapshot)
})

test('takes combined hero lethal over a profitable trade and finishes with wounded damage', () => {
  let s = position(['scout', 'scout'], ['brute'], ['VB2-002'], 7)
  for (const kind of ['attack', 'attack', 'play']) {
    const action = pick(s)
    assert.equal(action.kind, kind)
    assert.deepEqual(action.target, {kind:'hero', side:1})
    s = move(s, action)
  }
  assert.equal(s.winner, 0)
})

test('armor and repeated input do not manufacture lethal, prefers removing the real threat', () => {
  let s = start(['scout','scout'], ['brute','plate'], 4)
  s = end(put(put(s, 'scout', 0), 'scout', 1))
  s = end(put(put(s, 'brute', 0), 'plate'))
  const actions = legal(s)
  const hit = actions.find(a => a.kind === 'attack' && a.target.kind === 'hero')
  const choice = choose(view(s), [...actions, hit, hit], catalog)
  assert.equal(choice.target.kind, 'unit')
  assert.equal(view(s).fighters[1].armor, 2)
  assert.equal(view(move(s, choice)).fighters[1].board[0], null)
})

test('combines small attacks on an exposed taunt and never invents a hero target', () => {
  let s = position(['scout','scout'], ['wall'])
  for (let n = 0; n < 2; n++) {
    const choice = pick(s)
    assert.equal(choice.target.kind, 'unit')
    s = move(s, choice)
  }
  assert.equal(view(s).fighters[1].board[0], null)
})

test('chooses high attack over a warded target and spends removal on the wounded enemy', () => {
  let s = position(['scout'], ['ward','brute'])
  assert.equal(pick(s).target.slot, 1)
  s = position([], ['wall'], ['VB2-071', 'VB2-002'])
  const shot = pick(s)
  assert.equal(shot.target.side, 1)
  s = end(end(move(s, shot)))
  assert.equal(view(s).fighters[1].board[0].health, 3)
  const finish = pick(s)
  assert.deepEqual(finish.target, {kind:'unit', side:1, slot:0, uid:view(s).fighters[1].board[0].uid})
  assert.equal(view(move(s, finish)).fighters[1].board[0], null)
})

test('budgets by card UID instead of counting slots and splits strength across rows', () => {
  let s = position([], [], ['large', 'runner', 'runner'])
  for (const row of [0, 1]) {
    const a = pick(s)
    assert.equal(view(s).hand.find(h => h.uid === a.handUid).cardId, 'runner')
    assert.equal(Math.floor(a.slot / 4), row)
    s = move(s, a)
  }
  assert.equal(view(s).fighters[0].mana, 0)
})

test('compares row effects on the public board and holds a wasted summon', () => {
  let s = start(['rows'], ['scout','brute'])
  s = end(put(put(end(s), 'scout', 0), 'brute', 5))
  assert.deepEqual(pick(s).target, {kind:'row', side:1, row:1})
  s = startBattle(catalog, {matchId:'full', catalogVersion:'fixture', seed:2, shuffle:false,
    decks:[deck([...Array(8).fill('scout'), 'VB2-006']), deck([])], rules:{openingHand:9}})
  for (let i = 0; i < 8; i++) s = put(s, 'scout', i)
  s = end(end(end(end(s))))
  const options = legal(s).filter(a => a.kind === 'play' || a.kind === 'end')
  assert.ok(options.some(a => a.kind === 'play'))
  assert.equal(choose(view(s), options, catalog).kind, 'end')
})

test('bounded deterministic replay under identical inputs', () => {
  function run() {
    let s = start(['runner', 'scout', 'VB2-002'], ['wall', 'brute'])
    const commands = []
    while (s.winner === null && commands.length < 100) {
      const a = pick(s)
      commands.push(a)
      s = move(s, a)
    }
    assert.notEqual(s.winner, null)
    return { commands, winner:s.winner }
  }
  assert.deepEqual(run(), run())
})

test('scores a wide legal list in a single pass, with no branch per permutation', () => {
  const opening = startBattle(catalog, {matchId:'wide', catalogVersion:'fixture', seed:3, shuffle:false,
    decks:[deck(Array(10).fill('VB2-077')), deck(Array(8).fill('scout'))], rules:{openingHand:9}})
  let s = end(opening)
  for (let i = 0; i < 8; i++) s = put(s, 'scout', i)
  s = end(end(end(s)))
  const actions = legal(s)
  assert.ok(actions.length >= 800)
  let reads = 0
  const counted = new Proxy(actions, {get(target, key, receiver) {
    if (typeof key === 'string' && /^\d+$/.test(key)) reads++
    return Reflect.get(target, key, receiver)
  }})
  const choice = choose(view(s), counted, catalog)
  assert.ok(actions.includes(choice))
  assert.equal(reads, actions.length)
})

test('favors protection over a larger body under visible lethal pressure', () => {
  function cardAt(hp) {
    const s = position([], ['brute'], ['large', 'VB2-069'], hp)
    const a = pick(s)
    return view(s).hand.find(c => c.uid === a.handUid).cardId
  }
  assert.equal(cardAt(5), 'VB2-069')
  assert.equal(cardAt(24), 'large')
})

test('spells can finish through taunt, using each hand UID once and respecting mana', () => {
  let s = start(['VB2-002', 'VB2-002', 'runner'], ['wall'], 4)
  assert.equal(pick(s).slot, 0, 'only one mana available')
  s = end(put(end(s), 'wall', 0))
  const ping = pick(s)
  assert.deepEqual(ping.target, {kind:'hero', side:1})
  s = move(s, ping)
  const followUp = pick(s)
  assert.equal(followUp.target.kind, 'hero')
  assert.notEqual(followUp.handUid, ping.handUid)
  assert.equal(move(s, followUp).winner, 0)
})

// Reach turn two through public commands. Only the number of empty slots varies.
function crowded(free, hand = ['runner', 'runner', 'large'], heroHealth = 24) {
  const posts = Array(8 - free).fill('post')
  let s = startBattle(catalog, { matchId:'crowded', catalogVersion:'fixture',
    decks:[deck([...posts, ...hand]), deck([])], seed:17, shuffle:false, rules:{openingHand:9, heroHealth} })
  for (const slot of posts.keys()) s = put(s, 'post', slot)
  s = end(end(s))
  assert.equal(view(s).fighters[0].mana, 2)
  assert.equal(view(s).fighters[0].board.filter(u => !u).length, free)
  return s
}

test('one free slot: choose the 4/4 over a stranded pair of 2/4s on the same board', () => {
  const s = crowded(1)
  const small = put(s, 'runner', 7), big = put(s, 'large', 7)
  assert.equal(view(small).fighters[0].board[7].attack, 2)
  assert.equal(view(small).fighters[0].mana, 1)
  assert.equal(legal(small).some(a => a.kind === 'play'), false)
  assert.equal(view(big).fighters[0].board[7].attack, 4)
  assert.equal(view(big).fighters[0].mana, 0)
  assert.deepEqual(view(move(s, pick(s))), view(big))
})

test('two free slots: two copies fit, but two positions for one UID are not two copies', () => {
  let s = crowded(2)
  const copies = view(s).hand.filter(h => h.cardId === 'runner').map(h => h.uid)
  const used = new Set()
  for (let i = 0; i < 2; i++) {
    const a = pick(s)
    used.add(a.handUid)
    s = move(s, a)
  }
  assert.equal(used.size, 2)
  assert.deepEqual(used, new Set(copies))
  assert.equal(view(s).fighters[0].board.includes(null), false)
  const single = crowded(2, ['runner', 'large'])
  assert.equal(pick(single).handUid, view(single).hand.find(h => h.cardId === 'large').uid)
})

test('a summon spell competes with a unit for the last slot', () => {
  const s = crowded(1, ['runner', 'call', 'large'])
  assert.equal(pick(s).handUid, view(s).hand.find(h => h.cardId === 'large').uid)
})

test('zero slots: pass on bodies, preserve affordable lethal with zero or one slot', () => {
  assert.equal(pick(crowded(0)).kind, 'end')
  for (const free of [0, 1]) {
    let s = crowded(free, ['runner', 'VB2-002', 'VB2-002'], 4)
    for (let i = 0; i < 2; i++) {
      const a = pick(s)
      assert.deepEqual(a.target, {kind:'hero', side:1})
      s = move(s, a)
    }
    assert.equal(s.winner, 0)
  }
})

test('starter deploy and summon need five slots together, including the recruiter', () => {
  for (const free of [4, 5]) {
    let s = crowded(free, ['VB2-004', 'VB2-006', 'VB2-085'])
    for (let turn = 2; turn < 5; turn++) s = end(end(s))
    const expected = free === 4 ? ['VB2-085'] : ['VB2-004', 'VB2-006']
    for (const id of expected) {
      const a = pick(s)
      assert.equal(view(s).hand.find(h => h.uid === a.handUid).cardId, id)
      s = move(s, a)
    }
    assert.equal(view(s).fighters[0].mana, 0)
  }
})

test('wounded guard: remove with the second Blood Trail then take the newly legal win', () => {
  let s = start(['VB2-069','VB2-002','VB2-002'], ['VB2-069'], 2)
  s = end(end(s))
  s = end(put(s, 'VB2-069', 0))
  s = end(put(s, 'VB2-069', 0))
  s = move(s, legal(s).find(a => a.kind === 'play' && a.target?.kind === 'unit' && a.target.side === 1))
  const removal = pick(s)
  assert.equal(removal.kind, 'play')
  assert.equal(removal.target.kind, 'unit')
  assert.equal(removal.target.side, 1)
  s = move(s, removal)
  assert.equal(move(s, pick(s)).winner, 0)
})

test('guard shortcut skips ward, death effects, second taunt, hero armor and restricted attackers', () => {
  const hand = ['VB2-002', 'large']
  const chosen = s => view(s).hand.find(h => h.uid === pick(s).handUid)?.cardId
  assert.equal(chosen(position(['scout'], ['guard'], hand, 2)), 'VB2-002')
  for (const foes of [['shield'], ['legacy'], ['guard','guard']]) {
    assert.equal(chosen(position(['scout'], foes, hand, 2)), 'large')
  }
  const s = end(put(start(['scout', ...hand], ['guard','plate'], 2), 'scout', 0))
  assert.equal(chosen(end(put(put(s, 'guard', 0), 'plate'))), 'large')
  const rush = put(position([], ['guard'], ['rush', ...hand], 2), 'rush', 0)
  assert.equal(view(rush).fighters[0].board[0].heroRestricted, true)
  assert.equal(chosen(rush), 'large')
})

const removalHand = ['VB2-002', 'VB2-002', 'VB2-071']
function playAgainst(s, cardId, slot) {
  const a = pick(s)
  assert.equal(view(s).hand.find(h => h.uid === a.handUid)?.cardId, cardId)
  assert.equal(a.target.uid, view(s).fighters[1].board[slot].uid)
  return move(s, a)
}

test('removal credit: one 4/1 dies once, so keep the 2/2 shooter on board', () => {
  const s = position([], ['glass'], removalHand)
  const ping = legal(s).find(a => a.kind === 'play' && a.target?.kind === 'unit' &&
    view(s).hand.find(h => h.uid === a.handUid).cardId === 'VB2-002')
  const wasted = view(move(s, ping))
  assert.equal(wasted.fighters[1].board[0], null)
  assert.equal(wasted.fighters[0].mana, 1)
  assert.equal(wasted.fighters[0].board.every(u => !u), true)
  const result = view(playAgainst(s, 'VB2-071', 0))
  assert.equal(result.fighters[1].board[0], null)
  assert.ok(result.fighters[0].board.some(u => u?.cardId === 'VB2-071'))
})

test('removal credit: two different 4/1s justify spending both Blood Trails', () => {
  let s = position([], ['glass', 'glass'], removalHand)
  s = playAgainst(s, 'VB2-002', 0)
  s = playAgainst(s, 'VB2-002', 1)
  assert.equal(view(s).fighters[1].board.every(u => !u), true)
})

test('removal credit: two nonlethal deploy hits can finish the same 5/2', () => {
  let s = position([], ['brute'], ['VB2-071', 'VB2-071', 'VB2-076'])
  s = end(end(end(end(s))))
  s = playAgainst(s, 'VB2-071', 0)
  assert.equal(view(s).fighters[1].board[0].health, 1)
  s = playAgainst(s, 'VB2-071', 0)
  assert.equal(view(s).fighters[1].board[0], null)
})

test('removal credit: lethal on the hero still outranks removing a 4/1', () => {
  let s = position([], ['glass'], removalHand, 4)
  for (let i = 0; i < 2; i++) {
    const a = pick(s)
    assert.deepEqual(a.target, {kind:'hero', side:1})
    s = move(s, a)
  }
  assert.equal(s.winner, 0)
})

test('partial summon: play the 1/3 before boarding, regardless of hand order', () => {
  const stats = s => view(s).fighters[0].board.slice(6).map(u => [u.attack, u.health])
  for (const hand of [['VB2-006','VB2-067'], ['VB2-067','VB2-006']]) {
    const s = end(end(end(end(crowded(2, hand)))))
    assert.equal(view(s).fighters[0].mana, 4)
    const spell = view(s).hand.find(h => h.cardId === 'VB2-006').uid
    const early = move(s, legal(s).find(a => a.kind === 'play' && a.handUid === spell))
    assert.deepEqual(stats(early), [[1,1], [1,1]])
    assert.equal(legal(early).some(a => a.kind === 'play' && a.slot !== undefined), false)

    const first = pick(s)
    assert.deepEqual(first, pick(s))
    assert.equal(first.handUid, view(s).hand.find(h => h.cardId === 'VB2-067').uid)
    const next = move(s, first)
    const last = pick(next)
    assert.equal(last.handUid, spell)
    assert.deepEqual(stats(move(next, last)), [[1,3], [1,1]])
  }
})

test('partial summon: no phantom pirate in the last slot or without enough mana', () => {
  const s = crowded(1, ['VB2-006','VB2-067'])
  const one = end(end(end(end(s))))
  const full = move(one, pick(one))
  assert.equal(view(full).fighters[0].board[7].cardId, 'VB2-067')
  assert.equal(pick(full).kind, 'end')
  const threeMana = end(end(crowded(2, ['VB2-006','VB2-067'])))
  const spell = pick(threeMana)
  assert.equal(view(threeMana).hand.find(h => h.uid === spell.handUid).cardId, 'VB2-006')
  assert.equal(view(move(threeMana, spell)).fighters[0].mana, 0)
})
