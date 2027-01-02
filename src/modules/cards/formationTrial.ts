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

function candidate(id:string,legend:NonNullable<UnitCard['legend']>,faction:UnitCard['faction'],name:string,
 artId:string,cost:number,attack:number,health:number,text:string):UnitCard{
 return {id,legend,faction,name,artId,cost,attack,health,text,rarity:'legendary',kind:'unit',abilities:[]}
}
export const heart=candidate('B03-L04','heart','growth','Сердце Великой Грибницы','vb2-growth-14',7,2,8,
 'За каждую погибшую союзную Спору получает заряд. В начале вашего хода тратит 6 зарядов и наносит 30 ударов по 1 урону случайным врагам, включая героя.')
export const debt=candidate('B03-L07','debt','cult','Вар’Кел, Сборщик долга','vb2-cult-16',5,4,5,
 'Когда другое ваше существо погибает в ваш ход, нанесите своему герою 1 урон и получите 1 временную ману. До 3 раз за ход.')
export const keel=candidate('B03-L01','keel','legions','Адмирал Броневой Киль','mammoth-tusk',6,3,6,
 'При атаке союзника ответный урон после Щита сначала поглощает броня вашего героя.')
export const memory=candidate('B03-L05','memory','arcanum','Мнемоника, Хранительница отзвуков','mne-scholar',5,3,5,
 'В конце вашего хода верните первую погибшую за этот ход союзную карту существа стоимостью до 3 с 1 ОЗ. Без жетонов и эффектов выхода.')
export const mirror=candidate('B03-L06','mirror','mirage','Шахира, Двойное отражение','vb2-mirage-03',5,3,5,
 'Первое за ваш ход заклинание с активной Серией повторяет эффект Серии по той же цели, если она ещё допустима.')
export const fang=candidate('B03-L08','fang','flawless','Вожак Пепельных Клыков','pack-alpha',5,3,6,
 'Раз в ваш ход первый Зверь, выживший после атаки на отмеченного врага, получает Шквал. Если враг погиб, отметьте случайное существо в другом ряду врага.')

export const trialVersion='vb3-base03-eight-v1'
export const trialIndices=[8,9,10,3,12,5,6,15] as const
const legends=[helios,prism,keel,heart,memory,mirror,debt,fang] as const
export const trialCatalog=createCatalog([...Object.values(flurryTrialCatalog),...legends])
export const trialDecks=flurryTrialDecks.map((deck,index)=>{
 const legend=legends[index%8]
 if(!legend||index!==trialIndices[index%8])return deck
 const cards=[...deck.cards]
 // Position 18 is in the first hand for seed 14. Replace only a neutral card.
 if(index===15)for(const i of [12,13])cards[i]='VB2-189'
 if(trialCatalog[cards[18]!]!.faction!=='neutral'||legend.faction!==deck.faction)throw Error(deck.id)
 cards[18]=legend.id
 return {...deck,id:'formation-'+deck.id,name:legend.name,cards,description:legend.text,art:legend.artId}
})
