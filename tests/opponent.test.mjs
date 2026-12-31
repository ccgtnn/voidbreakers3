import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseOpponent } from '../src/app/battle/opponent.ts'
import { startBattle, dispatch, getLegalActions, project, validate } from '../src/modules/battle/index.ts'
import { starterCatalog as catalog, starterDecks, CARD_CATALOG_VERSION } from '../src/modules/cards/index.ts'

const setup=(seed=42)=>startBattle(catalog,{matchId:'opponent-test',catalogVersion:CARD_CATALOG_VERSION,seed,decks:[starterDecks[0].cards,starterDecks[1].cards]})
const legal=(state,side=state.active)=>getLegalActions(catalog,state,side)
function step(state,cmd){
  const result=dispatch(catalog,state,cmd)
  assert.ok(result.ok,result.reason)
  return result.state
}

test('opponent never concedes, acts out of turn or returns stale/foreign commands',()=>{
  const state=setup(), view=project(state,0), actions=legal(state)
  const end=actions.find(a=>a.kind==='end'), concede=actions.find(a=>a.kind==='concede')
  assert.equal(chooseOpponent(view,[concede],catalog),undefined)
  assert.equal(chooseOpponent(view,[{...end,revision:-1}],catalog),undefined)
  assert.equal(chooseOpponent(view,[{...end,side:1}],catalog),undefined)
  assert.equal(chooseOpponent(project(state,1),legal(state,1),catalog),undefined)
  assert.equal(chooseOpponent(view,[],catalog),undefined)
  assert.equal(chooseOpponent(view,[concede,end],catalog),end)
})

test('opponent observes only its projection, never needs full/hidden match state',()=>{
  const state=setup(), view=project(state,0), actions=legal(state)
  // Reject attempts to look outside the public projection or into the enemy hand/deck.
  const guard=o=>new Proxy(o,{get(target,key,receiver){
    if(typeof key==='string'&&!Reflect.has(target,key))throw Error('unexpected access: '+key)
    return Reflect.get(target,key,receiver)
  }})
  const restricted=guard({...view,fighters:[guard(view.fighters[0]),guard(view.fighters[1])]})
  const choice=chooseOpponent(restricted,actions,catalog)
  assert.ok(actions.includes(choice))
  assert.deepEqual(choice,chooseOpponent(view,actions,catalog))
  assert.equal('hand' in view.fighters[1],false)
  assert.equal('deck' in view.fighters[1],false)
})

test('both decks finish reproducible games using only advertised legal actions and no concede',()=>{
  function run(seed){
    let state=setup(seed),commands=[]
    for(let n=0;n<500&&state.winner===null;n++){
      const actions=legal(state), view=project(state,state.active)
      const choice=chooseOpponent(view,actions,catalog)
      assert.ok(actions.includes(choice))
      assert.notEqual(choice.kind,'concede')
      assert.equal(validate(catalog,state,choice),null)
      commands.push(choice)
      state=step(state,choice)
    }
    assert.notEqual(state.winner,null,'match must finish')
    assert.equal(chooseOpponent(project(state,0),legal(state,0),catalog),undefined)
    return {winner:state.winner,commands}
  }
  for(const seed of [1,6,42,93])assert.deepEqual(run(seed),run(seed))
})
