import test from 'node:test'
import assert from 'node:assert/strict'
import { parseRoute, routeHref, routes } from '../src/shared/routes.ts'
import { normalizePreferences, loadPreferences, savePreferences, defaultPreferences, SETTINGS_KEY } from '../src/modules/settings/preferences.ts'
import { checkTree, importsOf, violation } from '../scripts/boundaries.mjs'
test('Each menu route round-trips',()=>{for(const route of Object.keys(routes)) assert.equal(parseRoute(routeHref(route)),route)})
test('Unknown hash falls back to menu',()=>{for(const h of ['','#/unknown','#/__proto__','#/constructor'])assert.equal(parseRoute(h),'menu')})
test('Deep-link route ignores query',()=>assert.equal(parseRoute('#/collection?sort=name'),'collection'))
test('Normalization clamps volume and rejects invalid values',()=>{
  assert.deepEqual(normalizePreferences({volume:142,reducedMotion:true}),{volume:100,reducedMotion:true})
  assert.deepEqual(normalizePreferences({volume:-5,reducedMotion:'yes'}),{volume:0,reducedMotion:false})
  assert.deepEqual(normalizePreferences({volume:Infinity}),defaultPreferences())
})
test('Settings storage is versioned and persistent',()=>{
  const m=new Map(), storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}
  assert.equal(savePreferences(storage,{volume:12,reducedMotion:true}),true)
  assert.ok(m.has(SETTINGS_KEY))
  assert.deepEqual(loadPreferences(storage),{volume:12,reducedMotion:true})
})
test('Malformed or unavailable storage is recoverable',()=>{
  const storage={getItem:()=>'{',setItem:()=>{throw Error('quota')}}
  assert.deepEqual(loadPreferences(storage),defaultPreferences())
  assert.equal(savePreferences(storage,defaultPreferences()),false)
  assert.deepEqual(loadPreferences(undefined),defaultPreferences())
})
test('Production source satisfies module boundaries',()=>assert.deepEqual(checkTree(),[]))
test('Cross-feature and feature-to-app imports are rejected',()=>{
  assert.ok(violation('src/modules/battle/x.ts','../collection/index'))
  assert.ok(violation('src/modules/battle/x.ts','../../app/App.vue'))
  assert.ok(violation('src/shared/x.ts','../modules/settings'))
})
test('App may use public feature API, not internals',()=>{
  assert.equal(violation('src/app/App.vue','../modules/settings'),null)
  assert.ok(violation('src/app/App.vue','../modules/settings/preferences'))
  assert.equal(violation('src/modules/settings/index.ts','./preferences'),null)
})
test('Dynamic and type imports cannot bypass boundaries',()=>{
  assert.deepEqual(importsOf("import('../other/index'); type T=import('../third/internal').T; import(x)",'X.vue.ts'),['../other/index','../third/internal','<dynamic>'])
  assert.ok(violation('src/modules/settings/index.ts','<dynamic>'))
  assert.ok(violation('src/modules/settings/index.ts','@/modules/other'))
})
test('Vue script imports are inspected',()=>assert.deepEqual(importsOf('<template>Test</template><script setup lang="ts">import { x } from "../test";</script>','X.vue'),['../test']))

test('Every destination appears exactly once in main navigation', async ()=>{
  const {featuredTiles,utilityTiles}=await import('../src/app/menu/entries.ts')
  const destinations=['battle','settings',...featuredTiles.map(x=>x.route),...utilityTiles.map(x=>x.route)]
  assert.equal(new Set(destinations).size,destinations.length)
  assert.deepEqual(destinations.sort(),Object.keys(routes).filter(x=>x!=='menu').sort())
})
test('Campaigns and expedition have independent deep links',()=>{
  assert.equal(parseRoute('#/campaigns'),'campaigns')
  assert.equal(parseRoute('#/expedition'),'expedition')
  assert.notEqual(routeHref('campaigns'),routeHref('expedition'))
})
