import { coin } from '../../shared/contracts/coin.ts'
import { other } from '../../shared/contracts/battle.ts'
import type { BattleSetup, Command, Rejection } from '../../shared/contracts/battle.ts'
import type { Catalog } from '../../shared/contracts/cards.ts'
import { canonicalCommand, validate } from './actions.ts'
import { applyEffect, trigger } from './effects.ts'
import { emit, ResolutionLimit } from './events.ts'
import { damage, draw, finish, summon } from './mutations.ts'
import { shuffleDeck } from './random.ts'
import { fresh, validateSetup } from './state.ts'
import type { BattleState } from './state.ts'
import { hunt,observer } from './legends.ts'
import { unitAt,aims,sameTarget } from './targets.ts'
import { begin, end, sweep } from './turn.ts'
export type Result={readonly ok:true;readonly state:BattleState}|{readonly ok:false;readonly state:BattleState;readonly reason:Rejection}
export function startBattle(c:Catalog,config:BattleSetup):BattleState{
  const rules=validateSetup(c,config)
  const b:BattleState={matchId:config.matchId,catalogVersion:config.catalogVersion,rules,seed:config.seed>>>0,nextUid:1,revision:0,playedThisTurn:false,turn:0,active:0,winner:null,events:[],sides:[fresh(config.decks[0],rules.heroHealth),fresh(config.decks[1],rules.heroHealth)]}
  if(config.shuffle!==false)for(const f of b.sides)shuffleDeck(b,f.deck)
  for(const side of [0,1] as const)for(let i=0;i<rules.openingHand&&b.sides[side].deck.length;i++)draw(c,b,side)
  const first=config.coinOpeningFirst
  if(first!==undefined){
    const side=other(first),uid=b.nextUid++
    b.sides[side].hand.push({cardId:coin.id,uid})
    emit(b,{kind:'draw',side,cardId:coin.id,handUid:uid})
  }
  begin(c,b,first??0,{steps:0},first===undefined)
  return b
}
export function dispatch(c:Catalog,b:BattleState,command:Command):Result{
  const reason=validate(c,b,command);if(reason)return {ok:false,state:b,reason}
  const a=canonicalCommand(c,b,command)!
  const n:BattleState=structuredClone(b);n.events=[];n.revision++
  const f=n.sides[a.side],budget={steps:0}
  try{
    switch(a.kind){
      case 'concede':finish(n,a.side,'concede');break
      case 'end':end(c,n,a.side,budget);break
      case 'play':{
        const i=f.hand.findIndex(h=>h.uid===a.handUid),h=f.hand[i],card=h&&c[h.cardId]
        if(!card)return {ok:false,state:b,reason:'invalid_catalog'}
        f.hand.splice(i,1);f.mana-=card.cost
        if(f.temporaryMana)f.temporaryMana=Math.max(0,f.temporaryMana-card.cost)
        emit(n,{kind:'play',side:a.side,cardId:card.id,handUid:a.handUid,slot:a.slot,target:a.target})
        if(card.kind==='unit'){
          const source=summon(c,n,a.side,card.id,a.slot!)
          trigger({catalog:c,state:n,side:a.side,source,target:a.target,budget},card.id,'deploy')
        }else{
          const ctx={catalog:c,state:n,side:a.side,target:a.target,budget}
          const combo=card.effect.kind==='combo'&&n.playedThisTurn&&!f.comboUsed
          if(combo)f.comboUsed=true
          const echo=combo&&observer(c,n,a.side,'mirror')
          applyEffect(ctx,card.effect)
          if(echo&&card.effect.kind==='combo'){
            sweep(c,n,budget)
            if(n.winner===null&&(!card.aim||aims(n,a.side,card.aim).some(t=>sameTarget(t,a.target))))
              applyEffect(ctx,card.effect.bonus)
          }
        }
        sweep(c,n,budget)
        n.playedThisTurn=true
        break
      }
      case 'attack':{
        const source=unitAt(n,a.source)!
        const defender=unitAt(n,a.target),retaliation=defender?.attack??0
        source.attacksUsed=(source.attacksUsed??0)+1
        source.canAttack=!!source.flurry&&source.attacksUsed<2
        emit(n,{kind:'attack',side:a.side,source:a.source,target:a.target})
        damage(c,n,a.target,source.attack,a.source)
        if(defender&&a.target.kind==='unit'){
          damage(c,n,a.source,retaliation,a.target,!!observer(c,n,a.side,'keel'))
          hunt(c,n,a.source,a.target,budget)
        }
        sweep(c,n,budget);break
      }
    }
    return {ok:true,state:n}
  }catch(e){
    if(e instanceof ResolutionLimit)return {ok:false,state:b,reason:'resolution_limit'}
    throw e
  }
}
