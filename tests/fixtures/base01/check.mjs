import assert from 'node:assert/strict'
import {position,positions,run,match,facing} from './scene.mjs'
const expected=[[[21,24,4],[24,24,2]],[[24,18,5],[24,8,6]],[[24,17,5],[24,19,3]]]
for(const [index,{lines}] of positions.entries()){
 const initial=position(index)
 for(const [branch,line] of lines.entries()){
  const s=run(initial,line)
  assert.equal(s.active,1-initial.active)
  assert.equal(s.winner,null)
  assert.deepEqual([...s.sides.map(f=>f.health),s.sides[0].board.filter(Boolean).length],expected[index][branch])
 }
}
const a=position(0)
assert(!match(a,'223:5:er0')&&!match(a,'223:4:ar1'))
for(const row of [0,1]){
 const s=run(a,'223:5:ar'+row)
 assert.equal(s.sides[0].board[5].cardId,'VB2-223')
 assert.deepEqual(s.sides[0].board.flatMap((u,i)=>u?.ward?[i]:[]),row?[4,5]:[0,1,2])
}
const b=position(1),ui=facing(b)
assert(!match(b,'24::ar1'))
assert.deepEqual(ui.original(ui.legal.find(a=>a.handUid===match(b,'24::er1').handUid&&a.target?.row===1)),match(b,'24::er1'))
const ice=run(b,'24::er1')
assert.deepEqual(ice.sides[0].board.flatMap((u,i)=>u?.frozenUntil?[i]:[]),[4,5])
const fire=run(ice,'34::er0')
assert.deepEqual(fire.events.filter(e=>e.kind==='damage').map(e=>e.target.slot),[0,1,2,3])
assert.deepEqual(fire.sides[0].board.slice(4),ice.sides[0].board.slice(4))
const frozen=run(ice,'end')
assert(!match(frozen,'hit:4:eh')&&!match(frozen,'hit:5:eh'))
assert(run(frozen,'end').sides[0].board.every(u=>!u?.frozenUntil))
const z=position(2),after=run(z,'106')
assert.deepEqual(after.events.filter(e=>e.kind==='summon').map(e=>e.target.slot),[3,7])
z.sides[0].board.forEach((u,i)=>{
 const v=after.sides[0].board[i]
 if(u)assert.deepEqual([v.uid,v.attack,v.health],[u.uid,u.attack+1,u.health+1])
 else assert.deepEqual([v.cardId,v.attack,v.health],['VB2-TOKEN-IMPERIAL-SOLDIER',1,1])
})
console.log('6/6 lines, slots, wards, freeze, row damage and partial summon passed')
