import { computed, nextTick, shallowRef, toRaw, watch } from 'vue'
import type { CardId } from '../../shared/contracts/cards.ts'
import type { DeckContext } from './composition.ts'

type Cards = readonly CardId[]
type Draft = Pick<DeckContext, 'owned'> & {
  readonly deck: { readonly name: string; readonly cards: Cards }
}

export function useDeckUndo(props: Draft, send: (cards: Cards) => void) {
  const previous = shallowRef<Cards>()
  let pending: { before: Cards; after: Cards; name: string } | undefined

  // Invalidate even when quantities change in place or ownership disappears.
  watch(() => props.owned, () => {
    previous.value = undefined
    pending = undefined
  }, { deep: true })

  watch(() => props.deck, deck => {
    // Only the exact array returned by the parent acknowledges our edit.
    // An external replacement with identical IDs must not inherit history.
    previous.value = pending && deck.name === pending.name && toRaw(deck.cards) === pending.after
      ? pending.before : undefined
    pending = undefined
  }, { deep: true })

  function commit(cards: Cards) {
    if (!props.owned || cards === props.deck.cards) return
    const edit = { before: [...props.deck.cards], after: cards, name: props.deck.name }
    pending = edit
    send(cards)
    // An ignored event must neither replace history nor match a future switch.
    nextTick(() => { if (pending === edit) pending = undefined })
  }

  function undo() {
    if (!props.owned || !previous.value) return
    const cards = previous.value
    previous.value = undefined
    pending = undefined
    send(cards)
  }

  return { commit, undo, canUndo: computed(() => !!props.owned && !!previous.value) }
}
