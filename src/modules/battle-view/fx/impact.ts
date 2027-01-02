import type { BattleView, FighterView, Side } from '../../../shared/contracts/battle.ts'
import type { FxPlan, HuntSequence } from './plan.ts'

type Fighters = BattleView['fighters']
export interface Display { fighters: Fighters; pending: boolean; landed: boolean; contactId?:string }

// Only the public before/after projections and reported damage are used.
// Keep a dying token at its original slot until the canvas takes its portrait.
function stage(before: Fighters, view: BattleView, landed: boolean, holdDeparting=false): Fighters {
  function fighter(side: Side): FighterView {
    const next = view.fighters[side], old = before[side]
    const board = next.board.map((unit, slot) => {
      const prev = old.board[slot]
      if(!prev)return !landed&&unit?.ward&&view.events.some(e=>e.kind==='ward'&&e.target.uid===unit.uid)?{...unit,ward:false}:unit
      const replaced=unit&&unit.uid!==prev.uid
      if(replaced&&!(holdDeparting&&view.events.some(e=>e.kind==='death'&&e.target.side===side&&e.target.slot===slot&&e.target.uid===prev.uid)))return unit
      if (!landed) return prev
      if (unit&&!replaced) return unit
      let dying = prev
      for (const e of view.events) {
        if ((e.kind === 'damage'||holdDeparting&&e.kind==='wardBreak') && e.target.kind === 'unit' && e.target.side === side
            && e.target.slot === slot && e.target.uid === prev.uid) dying = {...prev, ...e.after}
      }
      return dying
    })
    return {...next, board, health: landed ? next.health : old.health, armor: landed ? next.armor : old.armor}
  }
  return [fighter(0), fighter(1)]
}

// Replay only each public contact snapshot. All other outcomes stay in the
// previous projection until the command settles, including a replacement uid.
function stageHunt(before:Fighters,view:BattleView,hunt:HuntSequence,count:number):Fighters {
 const target=hunt.target
 const fighters=([0,1] as const).map(side=>{
  const old=before[side],next=view.fighters[side]
  const board=old.board.slice()
  if(side===target.side){
   let u=board[target.slot]
   if(u?.uid===target.uid){
    for(const hit of hunt.contacts.slice(0,count))u={...u!,...hit.event.after}
    board[target.slot]=u
   }
  }
  return {...next,health:old.health,armor:old.armor,board}
 })
 return [fighters[0]!,fighters[1]!]
}

// At a melee contact use the committed survivor projection and the exact
// post-damage snapshots of departing uids. A replacement is not visible
// until the handoff; neither participant is moved by the battle engine.
function stageMelee(before:Fighters,view:BattleView,landed:boolean):Fighters {
 const fighters=([0,1] as const).map(side=>{
  const old=before[side],next=view.fighters[side]
  const board=old.board.map((unit,slot)=>{
   if(!landed||!unit)return unit
   const survivor=next.board[slot]
   if(survivor?.uid===unit.uid)return survivor
   let departing=unit
   for(const e of view.events)if((e.kind==='damage'||e.kind==='wardBreak')&&e.target.kind==='unit'&&
    e.target.side===side&&e.target.slot===slot&&e.target.uid===unit.uid)departing={...departing,...e.after}
   return departing
  })
  return {...next,board,health:landed?next.health:old.health,armor:landed?next.armor:old.armor}
 })
 return [fighters[0]!,fighters[1]!]
}

export function presentImpact(before: BattleView | undefined, view: BattleView, plan: FxPlan,
                              reduced: boolean, publish: (frame: Display) => void) {
  const source = before?.matchId === view.matchId && before.revision + 1 === view.revision
    && !reduced ? before.fighters : undefined
  if(source&&plan.cues[0]?.kind==='coin'){
    const staged=([0,1] as const).map(side=>({...view.fighters[side],mana:source[side].mana})) as [FighterView,FighterView]
    let done=false
    publish({fighters:staged,pending:true,landed:false})
    return {tick(ms:number){
      if(done||ms<plan.contact)return
      done=true
      publish({fighters:view.fighters,pending:false,landed:true})
    },cancel(){done=true}}
  }
  if(source&&plan.melee){
    const melee=plan.melee
    let phase=-1
    function tick(elapsed:number){
      const step=elapsed>=melee.settleAt?3:elapsed>=melee.handoff?2:elapsed>=melee.contact?1:0
      if(step<=phase)return
      phase=step
      publish({fighters:step>=2?view.fighters:stageMelee(source!,view,step===1),pending:step!==3,landed:step>=1})
    }
    tick(0)
    return {tick,cancel(){phase=3}}
  }
  if(source&&plan.hunt){
    const hunt=plan.hunt
    let phase=-1,done=false
    function tick(elapsed:number){
      if(done)return
      const count=hunt.contacts.filter(c=>elapsed>=c.at).length
      const settled=elapsed>=hunt.settleAt
      if(!settled&&count===phase)return
      phase=count;done=settled
      publish({fighters:settled?view.fighters:stageHunt(source!,view,hunt,count),
        pending:!settled,landed:count>0,contactId:hunt.contacts[count-1]?.event.id})
    }
    tick(0)
    return {tick,cancel(){done=true}}
  }
  const death = plan.deathHandoff??plan.cues.find(c => c.kind === 'death')?.start ?? plan.contact
  let phase = -1
  function tick(elapsed: number) {
    const step = !source || elapsed >= death ? 2 : elapsed >= plan.contact ? 1 : 0
    if (step <= phase) return
    phase = step
    publish({ fighters: step === 2 ? view.fighters : stage(source!, view, step === 1, plan.deathHandoff!==undefined),
      pending: step !== 2, landed: step !== 0 })
  }
  tick(0)
  return {tick, cancel() { phase = 2 }}
}
