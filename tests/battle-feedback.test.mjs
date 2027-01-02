import test from 'node:test'
import assert from 'node:assert/strict'
import { eventFeedback } from '../src/modules/battle-view/eventFeedback.ts'
import { startBattle, dispatch, getLegalActions, project } from '../src/modules/battle/index.ts'
import { starterCatalog as c, CARD_CATALOG_VERSION } from '../src/modules/cards/index.ts'
const make=(a,b)=>startBattle(c,{matchId:'feedback',catalogVersion:CARD_CATALOG_VERSION,decks:[[...a,...Array(20).fill('VB2-067')],[...b,...Array(20).fill('VB2-067')]],seed:42,shuffle:false})
function step(s,predicate){const a=getLegalActions(c,s,s.active).find(predicate);assert.ok(a);const r=dispatch(c,s,a);assert.ok(r.ok);return r.state}
const end=s=>step(s,a=>a.kind==='end')
test('one event batch keeps simultaneous damage and death feedback, and attack source UID',()=>{
 let s=make(['VB2-067'],['VB2-068'])
 s=step(s,a=>a.kind==='play'&&a.slot===0)
 s=end(s);s=step(s,a=>a.kind==='play'&&a.slot===0)
 s=end(s);s=step(s,a=>a.kind==='attack'&&a.target.kind==='unit')
 const f=eventFeedback(project(s,0).events,c)
 assert.equal(f.attackers.size,1)
 assert.ok(f.marks.get('1:0').some(m=>m.kind==='damage'&&m.label==='−1'))
 assert.ok(f.log.some(s=>s.includes('атака')))
 s=end(s);s=step(s,a=>a.kind==='attack'&&a.target.kind==='unit')
 const next=eventFeedback(project(s,0).events,c)
 assert.deepEqual(next.marks.get('1:0').map(m=>m.kind),['damage','death'])
 assert.ok(next.log.some(s=>s.includes('Погиб')))
})
test('masked opponent draw does not reveal a card name and multiple summons stay on distinct slots',()=>{
 let s=make(['VB2-006'],['VB2-067'])
 s=end(s); const f=eventFeedback(project(s,0).events,c)
 assert.ok(f.log.some(line=>line==='Противник: добор карты'))
 assert.ok(f.log.every(line=>!line.includes('Детёныш')))
 s=end(end(end(s)))
 s=step(s,a=>a.kind==='play'&&a.slot===undefined)
 const marks=eventFeedback(project(s,0).events,c).marks
 assert.equal([...marks.values()].flat().filter(m=>m.kind==='summon').length,3)
})
