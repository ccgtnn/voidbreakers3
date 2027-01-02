const echo='VB3-MNE-01'
const remember=count=>[{on:'death',effect:{kind:'summon',cardId:echo,count}}]
export const memories=[
 {id:echo,artId:'mne-falcon',faction:'arcanum',rarity:'common',kind:'unit',
  name:'Эхо-сокол',cost:2,attack:2,health:1,keywords:['rush'],
  text:'Натиск. После гибели нанесите 1 урон вражескому герою.',
  abilities:[{on:'death',effect:{kind:'damage',scope:'enemyHero',amount:1}}]},
 {id:'VB3-MNE-02',artId:'mne-scholar',faction:'arcanum',rarity:'common',kind:'unit',
  name:'Архивистка',cost:3,attack:2,health:2,
  text:'После гибели призовите Эхо-сокола 2/1 с Натиском. Погибая, сокол наносит 1 урон герою врага.',
  abilities:remember(1)},
 {id:'VB3-MNE-03',artId:'mne-keeper',faction:'arcanum',rarity:'epic',kind:'unit',
  name:'Хранительница',cost:5,attack:3,health:3,keywords:['taunt'],
  text:'Провокация. После гибели призовите двух Эхо-соколов 2/1 с Натиском. Погибая, сокол наносит 1 урон герою врага.',
  abilities:remember(2)},
 {id:'VB3-MNE-04',artId:'mne-break',faction:'arcanum',rarity:'rare',kind:'spell',
  name:'Раскол памяти',cost:4,
  text:'Нанесите 3 урона всем существам.',
  effect:{kind:'sequence',effects:['allyUnits','enemyUnits'].map(scope=>({kind:'damage',scope,amount:3}))}}
]
export const memoryDeck=[...memories.map(c=>c.id),'VB2-062','VB2-067','VB2-068','VB2-069','VB2-075','VB2-085'].flatMap(id=>[id,id])
