import test from 'node:test'
import assert from 'node:assert/strict'
import { describeAction, opponentDelay, turnSummary } from '../src/modules/battle-view/opponentTurn.ts'
import { starterCatalog as catalog, starterDecks, CARD_CATALOG_VERSION } from '../src/modules/cards/index.ts'
import { startBattle, dispatch, project, getLegalActions } from '../src/modules/battle/index.ts'
import { chooseOpponent } from '../src/app/battle/opponent.ts'

test('seed 20: play, strike, death and handover keep the same public outcome at both speeds',()=>{
 function run(reduced){
  let s=startBattle(catalog,{matchId:'turn',seed:20,catalogVersion:CARD_CATALOG_VERSION,decks:[starterDecks[1].cards,starterDecks[0].cards]})
  const actions=()=>getLegalActions(catalog,s,s.active)
  function send(a){
   const result=dispatch(catalog,s,a)
   assert.ok(result.ok)
   s=result.state
  }
  send(actions().find(a=>a.kind==='play'&&a.slot===4&&!a.target))
  for(let turn=0;turn<2;turn++){
   send(actions().find(a=>a.kind==='end'))
   const batches=[]
   while(s.active===1){
    const before=project(s,0)
    send(chooseOpponent(project(s,1),actions(),catalog))
    const view=project(s,0)
    const action=describeAction(view,before,catalog)
    if(!action)continue
    const ms=opponentDelay(view.events,reduced)
    assert.ok(reduced?ms===35:ms>=960)
    batches.push({action,events:view.events})
   }
   if(turn===1){
    const [play,attack]=batches
    assert.ok(play.action.play)
    assert.match(attack.action.line,/ → /)
    const death=attack.events.find(e=>e.kind==='death')
    assert.ok([attack.action.source,attack.action.target].includes(death.side+':'+death.target.slot))
    const summary=turnSummary(batches.flatMap(b=>b.events),catalog)
    assert.equal(summary.cards,play.action.line)
    assert.match(summary.changes,/потери 1/)
   }
  }
  return project(s,0)
 }
 assert.deepEqual(run(false),run(true))
})

test('draw remains private, armor is attributed to the recipient',()=>{
 const summary=turnSummary([{kind:'draw',side:1,cardId:'VB2-004'},
  {kind:'armor',target:{side:0},before:{health:5,armor:0},after:{health:5,armor:2}}],catalog)
 assert.deepEqual(summary,{cards:'',changes:'Вы +2 брони'})
})
