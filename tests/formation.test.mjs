import test from 'node:test'
import assert from 'node:assert/strict'
import {createCatalog} from '../src/shared/contracts/catalog.ts'
import {frontRow,other} from '../src/shared/contracts/battle.ts'
import {catalog,prism,helios,fresh,setup,play,end,opponent,legal,run} from './fixtures/formation/scene.ts'

for(const side of [0,1]){
 const foe=other(side),target={kind:'row',side:foe,row:frontRow(foe)},base=4*target.row
 const hp=s=>s.sides[foe].board.slice(base,base+2).map(u=>u?.health??0)
 test('Prism row spell bonus is mirrored, only applies up front: side '+side,()=>{
  let s=play(setup('prism-front',side),'VB2-034',undefined,target)
  assert.deepEqual(hp(s),[3,1])
  s=play(setup('prism-back',side),'VB2-034',undefined,target)
  assert.deepEqual(hp(s),[4,2])
  s=play(setup('prism-front',side),'VB2-041',undefined,{kind:'unit',side:foe,slot:base})
  assert.deepEqual(hp(s),[3,4])
 })
 test('Prism rear reaction occurs before thaw, only for frozen enemies: side '+side,()=>{
  let s=play(setup('prism-back',side),'VB2-024',undefined,target)
  s=end(s);assert.deepEqual(hp(s),[6,4])
  s=end(s);assert.deepEqual(hp(s),[4,2])
  assert.ok(s.sides[foe].board.filter(Boolean).every(u=>!u.frozenUntil))
  assert.equal(s.sides[foe].board[4*frontRow(side)+1].health,7)
  s=end(end(s));assert.deepEqual(hp(s),[4,2])
  s=play(setup('prism-front',side),'VB2-024',undefined,target)
  s=end(end(s));assert.deepEqual(hp(s),[6,4])
 })
 test('Helios consumes shields and rewards only shielded allies, once: side '+side,()=>{
  let s=end(end(setup('helios-intact',side)))
  const rewarded=s.sides[side].board.filter(u=>u?.flurry)
  assert.equal(rewarded.length,4)
  for(const u of rewarded){
   assert.equal(u.ward,false);assert.equal(u.attack,catalog[u.cardId].attack+2);assert.equal(u.health,catalog[u.cardId].health+2)
  }
  assert.equal(s.sides[side].board.filter(u=>u?.ward).length,0)
  assert.equal(s.events.filter(e=>e.kind==='wardBreak').length,4)
  assert.equal(s.events.filter(e=>e.kind==='flurry').length,4)
  assert.equal(s.events.filter(e=>e.kind==='damage').length,0)
  assert.equal(s.sides[side].board.find(u=>u?.cardId===helios.id).attack,4)
  assert.equal(s.sides[side].board.find(u=>u?.cardId==='VB2-076').attack,3)
  const slot=4*frontRow(side)
  for(let i=0;i<2;i++)s=run(s,legal(s).find(a=>a.kind==='attack'&&a.source.slot===slot&&a.target.kind==='hero'))
  assert.equal(legal(s).filter(a=>a.kind==='attack'&&a.source.slot===slot).length,0)
  s=end(end(s));assert.equal(s.sides[side].board[slot].attack,5)
  assert.equal(s.events.filter(e=>e.kind==='flurry').length,0)
 })
 test('Breaking one shield stops the entire Helios reward: side '+side,()=>{
  const s=end(opponent(end(setup('helios-broken',side)),'helios-broken',side))
  assert.equal(s.sides[side].board.filter(u=>u?.ward).length,3)
  assert.equal(s.sides[side].board.filter(u=>u?.flurry).length,0)
  assert.equal(s.events.filter(e=>e.kind==='buff'||e.kind==='flurry').length,0)
 })
}
test('Prism applies to wounded damage and sequence damage, not to freeze itself',()=>{
 const t={kind:'row',side:1,row:1}
 let s=play(setup('prism-front'),'VB2-041',undefined,{kind:'unit',side:1,slot:4})
 s=play(s,'VB3-AIR-04',undefined,t)
 assert.equal(s.sides[1].board[4],null)
 assert.equal(s.sides[1].board[5].health,2)
 s=play(setup('prism-front'),'VB3-AIR-03',undefined,t)
 assert.equal(s.sides[1].board[4].health,4)
 assert.ok(s.sides[1].board[4].frozenUntil)
})
test('Prism aura disappears on death',()=>{
 let s=setup('prism-front')
 // A test position with the prism wounded, then hit with a legal spell.
 s.sides[0].board[1].health=3
 // Give opponent the existing damage spell in hand for this specific test.
 s.sides[1].hand.push({uid:s.nextUid++,cardId:'VB2-041'})
 s=end(s);s=play(s,'VB2-041',undefined,{kind:'unit',side:0,slot:1});s=end(s)
 s=play(s,'VB2-034',undefined,{kind:'row',side:1,row:1})
 assert.equal(s.sides[1].board[4].health,4)
})
test('Catalog rejects invalid new contract values',()=>{
 assert.throws(()=>createCatalog([{...prism,frontRowSpellDamage:0}]),/front row spell aura/)
 assert.throws(()=>createCatalog([{...prism,abilities:[{...prism.abilities[0],row:'middle'}]}]),/ability row/)
 assert.throws(()=>createCatalog([{...helios,abilities:[{...helios.abilities[0],on:'deploy'}]}]),/formation/i)
 assert.throws(()=>createCatalog([{...prism,abilities:[{on:'turnEnd',effect:{kind:'heal',scope:'enemyFrozenUnits',amount:2}}]}]),/frozen enemies/)
})
