<script setup lang="ts">
import {install, installGame, offline} from "../install"
import { routes, routeHref } from '../../shared/routes'
import { featuredTiles, utilityTiles } from './entries'
import mirage from './art/vb2-mirage-20.webp'
import cult from './art/vb2-cult-20.webp'
import sun from './art/vb2-sun-20.webp'
const featuredArt = { campaigns: sun, expedition: cult } as const
const version = import.meta.env.VITE_GAME_VERSION
</script>
<template>
  <main class="menu">
    <header class="topbar">
      <a class="brand" href="#/" aria-label="Voidbreakers III — главное меню"><span class="brand-mark">✦</span> VOIDBREAKERS <b>III</b></a>
      <a :href="routeHref('settings')" class="settings-link" aria-label="Настройки"><span aria-hidden="true">⚙︎</span><span class="settings-label">Настройки</span></a>
    </header>
    <a class="hero" :href="routeHref('battle')" :style="{ '--hero-art': 'url('+mirage+')' }">
      <div class="hero-content">
        <span class="hero-kicker">КАРТОЧНЫЙ БОЙ</span>
        <h1>Сражение</h1>
        <p>Вступи в бой за пределами известного.</p>
        <span class="battle-button">К бою <span aria-hidden="true">→</span></span>
      </div>
    </a>
    <nav aria-label="Игровые режимы" class="featured">
      <a v-for="tile in featuredTiles" :key="tile.route" :href="routeHref(tile.route)" class="feature-tile" :class="tile.route" :style="{ '--tile-art': 'url('+featuredArt[tile.route]+')' }">
        <div class="feature-content"><strong>{{ routes[tile.route] }}</strong><small>{{ tile.subtitle }}</small></div>
        <span class="feature-arrow" aria-hidden="true">→</span>
      </a>
    </nav>
    <nav class="utilities" aria-label="Управление и развитие">
      <a v-for="tile in utilityTiles" :key="tile.route" :href="routeHref(tile.route)" class="tile">
        <span class="tile-symbol" aria-hidden="true">{{ tile.symbol }}</span>
        <span class="tile-content"><strong>{{ routes[tile.route] }}</strong><small>{{ tile.subtitle }}</small></span>
        <span class="tile-arrow" aria-hidden="true">›</span>
      </a>
    </nav>
    <footer class="menu-footer"><span>Версия {{ version }}</span><button v-if="install" class="install" @click="installGame">Установить игру</button><span role="status">{{offline || "Ранняя разработка"}}</span></footer>
  </main>
</template>
<style scoped>
.menu-footer{flex-wrap:wrap;align-items:center;gap:6px}.install{background:#ecc988;color:#151523;border:0;border-radius:9px;padding:11px 13px;font-weight:700;cursor:pointer}
.menu{width:min(100% - 44px,1100px);margin:auto;position:relative;padding:24px 0 max(28px,env(safe-area-inset-bottom))}
.topbar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px}
.brand{display:inline-flex;align-items:center;gap:9px;font-weight:800;letter-spacing:.12em;font-size:13px;color:#e9e2cf;white-space:nowrap}
.brand-mark{color:var(--accent);font-size:23px}.brand b{color:var(--accent)}
.settings-link{display:flex;align-items:center;gap:7px;min-height:44px;padding:0 13px;color:#c9cfdd;border:1px solid var(--line);border-radius:12px;font-size:13px}
.settings-link span:first-child{font-size:20px}
.hero{isolation:isolate;display:flex;min-height:330px;align-items:center;border:1px solid #827453;border-radius:22px;overflow:hidden;position:relative;background:#161d2d;box-shadow:0 10px 60px #0007}
.hero::before{content:"";position:absolute;inset:0;z-index:-2;background-image:var(--hero-art);background-size:cover;background-position:center 42%}
.hero::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#0d111ef8 0%,#111825e9 27%,#11182590 51%,#0c11151a 85%),linear-gradient(0deg,#10142280,transparent 45%)}
.hero-content{padding:42px;max-width:620px}
.hero-kicker{font-size:12px;color:#d8bd83;font-weight:700;letter-spacing:.18em}
h1{font-family:Georgia,serif;font-size:clamp(44px,7vw,76px);font-weight:500;line-height:1.02;letter-spacing:-.04em;margin:12px 0 10px;text-shadow:0 2px 20px #0009}
.hero p{font-size:16px;line-height:1.45;color:#d2d6df;margin:0 0 25px}
.battle-button{display:inline-flex;gap:44px;align-items:center;font-weight:800;color:#171516;background:linear-gradient(120deg,#ecce8d,#bf9655);padding:13px 22px;border-radius:10px;min-height:48px;box-shadow:0 5px 20px #c29b5730}
.featured{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:14px}
.feature-tile{display:flex;isolation:isolate;position:relative;overflow:hidden;align-items:flex-end;min-height:164px;padding:20px;border:1px solid #76664b;border-radius:16px;background:#222b37}
.feature-tile.expedition{border-color:#52657e}
.feature-tile::before{content:"";position:absolute;inset:0;z-index:-2;background-image:var(--tile-art);background-position:64% 37%;background-size:cover}
.feature-tile::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(0deg,#101722fa 0%,#121827c2 30%,#10172215 100%),linear-gradient(90deg,#10172280,transparent 80%)}
.feature-content{flex:1;min-width:0}.feature-content strong{display:block;font-family:Georgia,serif;font-weight:500;font-size:30px;line-height:1.03;color:#fff3d8}
.feature-content small{display:block;font-size:13px;color:#e0e1e7;margin-top:6px;line-height:1.35}.feature-arrow{font-size:24px;color:#f0d59c;margin-left:8px}
.utilities{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:14px}
.tile{position:relative;overflow:hidden;display:flex;align-items:center;gap:10px;min-height:88px;padding:14px;border:1px solid var(--line);border-radius:13px;background:linear-gradient(115deg,#1e2733,#151c29)}
.tile-symbol{display:grid;place-items:center;width:35px;height:35px;flex-shrink:0;border:1px solid #d9bc7538;border-radius:9px;background:#151c28c0;color:var(--accent);font-size:23px}
.tile-content{min-width:0;flex:1}.tile strong{display:block;font-size:17px;line-height:1.15;color:#f1e9db}.tile small{display:block;color:#c7c7d1;line-height:1.35;margin-top:5px;font-size:11px}.tile-arrow{font-size:22px;color:#ddc491}
.menu-footer{display:flex;justify-content:space-between;gap:12px;margin-top:18px;color:var(--muted);font-size:11px}
@media(max-width:850px){.utilities{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){
.menu{width:calc(100% - 28px);padding-top:max(13px,env(safe-area-inset-top))}
.topbar{margin-bottom:12px}.brand{font-size:11px;gap:6px}.settings-label{display:none}.settings-link{padding:0 12px}
.hero{min-height:270px;align-items:flex-end;border-radius:17px}.hero::before{background-position:64% 34%}.hero::after{background:linear-gradient(0deg,#111724f2 0%,#111724ad 38%,#10162315 95%),linear-gradient(90deg,#121a2870,transparent 70%)}
.hero-content{padding:18px}.hero-kicker{font-size:10px}h1{font-size:44px;margin:8px 0}.hero p{font-size:13px;margin-bottom:12px}.battle-button{padding:10px 17px;min-height:43px;gap:34px}
.featured{gap:10px;margin-top:10px}.feature-tile{min-height:142px;padding:12px;border-radius:13px}.feature-content strong{font-size:23px}.feature-content small{font-size:11px;line-height:1.25;min-height:2.5em}.feature-arrow{font-size:18px;margin-left:4px}
.utilities{gap:9px;margin-top:10px}.tile{min-height:78px;padding:10px;gap:6px}.tile-symbol{width:28px;height:30px;font-size:20px}.tile strong{font-size:15px}.tile small{font-size:10.5px;margin-top:4px}.tile-arrow{font-size:20px}.menu-footer{margin-top:14px}
}
@media(max-width:350px){.menu{width:calc(100% - 20px)}.feature-content strong{font-size:20px}.feature-tile{padding:9px}.feature-arrow{display:none}.tile{padding:8px}.tile-symbol{display:none}.tile strong{font-size:14px}.tile-arrow{display:none}}
</style>
