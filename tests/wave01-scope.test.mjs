import test from 'node:test'
import assert from 'node:assert/strict'
import { lanes,allowed,violations,checkpointFor,parentFor,GAME_BASE,FIRST_CHECKPOINT } from '../scripts/check-wave01-scope.mjs'
const [a,b,c,d,e]=Object.keys(lanes)
const row=(path,old='000000',next='100644',status='A')=>`:${old} ${next} aa bb ${status}\0${path}\0`
test('wave01 has exactly five disjoint write scopes in supplemental checkpoint',()=>{
 assert.equal(Object.keys(lanes).length,5)
 const samples=[
  [a,'src/modules/cards/packs/collegium/index.ts','tests/wave01-astra1-cards.test.mjs','docs/wave01/astra1.md'],
  [b,'src/modules/collection/index.ts','src/modules/decks/index.ts','tests/wave01-astra2-decks.test.mjs'],
  [c,'src/modules/opponent/index.ts','tests/wave01-astra3-opponent.test.mjs'],
  [d,'src/modules/campaign/index.ts','tests/wave01-astra4-campaign.test.mjs'],
  [e,'src/modules/village/index.ts','tests/wave01-astra5-village.test.mjs','docs/wave01/astra5.md']
 ]
 for(const [owner,...paths] of samples)for(const file of paths)for(const lane of Object.keys(lanes))
  assert.equal(allowed(lane,file),lane===owner)
})
test('app, shared, existing packs, baseline tests, scripts, CI and scope configuration belong to no lane',()=>{
 const common=['src/app/App.vue','src/app/battle/opponent.ts','src/shared/contracts/battle.ts','src/modules/battle/engine.ts','src/modules/battle-view/BattleArena.vue','src/modules/cards/index.ts','src/modules/cards/art.ts','src/modules/cards/packs/legions.ts','tests/battle.test.mjs','scripts/check-wave01-scope.mjs','tests/wave01-scope.test.mjs','.github/workflows/wave01-scope.yml','package.json','package-lock.json','AGENTS.md','docs/parallel-wave-01.md']
 for(const file of common)for(const branch of Object.keys(lanes))assert.equal(allowed(branch,file),false,file)
})
test('scope checks real git raw record shape and flags deletion/rename across a boundary',()=>{
 assert.deepEqual(violations(a,row('src/modules/cards/packs/collegium/index.ts')),[])
 const diff=row('src/modules/cards/packs/legions.ts','100644','000000','D')+row('src/modules/cards/packs/collegium/index.ts')
 assert.match(violations(a,diff).join('\n'),/OUTSIDE SCOPE.*legions/)
 assert.match(violations(b,row('src/modules/collection/link','000000','120000')).join('\n'),/NON-REGULAR/)
 assert.throws(()=>violations('main',''),/Unknown/)
})
test('lookalike prefixes, traversal, and non-test files do not pass',()=>{
 for(const f of ['src/modules/collection-other/index.ts','src/modules/collection/../battle/engine.ts','tests/wave01-astra2-escape.sh','docs/wave01/astra2.md.bak','src/modules/decks//index.ts'])assert.equal(allowed(b,f),false,f)
 assert.equal(allowed(b,'tests/fixtures/wave01/astra2/seed.json'),true)
 assert.throws(()=>violations(b,':bad'),/Malformed/)
})

test('the fifth lane has a supplemental frozen checkpoint; the first four retain their original base',()=>{
 for(const branch of [a,b,c,d]){
  assert.equal(checkpointFor(branch),'checkpoint/wave01')
  assert.equal(parentFor(branch),GAME_BASE)
 }
 assert.equal(checkpointFor(e),'checkpoint/wave01-village')
 assert.equal(parentFor(e),FIRST_CHECKPOINT)
 assert.deepEqual(violations(e,row('src/modules/village/production.ts')),[])
 for(const f of ['src/modules/campaign/index.ts','src/modules/economy/index.ts','src/app/App.vue','src/shared/contracts/rewards.ts','docs/parallel-wave-01-village.md'])
  assert.match(violations(e,row(f)).join('\n'),/OUTSIDE SCOPE/)
})
