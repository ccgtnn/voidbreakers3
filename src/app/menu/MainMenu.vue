<script setup lang="ts">
import { routeHref } from '../../shared/routes'
import type { Route } from '../../shared/routes'
import mirage from './art/vb2-mirage-20.webp'
import cult from './art/vb2-cult-20.webp'
import sun from './art/vb2-sun-20.webp'
const tiles: { route: Route; title: string; subtitle: string; image?: string; symbol: string }[] = [
  { route: 'collection', title: 'Коллекция', subtitle: 'Карты и фракции', image: cult, symbol: '◈' },
  { route: 'decks', title: 'Колоды', subtitle: 'Подготовка к битве', image: sun, symbol: '▱' },
  { route: 'village', title: 'Поселение', subtitle: 'Развитие и ресурсы', symbol: '⌂' },
  { route: 'terminal', title: 'Терминал', subtitle: 'Журнал и задания', symbol: '▤' },
]
</script>
<template>
  <main class="menu">
    <header class="topbar">
      <a class="brand" href="#/" aria-label="Voidbreakers III — главное меню"><span class="brand-mark">✦</span> VOIDBREAKERS <b>III</b></a>
      <a :href="routeHref('settings')" class="settings-link" aria-label="Настройки"><span aria-hidden="true">⚙</span><span class="settings-label">Настройки</span></a>
    </header>
    <a class="hero" :href="routeHref('battle')" :style="{ '--hero-art': 'url('+mirage+')' }">
      <div class="hero-content">
        <div class="hero-kicker">VOIDBREAKERS III</div>
        <h1>Сражение</h1>
        <p>Вступи в бой за пределами известного.</p>
        <span class="battle-button">К бою <span aria-hidden="true">→</span></span>
        <small class="hero-note">В разработке</small>
      </div>
    </a>
    <nav class="tiles" aria-label="Разделы игры">
      <a v-for="tile in tiles" :key="tile.route" :href="routeHref(tile.route)" class="tile" :class="{ 'has-art': tile.image }" :style="tile.image ? { '--tile-art': 'url('+tile.image+')' } : undefined">
        <span class="tile-symbol" aria-hidden="true">{{ tile.symbol }}</span>
        <span class="tile-content"><strong>{{ tile.title }}</strong><small>{{ tile.subtitle }}</small></span>
        <span class="tile-arrow" aria-hidden="true">›</span>
      </a>
    </nav>
    <footer class="menu-footer"><span>Версия 0.1.0</span><span>Ранняя разработка</span></footer>
  </main>
</template>
<style scoped>
.menu{width:min(100% - 44px,1100px);margin:auto;position:relative;padding:24px 0 max(28px,env(safe-area-inset-bottom))}
.topbar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:22px}
.brand{display:inline-flex;align-items:center;gap:9px;font-weight:800;letter-spacing:.12em;font-size:13px;color:#e9e2cf;white-space:nowrap}
.brand-mark{color:var(--accent);font-size:23px}.brand b{color:var(--accent)}
.settings-link{display:flex;align-items:center;gap:7px;min-height:44px;padding:0 13px;color:#c9cfdd;border:1px solid var(--line);border-radius:12px;font-size:13px}
.settings-link span:first-child{font-size:20px}
.hero{isolation:isolate;display:flex;min-height:365px;align-items:center;border:1px solid #827453;border-radius:22px;overflow:hidden;position:relative;background:#161d2d;box-shadow:0 10px 60px #0007}
.hero::before{content:"";position:absolute;inset:0;z-index:-2;background-image:var(--hero-art);background-size:cover;background-position:center 42%}
.hero::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#0d111ef8 0%,#111825e9 27%,#11182590 51%,#0c11151a 85%),linear-gradient(0deg,#10142280,transparent 45%)}
.hero-content{padding:42px;max-width:620px}
.hero-kicker{font-size:12px;color:#d8bd83;font-weight:700;letter-spacing:.22em}
h1{font-family:Georgia,serif;font-size:clamp(44px,7vw,82px);font-weight:500;line-height:1.02;letter-spacing:-.04em;margin:16px 0 10px;text-shadow:0 2px 20px #0009}
.hero p{font-size:16px;line-height:1.45;color:#d2d6df;margin:0 0 25px}
.battle-button{display:inline-flex;gap:44px;align-items:center;font-weight:800;color:#171516;background:linear-gradient(120deg,#ecce8d,#bf9655);padding:13px 22px;border-radius:10px;min-height:48px;box-shadow:0 5px 20px #c29b5730}
.hero-note{display:block;color:#c2bba9;margin-top:12px;font-size:12px}
.tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:17px}
.tile{isolation:isolate;position:relative;overflow:hidden;display:flex;align-items:center;gap:15px;min-height:112px;padding:20px;border:1px solid var(--line);border-radius:16px;background:linear-gradient(115deg,#1e2733,#151c29)}
.tile.has-art::before{content:"";position:absolute;z-index:-2;inset:0;background-image:var(--tile-art);background-position:right 35%;background-size:cover}
.tile.has-art::after{content:"";position:absolute;z-index:-1;inset:0;background:linear-gradient(90deg,#161c29fa 4%,#161c29e8 38%,#12182465 80%,#12182460)}
.tile-symbol{display:grid;place-items:center;width:42px;height:42px;flex-shrink:0;border:1px solid #d9bc7540;border-radius:11px;background:#151c28c0;color:var(--accent);font-size:27px}
.tile-content{min-width:0;flex:1}.tile strong{display:block;font-size:20px;line-height:1.15;color:#f1e9db}.tile small{display:block;color:#c7c7d1;line-height:1.35;margin-top:7px;font-size:12px}.tile-arrow{font-size:26px;color:#ddc491}
.menu-footer{display:flex;justify-content:space-between;gap:12px;margin-top:22px;color:var(--muted);font-size:11px}
@media(max-width:560px){
.menu{width:calc(100% - 28px);padding-top:max(13px,env(safe-area-inset-top))}
.topbar{margin-bottom:13px}.brand{font-size:11px;gap:6px}.settings-label{display:none}.settings-link{padding:0 12px}
.hero{min-height:315px;align-items:flex-end;border-radius:17px}.hero::before{background-position:64% 34%}.hero::after{background:linear-gradient(0deg,#111724f2 0%,#111724ad 38%,#10162315 95%),linear-gradient(90deg,#121a2870,transparent 70%)}
.hero-content{padding:20px}.hero-kicker{font-size:10px}h1{font-size:46px;margin:8px 0}.hero p{font-size:13px;margin-bottom:14px}.battle-button{padding:10px 17px;min-height:43px;gap:34px}
.tiles{gap:10px;margin-top:12px}.tile{min-height:116px;padding:12px;gap:6px;align-items:flex-end}.tile-symbol{display:none}.tile-content{position:relative}.tile strong{font-size:17px}.tile small{font-size:11px;line-height:1.2;margin-top:5px}.tile-arrow{font-size:22px}.tile.has-art::after{background:linear-gradient(0deg,#151e2ef6 0%,#151e2eb3 35%,#151e2e20 100%)}.tile:not(.has-art){align-items:center}.tile:not(.has-art) .tile-symbol{display:grid;width:27px;height:29px;font-size:20px;border:none;background:none}
.menu-footer{margin-top:15px}
}
@media(max-width:345px){.tiles{grid-template-columns:1fr}.tile{min-height:84px}.hero{min-height:290px}}
</style>
