// Experimental cards and preset positions; never imported into the application.
import {pveCatalog} from '../../../src/modules/cards/pve.ts'
import {createCatalog} from '../../../src/shared/contracts/catalog.ts'
import type {UnitCard} from '../../../src/shared/contracts/cards.ts'
import {frontRow,other} from '../../../src/shared/contracts/battle.ts'
import type {Command,Side,Slot,Target,Row} from '../../../src/shared/contracts/battle.ts'
import {startBattle,dispatch,getLegalActions} from '../../../src/modules/battle/index.ts'
import type {BattleState} from '../../../src/modules/battle/index.ts'

export const prism:UnitCard={id:'B03-L03',kind:'unit',faction:'college',rarity:'legendary',name:'Призма Мороза',artId:'tempest-courier',cost:3,attack:2,health:4,
 text:'Передний ряд: +1 к урону заклинаний по вражескому ряду. Задний ряд: в конце хода противника нанесите 2 урона всем его замороженным существам.',
 frontRowSpellDamage:1,abilities:[{on:'enemyTurnEnd',row:'back',effect:{kind:'damage',scope:'enemyFrozenUnits',amount:2}}]}
export const helios:UnitCard={id:'B03-L02',kind:'unit',faction:'sun',rarity:'legendary',name:'Маршал Гелиос',artId:'sun-praetor',cost:7,attack:4,health:7,
 text:'В начале вашего хода, если в каждом ряду минимум два союзника со Щитом, снимите все союзные Щиты и дайте этим существам +2/+2 и Шквал.',
 abilities:[{on:'turnStart',effect:{kind:'wardFormation',minPerRow:2,attack:2,health:2,flurry:true}}]}
const ids=['VB2-024','VB2-034','VB2-041','VB3-AIR-03','VB3-AIR-04','VB3-SUN-01','VB3-SUN-02','VB2-076','VB2-085','VB2-087'] as const
export const catalog=createCatalog([prism,helios,...ids.map(id=>pveCatalog[id]!)])
export const legal=(s:BattleState)=>getLegalActions(catalog,s,s.active)
export function run(s:BattleState,a:Command|undefined):BattleState{
 if(!a)throw Error('Missing legal fixture action')
 const result=dispatch(catalog,s,a);if(!result.ok)throw Error(result.reason)
 return result.state
}
export const end=(s:BattleState)=>run(s,legal(s).find(a=>a.kind==='end'))
export function play(s:BattleState,id:string,slot?:Slot,target?:Partial<Target>):BattleState{
 return run(s,legal(s).find(a=>a.kind==='play'&&s.sides[s.active].hand.find(h=>h.uid===a.handUid)?.cardId===id
 &&(slot===undefined||a.slot===slot)&&(!target||a.target&&Object.entries(target).every(([key,value])=>Object.entries(a.target!).some(([k,v])=>k===key&&v===value)))))
}
const slot=(row:Row,column:number)=>(row*4+column) as Slot
export function fresh(a:string[],b:string[],side:Side=0){
 const s=startBattle(catalog,{matchId:'formation-trial',catalogVersion:'base03-formation',seed:3,shuffle:false,
 decks:[...(side===0?[a,b]:[b,a])].map(d=>d.concat(Array(20).fill('VB2-076'))) as [string[],string[]],
 rules:{openingHand:6}})
 // Preset starts at full mana; every subsequent play uses real legal actions.
 s.sides[0].mana=s.sides[0].maxMana=10;s.sides[1].maxMana=10
 return side===0?s:end(s)
}
export type Mode='prism-front'|'prism-back'|'helios-intact'|'helios-broken'
export function setup(mode:Mode,side:Side=0):BattleState{
 const front=frontRow(side),back=frontRow(other(side)),foe=other(side)
 if(mode.startsWith('prism')){
  let s=fresh([prism.id,'VB2-034','VB2-024','VB3-AIR-03','VB3-AIR-04','VB2-041'],['VB2-085','VB2-076','VB2-087'],side)
  s=play(s,prism.id,slot(mode==='prism-front'?front:back,1));s=end(s)
  s=play(s,'VB2-085',slot(frontRow(foe),0));s=play(s,'VB2-076',slot(frontRow(foe),1))
  s=end(end(s));s=play(s,'VB2-087',slot(frontRow(side),1))
  return end(s)
 }
 let s=fresh(['VB3-SUN-01','VB3-SUN-02','VB3-SUN-01','VB3-SUN-02',helios.id,'VB2-076'],['VB2-041'],side)
 s=play(s,'VB3-SUN-01',slot(front,0));s=play(s,'VB3-SUN-02',slot(front,1))
 s=end(end(s))
 s=play(s,'VB3-SUN-01',slot(back,0));s=play(s,'VB3-SUN-02',slot(back,1));s=play(s,'VB2-076',slot(back,2))
 s=end(end(s));s=play(s,helios.id,slot(front,2))
 return s
}
export function opponent(s:BattleState,mode:Mode,side:Side=0){
 if(mode==='helios-broken'){
  const shield=s.sides[side].board[slot(frontRow(other(side)),0)]
  if(shield?.ward&&s.sides[s.active].hand.some(h=>h.cardId==='VB2-041'))
   s=play(s,'VB2-041',undefined,{kind:'unit',side,slot:slot(frontRow(other(side)),0),uid:shield.uid})
 }
 return s
}
