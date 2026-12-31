<script setup lang="ts">
import { computed } from 'vue'
import type { CardId, Catalog } from '../../shared/contracts/cards.ts'
import { manaCurve } from './mana.ts'

const props = defineProps<{ catalog: Catalog; cards: readonly CardId[] }>()
const curve = computed(() => manaCurve(props.catalog, props.cards))
</script>

<template>
  <figure aria-label="Кривая маны">
    <figcaption>Кривая маны <span>Всего карт — {{ curve.total }}</span></figcaption>
    <ol>
      <li v-for="bucket in curve.buckets" :key="bucket.label" :class="{ empty: !bucket.count }"
        :aria-label="'Мана ' + bucket.label + ', карт ' + bucket.count">
        <b>{{ bucket.count }}</b>
        <span class="bar" :style="{ height: 32 * bucket.count / curve.peak + 'px' }"></span>
        <span class="cost">{{ bucket.label }}</span>
      </li>
    </ol>
    <div v-if="curve.unknown">Неизвестные ID — {{ curve.unknown }} из {{ curve.total }}</div>
  </figure>
</template>

<style scoped>
figure{margin:0 0 14px;padding:10px 12px;background:linear-gradient(130deg,#1c273b,#141a28);border:1px solid var(--line);border-radius:12px}
figcaption{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px;color:var(--accent);font-weight:600;font-size:14px}
figcaption span{color:#d6deea;font-weight:400}
ol{display:grid;min-height:74px;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);list-style:none;padding:0;margin:7px 0 0;align-items:end}
li{display:flex;flex-direction:column;align-items:center;font-size:13px;font-variant-numeric:tabular-nums}
b{color:#fff;margin-bottom:3px}
.empty b{color:#aeb9cc;font-weight:400}
.bar{width:min(62%,30px);background:linear-gradient(#9fe1ff,#3676c7);border-radius:4px 4px 0 0}
.cost{width:100%;text-align:center;padding-top:4px;border-top:1px solid #556989;color:#b0d9ff;font-weight:600}
div{font-size:13px;color:#ffc49d;margin-top:6px}
</style>
