const imp='VB3-ASH-01'
const gate={kind:'summon',cardId:imp,count:2}
export const ashes=[
 {id:imp,artId:'ash-imp',faction:'cult',rarity:'common',kind:'unit',
  name:'Искробес',cost:1,attack:1,health:1,
  text:'После гибели наносит 2 урона вражескому герою.',
  abilities:[{on:'death',effect:{kind:'damage',scope:'enemyHero',amount:2}}]},
 {id:'VB3-ASH-02',artId:'ash-gate',faction:'cult',rarity:'rare',kind:'spell',
  name:'Разлом',cost:3,text:'Призовите двух Искробесов 1/1. Погибая, каждый наносит 2 урона вражескому герою.',
  effect:gate},
 {id:'VB3-ASH-03',artId:'ash-guard',faction:'cult',rarity:'epic',kind:'unit',
  name:'Страж врат',cost:5,attack:3,health:5,keywords:['taunt'],
  text:'Провокация. После гибели призовите двух Искробесов 1/1.',
  abilities:[{on:'death',effect:gate}]},
 {id:'VB3-ASH-04',artId:'ash-sun',faction:'cult',rarity:'rare',kind:'spell',
  name:'Затмение',cost:3,text:'Нанесите 1 урон всем своим существам и 2 урона всем вражеским существам.',
  effect:{kind:'sequence',effects:[{kind:'damage',scope:'allyUnits',amount:1},{kind:'damage',scope:'enemyUnits',amount:2}]}}
]
export const ashDeck=[...ashes.map(c=>c.id),'VB2-067','VB2-068','VB2-069','VB2-075','VB2-076','VB2-085'].flatMap(id=>[id,id])
