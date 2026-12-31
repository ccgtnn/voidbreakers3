import test from 'node:test'
import assert from 'node:assert/strict'
import { effectScope, nextTick, reactive } from 'vue'
import { starterCatalog as catalog } from '../src/modules/cards/index.ts'
import { checkDeck } from '../src/modules/decks/composition.ts'
import { manaCurve } from '../src/modules/decks/mana.ts'
import { useDeckUndo } from '../src/modules/decks/undo.ts'

const a = 'VB2-002', b = 'VB2-004', c = 'VB2-015'
function draft(t, cards = [a,b,a,c]) {
  const props = reactive({
    catalog, deck: { name: 'А', cards }, owned: { [a]: 2, [b]: 1, [c]: 1 },
    format: { size: 4, maxCopies: 2 },
  })
  const scope = effectScope()
  t.after(() => scope.stop())
  const sent = []
  let accept = true
  const history = scope.run(() => useDeckUndo(props, next => {
    sent.push(next)
    if (accept) props.deck = { ...props.deck, cards: next }
  }))
  const check = () => checkDeck(props, props.deck.cards)
  const edit = async (action, id) => {
    history.commit(check()[action](id))
    await nextTick()
  }
  return { ...history, props, check, sent, edit, ignore: () => { accept = false } }
}

test('undo restores interleaved copies in order, mana, count and validity exactly once', async t => {
  const d = draft(t)
  const original = [...d.props.deck.cards]
  const curve = manaCurve(catalog, original)
  await d.edit('remove', a)
  assert.deepEqual(d.props.deck.cards, [a,b,c])
  assert.equal(d.check().valid, false)
  await d.edit('add', b) // blocked by ownership
  await d.edit('remove', 'missing')
  assert.ok(d.canUndo.value)
  d.undo()
  d.undo()
  await nextTick()
  assert.deepEqual(d.props.deck.cards, original)
  assert.equal(d.check().counts.get(a), 2)
  assert.ok(d.check().valid)
  assert.deepEqual(manaCurve(catalog, d.props.deck.cards), curve)
  assert.equal(d.sent.length, 2)
  assert.equal(d.canUndo.value, false)
})

test('only the latest accepted edit is reversible, including an addition to an empty draft', async t => {
  const d = draft(t, [])
  await d.edit('add', b)
  d.undo()
  await nextTick()
  assert.deepEqual(d.props.deck.cards, [])
  await d.edit('add', a)
  await d.edit('add', c)
  d.ignore()
  await d.edit('add', b)
  d.undo()
  assert.deepEqual(d.sent.at(-1), [a])
})

test('external deck and ownership changes invalidate undo, even when restored later', async t => {
  for (const change of [
    p => { p.deck.name = 'Б' },
    p => { p.deck = { ...p.deck, cards: [...p.deck.cards] } },
    p => { p.deck.cards.reverse() },
    p => { p.owned = { ...p.owned } },
    p => { p.owned[a] = 1 },
    p => { p.owned = undefined },
  ]) {
    const d = draft(t)
    await d.edit('remove', a)
    assert.ok(d.canUndo.value)
    change(d.props)
    await nextTick()
    assert.equal(d.canUndo.value, false)
    d.undo()
    assert.equal(d.sent.length, 1)
  }
})

test('browse mode cannot emit edits or bring back an old undo after ownership returns', async t => {
  const d = draft(t)
  await d.edit('remove', b)
  const saved = d.props.owned
  d.props.owned = undefined
  await nextTick()
  d.commit([a])
  d.undo()
  d.props.owned = saved
  await nextTick()
  d.undo()
  assert.equal(d.sent.length, 1)
})
