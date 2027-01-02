<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { CardDefinition } from '../../shared/contracts/cards.ts'

defineProps<{ card: CardDefinition; url?: string }>()
defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())

// A short dialog has no scroll range, so overscroll-behavior alone cannot
// stop a swipe from reaching the list. Leave pinch zoom and long text alone.
function containSwipe(event: TouchEvent) {
  const el = dialog.value
  if (el && event.touches.length === 1 && event.cancelable && el.scrollHeight <= el.clientHeight)
    event.preventDefault()
}
</script>

<template>
  <dialog ref="dialog" @touchmove="containSwipe" :aria-label="card.name" @close="$emit('close')" @click.self="dialog?.close()">
    <article>
      <img v-if="url" :src="url" alt="" decoding="async">
      <section>
        <h3>{{ card.name }}</h3>
        <div>
          Мана {{ card.cost }}
          <template v-if="card.kind === 'unit'"> · Атака {{ card.attack }} · Здоровье {{ card.health }}</template>
          <template v-else> · Заклинание</template>
        </div>
        <p>{{ card.text || 'Без способности.' }}</p>
      </section>
      <button autofocus aria-label="Закрыть просмотр" @click="dialog?.close()">×</button>
    </article>
  </dialog>
</template>

<style scoped>
dialog{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;padding:12px;border:0;
  background:transparent;color:inherit;overscroll-behavior:contain;overflow:auto}
dialog[open]{display:flex}
dialog::backdrop{background:#050913de}
article{margin:auto;position:relative;background:#151e2e;width:min(100%,390px);border:1px solid #9c855c;
  border-radius:16px;overflow:hidden;overflow-wrap:anywhere;box-shadow:0 16px 60px #0009}
img{display:block;width:100%;max-height:45dvh;object-fit:contain;background:#0b101a}
section{padding:18px}
h3{font:500 26px/1.12 Georgia,serif;margin:0 0 10px}
article:not(:has(img)) h3{padding-right:42px}
div{font-size:14px;color:#aed7ff}
p{line-height:1.5;margin:12px 0 0;font-size:16px}
button{position:absolute;right:8px;top:8px;background:#0a101fef;color:white;font-size:26px;
  border:1px solid #adbad0;width:44px;height:44px;cursor:pointer;border-radius:50%}
button:focus-visible{outline:2px solid var(--accent)}
</style>
