<script setup lang="ts">
import type { UnitView } from '../../shared/contracts/battle.ts'
import type { CardDefinition } from '../../shared/contracts/cards.ts'
defineProps<{unit:UnitView;card:CardDefinition;url?:string}>()
</script>
<template>
 <div class="unit-portrait" :class="{guard:card.kind==='unit'&&card.keywords?.includes('taunt'),shield:unit.ward,frost:unit.frozenUntil!==0}" :title="card.name">
  <img v-if="url" :src="url" alt="" draggable="false">
  <span v-if="card.kind==='unit'&&card.keywords?.includes('taunt')" class="unit-guard" title="Провокация">Провок.</span>
  <b class="unit-atk">{{unit.attack}}</b><b class="unit-hp" :class="{wounded:unit.health<unit.maxHealth}">{{Math.max(0,unit.health)}}</b>
  <small v-if="unit.armor" class="unit-armor">{{unit.armor}}</small>
 </div>
</template>
<style scoped>
.unit-portrait{position:relative;width:100%;height:100%;max-width:72px;max-height:72px;margin:auto;border:2px solid #b4a084;border-radius:44% 44% 28% 28%;background:#1c1c20;box-shadow:0 3px 5px #000b,inset 0 0 0 2px #1f2027;isolation:isolate}.unit-portrait img{width:100%;height:100%;object-fit:cover;object-position:center 40%;border-radius:inherit;pointer-events:none}.unit-portrait.guard{border:3px double #e2c38e;border-radius:30% 30% 36% 36%;box-shadow:0 0 7px #b9975877,0 3px 5px #000c}.unit-portrait.shield{box-shadow:0 0 10px 3px #ffd270}.unit-portrait.frost{filter:contrast(.85) saturate(.5);outline:2px solid #9dd6ef}.unit-atk,.unit-hp,.unit-armor{position:absolute;bottom:-3px;display:grid;place-items:center;width:23px;height:23px;border:1px solid #ead7b4;border-radius:50%;box-shadow:0 2px 4px #000b;text-shadow:0 1px 2px #000;font:bold 15px Georgia,serif;color:#fff}.unit-atk{left:-3px;background:linear-gradient(135deg,#e5b36b,#8c4a1d)}.unit-hp{right:-3px;background:linear-gradient(135deg,#e37e71,#802c35)}.unit-hp.wounded{color:#ffd2a7}.unit-armor{bottom:22px;right:-3px;background:#435b75;width:19px;height:19px;font-size:11px}.unit-guard{position:absolute;top:-4px;left:50%;transform:translateX(-50%);background:#232321;color:#f4d798;border:1px solid #bba16d;border-radius:8px;padding:1px 4px;font-size:8px;line-height:1.2;white-space:nowrap}
</style>
