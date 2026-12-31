<script setup lang="ts">
import type { Preferences } from './preferences'
const props = defineProps<{ value: Preferences; persisted: boolean }>()
const emit = defineEmits<{ change: [value: Preferences] }>()
function setVolume(event: Event) {
  emit('change', { ...props.value, volume: Number((event.target as HTMLInputElement).value) })
}
function setMotion(event: Event) {
  emit('change', { ...props.value, reducedMotion: (event.target as HTMLInputElement).checked })
}
</script>
<template>
  <section class="settings-panel" aria-label="Настройки игры">
    <h2>Доступность</h2>
    <label class="setting-row">
      <span><strong>Уменьшить движение</strong><small>Отключает декоративные переходы интерфейса.</small></span>
      <input type="checkbox" :checked="value.reducedMotion" @change="setMotion">
    </label>
    <h2>Звук</h2>
    <label class="volume-row"><span>Громкость <strong>{{ value.volume }}%</strong></span>
      <input type="range" min="0" max="100" :value="value.volume" @input="setVolume">
    </label>
    <p class="hint">Звуковая система появится позже. Значение уже сохраняется.</p>
    <p role="status" class="hint">{{ persisted ? 'Настройки сохранены на этом устройстве.' : 'Хранилище недоступно — настройки действуют до закрытия игры.' }}</p>
  </section>
</template>
<style scoped>
.settings-panel{max-width:700px;margin:auto;padding:24px;border:1px solid var(--line);border-radius:20px;background:#181d28}
h2{font-size:15px;letter-spacing:.08em;color:var(--accent);margin:0 0 17px;text-transform:uppercase}
h2:not(:first-child){margin-top:34px}.setting-row{display:flex;align-items:center;justify-content:space-between;gap:20px}
.setting-row small{display:block;margin-top:7px;color:var(--muted);line-height:1.5}.setting-row input{width:24px;height:24px;accent-color:var(--accent)}
.volume-row{display:grid;gap:12px}.volume-row span{display:flex;justify-content:space-between}.volume-row input{width:100%;accent-color:var(--accent)}.hint{font-size:13px;line-height:1.5;color:var(--muted)}
</style>
