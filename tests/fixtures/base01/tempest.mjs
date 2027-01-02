// Air and ice: set up wounded targets before releasing the storm.
export const tempest=[
 {id:'VB3-AIR-01',artId:'tempest-courier',faction:'college',rarity:'common',kind:'unit',
  name:'Курьер высот',cost:2,attack:2,health:1,aim:'enemyUnit',
  text:'При выходе нанесите 1 урон вражескому существу.',
  abilities:[{on:'deploy',effect:{kind:'damage',scope:'chosen',amount:1}}]},
 {id:'VB3-AIR-02',artId:'tempest-ram',faction:'college',rarity:'rare',kind:'unit',
  name:'Хрустальный тур',cost:4,attack:3,health:4,keywords:['taunt'],
  text:'Провокация. После гибели заморозьте всех вражеских существ.',
  abilities:[{on:'death',effect:{kind:'freeze',scope:'enemyUnits'}}]},
 {id:'VB3-AIR-03',artId:'tempest-squall',faction:'college',rarity:'rare',kind:'spell',
  name:'Ледяной шквал',cost:3,aim:'enemyRow',
  text:'Нанесите 1 урон каждому существу в выбранном вражеском ряду и заморозьте выживших.',
  effect:{kind:'sequence',effects:[{kind:'damage',scope:'chosenRow',amount:1},{kind:'freeze',scope:'chosenRow'}]}},
 {id:'VB3-AIR-04',artId:'tempest-thunder',faction:'college',rarity:'epic',kind:'spell',
  name:'Грозовой фронт',cost:3,aim:'enemyRow',
  text:'В выбранном вражеском ряду нанесите раненым существам 3 урона, остальным — 1.',
  effect:{kind:'woundedDamage',scope:'chosenRow',amount:1,woundedAmount:3}}
]
export const tempestDeck=[...tempest.map(c=>c.id),'VB2-205','VB2-041','VB2-042','VB2-068','VB2-069','VB2-075'].flatMap(id=>[id,id])
