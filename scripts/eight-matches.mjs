// Regression matrix, not a balance benchmark. Every ordered pairing and both cover settings.
import assert from 'node:assert/strict'
import {trialCatalog as c,trialDecks as d,trialIndices,trialVersion} from '../src/modules/cards/formationTrial.ts'
import {startBattle,dispatch,getLegalActions,project} from '../src/modules/battle/index.ts'
import {chooseOpponent} from '../src/app/battle/opponent.ts'
let games=0,actions=0
const played=new Map()
for(const a of trialIndices)for(const b of trialIndices)if(a!==b)for(const cover of [true,false])for(const seed of [14,482]){
 let s=startBattle(c,{matchId:'eight',catalogVersion:trialVersion,seed,coinOpeningFirst:0,rules:{cover},decks:[d[a].cards,d[b].cards]})
 for(let i=0;s.winner===null&&i<500;i++){
  const turn=s.active
  const cmd=chooseOpponent(project(s,turn),getLegalActions(c,s,turn),c)
  assert.ok(cmd)
  if(cmd.kind==='play'){
   const id=s.sides[turn].hand.find(x=>x.uid===cmd.handUid)?.cardId
   if(id?.startsWith('B03-'))played.set(id,(played.get(id)??0)+1)
  }
  const r=dispatch(c,s,cmd)
  assert.ok(r.ok,r.reason)
  s=r.state
  actions++
 }
 assert.notEqual(s.winner,null,'stalled '+[a,b,cover,seed])
 games++
}
console.log({games,actions,played})
assert.equal(played.size,8)
