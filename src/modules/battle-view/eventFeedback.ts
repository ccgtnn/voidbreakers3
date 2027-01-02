import type { BattleEvent, Target } from '../../shared/contracts/battle.ts'
import type { Catalog } from '../../shared/contracts/cards.ts'

export const targetKey=(target:Target)=>target.kind==='hero'?'hero:'+target.side:target.kind==='unit'?target.side+':'+target.slot:target.side+':row:'+target.row
export interface EventMark { uid?:number;id:string;kind:string;label:string;healthLoss?:number }
const name=(catalog:Catalog,id:string)=>catalog[id]?.name??id
function destination(t:Target){return t.kind==='hero'?(t.side===0?'ваш герой':'вражеский герой'):t.kind==='unit'?(t.side===0?'ваш':'вражеский')+' отряд '+(t.slot+1):'ряд '+(t.row+1)}
const actual=(e:Extract<BattleEvent,{kind:'damage'|'heal'|'armor'}>)=>e.kind==='damage'?Math.max(0,e.before.health+e.before.armor-e.after.health-e.after.armor):e.kind==='heal'?e.after.health-e.before.health:e.after.armor-e.before.armor

/** Presentation derived from one public event batch. No state changes and no animation clocks. */
export function eventFeedback(events:readonly BattleEvent[],catalog:Catalog){
 const marks=new Map<string,EventMark[]>(),attackers=new Set<number>(),log:string[]=[]
 for(const e of events){
  const actor=e.side===0?'Вы':'Противник'
  let mark:EventMark|undefined,message=''
  switch(e.kind){
   case 'play':message=actor+': '+name(catalog,e.cardId);break
   case 'attack':attackers.add(e.source.uid);message=actor+': атака → '+destination(e.target);break
   case 'summon':mark={id:e.id,kind:e.kind,label:''};message='На поле: '+name(catalog,e.cardId);break
   case 'death':mark={id:e.id,kind:e.kind,label:'×'};message='Погиб: '+name(catalog,e.cardId);break
   case 'armorSpent':
    mark={id:e.id,kind:'absorb',label:'−'+e.amount}
    message=destination(e.target)+': потрачено брони на выстрел — '+e.amount
    break
   case 'damage':case 'heal':case 'armor':{
    const amount=actual(e)
    if(e.kind==='damage'&&e.target.kind==='hero'&&e.before.armor>e.after.armor){
     const absorbed=e.before.armor-e.after.armor
     const healthLoss=Math.max(0,e.before.health-e.after.health)
     mark={id:e.id,kind:'absorb',label:'−'+absorbed,healthLoss}
     message=destination(e.target)+': броня −'+absorbed+(healthLoss?', ОЗ −'+healthLoss:'')
    }else if(amount>0){mark={id:e.id,kind:e.kind,label:(e.kind==='damage'?'−':'+')+amount};message=destination(e.target)+': '+(e.kind==='damage'?'урон ':e.kind==='heal'?'лечение ':'броня ')+amount}
    break
   }
   case 'wardBreak':case 'ward':case 'freeze':case 'buff':case 'mark':case 'flurry':
    mark={id:e.id,kind:e.kind,label:e.kind==='wardBreak'?'Щит снят':e.kind==='ward'?'Щит':e.kind==='freeze'?'Мороз':e.kind==='mark'?'Метка':e.kind==='flurry'?'Шквал':'Усиление'}
    message=destination(e.target)+': '+mark.label;break
   case 'turn':message=(e.side===0?'Ваш ход':'Ход противника')+' · '+e.mana+' маны';break
   case 'draw':message=e.side===0&&e.cardId?'Взята карта: '+name(catalog,e.cardId):actor+': добор карты';break
   case 'burn':message=actor+': рука переполнена';break
   case 'fatigue':message='Усталость · '+e.amount+' урона';break
   case 'finish':message=e.winner===0?'Победа':e.winner===1?'Поражение':'Ничья';break
  }
  if(message)log.push(message)
  if(mark&&'target' in e&&e.target){
   if(e.target.kind==='unit')mark.uid=e.target.uid
   const key=targetKey(e.target)
   const list=marks.get(key)??[]
   list.push(mark);marks.set(key,list)
  }
 }
 return {marks,attackers,log}
}

export function visibleMarks(batch:readonly EventMark[] | undefined, occupant?:number){
 return batch?.filter(m=>occupant===undefined||m.uid===occupant).slice(-3)??[]
}
