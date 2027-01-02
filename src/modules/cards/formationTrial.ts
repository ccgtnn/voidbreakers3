import {createCatalog} from '../../shared/contracts/catalog.ts'
import type {UnitCard} from '../../shared/contracts/cards.ts'
import {flurryTrialCatalog,flurryTrialDecks} from './flurryTrial.ts'

// Integration preview only. No changes to collectible cards or deck drafts.
export const prism:UnitCard={id:'B03-L03',kind:'unit',faction:'college',rarity:'legendary',name:'Призма Мороза',artId:'tempest-courier',cost:3,attack:2,health:4,
 text:'Передний ряд: +1 к урону заклинаний по вражескому ряду. Задний ряд: в конце хода противника нанесите 2 урона всем его замороженным существам.',
 frontRowSpellDamage:1,abilities:[{on:'enemyTurnEnd',row:'back',effect:{kind:'damage',scope:'enemyFrozenUnits',amount:2}}]}
export const helios:UnitCard={id:'B03-L02',kind:'unit',faction:'sun',rarity:'legendary',name:'Маршал Гелиос',artId:'sun-praetor',cost:7,attack:4,health:7,
 text:'В начале вашего хода, если в каждом ряду минимум два союзника со Щитом, снимите все союзные Щиты и дайте этим существам +2/+2 и Шквал.',
 abilities:[{on:'turnStart',effect:{kind:'wardFormation',minPerRow:2,attack:2,health:2,flurry:true}}]}

export const trialVersion='vb3-base03-playtest-1'
export const trialCatalog=createCatalog([...Object.values(flurryTrialCatalog),prism,helios])
export const trialDecks=flurryTrialDecks.map((deck,index)=>{
 if(index!==8&&index!==9)return deck
 const legend=index===8?helios:prism
 const cards=[...deck.cards]
 const replace=cards.indexOf(index===8?'VB2-085':'VB2-075')
 if(replace<0)throw Error('Missing trial replacement for '+deck.id)
 cards[replace]=legend.id
 return {...deck,id:'formation-'+deck.id,name:legend.name,cards,description:legend.text}
})
