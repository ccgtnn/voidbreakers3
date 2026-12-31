import test from 'node:test'
import assert from 'node:assert/strict'
import { starterCatalog as catalog, starterDecks } from '../src/modules/cards/index.ts'
import { checkDeck } from '../src/modules/decks/composition.ts'

const a = 'VB2-002', b = 'VB2-004', token = 'VB2-TOKEN-HOUND-PIRATE'
const owned = Object.freeze({ [a]: 3, [b]: 1, [token]: 2 })
const format = Object.freeze({ size: 3, maxCopies: 2 })
const context = Object.freeze({ catalog, format, owned })
const check = (cards, overrides) => checkDeck({ ...context, ...overrides }, Object.freeze(cards))

test('starter decks satisfy the explicit 20/2 fixture when copies are supplied', () => {
  for (const { cards } of starterDecks) {
    const counts = Object.fromEntries(cards.map(id => [id, 2]))
    const result = check(cards, { format: { size: 20, maxCopies: 2 }, owned: counts })
    assert.equal(result.valid, true)
    assert.deepEqual(result.issues, [])
  }
})

test('empty, incomplete and overfull lists report exact differences', () => {
  assert.deepEqual(check([]).issues, ['Осталось мест — 3.'])
  assert.deepEqual(check([a,b]).issues, ['Осталось мест — 1.'])
  const result = check([a,a,b,b])
  assert.match(result.issues[0], /Лишних карт — 1/)
  assert.equal(result.valid, false)
  assert.ok(check(result.remove(b)).valid)
})

test('copies need both format capacity and ownership, independent of list order', () => {
  assert.match(check([a,a,a]).issues.join(), /Кровавый след.*Лимит копий — 2/)
  assert.match(check([b,a,b]).issues.join(), /Вербовщик Гончих.*Получено копий — 1/)
  assert.equal(check([a,a,a], { format: { size: 3, maxCopies: 3 } }).valid, true)
  assert.equal(check([a], { format: { size: 1, maxCopies: 1 } }).valid, true)
  assert.equal(check([a,a]).add(a).length, 2)
  assert.equal(check([b]).add(b).length, 1)
})

test('adding and removing preserve input and the order of all other cards', () => {
  const original = [a,b,a]
  const result = check(original)
  assert.ok(result.valid)
  assert.equal(result.counts.get(a), 2)
  assert.strictEqual(result.remove('missing'), original)
  assert.deepEqual(result.remove(a), [a,b])
  assert.deepEqual(check([a,b]).add(a), original)
  assert.deepEqual(original, [a,b,a])
  const full = check([a], { format: { size: 1, maxCopies: 2 } })
  assert.match(full.additionIssue(b), /мест/)
  assert.deepEqual(full.add(b), [a])
})

test('invalid IDs and tokens can be removed but never added, even with ownership', () => {
  for (const id of [token, 'unknown', 'constructor', '__proto__', 'toString']) {
    const result = check([a,b,id], { owned: { ...owned, [id]: 1 } })
    assert.equal(result.valid, false)
    assert.match(result.issues[0], id === token ? /Токен/ : /Неизвестная карта/)
    assert.deepEqual(result.remove(id), [a,b])
    assert.deepEqual(check([a], { owned: { ...owned, [id]: 1 } }).add(id), [a])
  }
})

test('missing inventory is read-only, empty inventory has no copies, inherited keys do not count', () => {
  const cards = [a,b,a]
  const browse = check(cards, { owned: undefined })
  assert.equal(browse.valid, false)
  assert.match(browse.issues[0], /Только обзор/)
  assert.strictEqual(browse.remove(a), cards)
  assert.deepEqual(check([], { owned: undefined }).add(a), [])
  for (const counts of [{}, Object.create(owned), { [a]: 0 }]) {
    assert.match(check([a], { owned: counts }).issues.join(), /Получено копий — 0/)
    assert.deepEqual(check([], { owned: counts }).add(a), [])
  }
})

test('invalid quantities and format values cannot bypass limits', () => {
  for (const n of [NaN, -1, 0.5, Infinity, Number.MAX_SAFE_INTEGER + 1, '2', undefined]) {
    const overrides = { owned: { ...owned, [a]: n } }
    assert.equal(check([a,a,b], overrides).valid, false)
    assert.deepEqual(check([], overrides).add(a), [])
  }
  for (const n of [0, -2, Infinity, 1.5, NaN]) {
    for (const field of ['size','maxCopies']) {
      const invalid = { format: { ...format, [field]: n } }
      assert.equal(check([a,a,b], invalid).valid, false)
      assert.deepEqual(check([], invalid).add(a), [])
    }
  }
})
