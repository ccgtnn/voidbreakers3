export const venom=[
 {id:'VB3-VEN-01',artId:'ven-cobra',faction:'mirage',rarity:'rare',kind:'unit',
  name:'Чёрная кобра',cost:3,attack:2,health:3,
  text:'В конце вашего хода наносит 2 урона вражескому герою.',
  abilities:[{on:'turnEnd',effect:{kind:'damage',scope:'enemyHero',amount:2}}]},
 {id:'VB3-VEN-02',artId:'ven-mist',faction:'mirage',rarity:'epic',kind:'unit',
  name:'Алхимик дюн',cost:5,attack:3,health:4,
  text:'В конце вашего хода наносит 1 урон каждому вражескому существу.',
  abilities:[{on:'turnEnd',effect:{kind:'damage',scope:'enemyUnits',amount:1}}]},
 {id:'VB3-VEN-03',artId:'ven-dart',faction:'mirage',rarity:'common',kind:'spell',
  name:'Сонный дротик',cost:2,aim:'enemyUnit',
  text:'Заморозьте вражеское существо и пометьте его. Метка усиливает каждый удар на 1.',
  effect:{kind:'sequence',effects:[{kind:'freeze',scope:'chosen'},{kind:'markEnemy',scope:'chosen'}]}},
 {id:'VB3-VEN-04',artId:'ven-slash',faction:'mirage',rarity:'rare',kind:'spell',
  name:'Двойной укус',cost:1,aim:'enemyUnit',
  text:'Дважды нанесите вражескому существу 1 урон. С меткой каждый удар наносит 2.',
  effect:{kind:'sequence',effects:[{kind:'damage',scope:'chosen',amount:1},{kind:'damage',scope:'chosen',amount:1}]}}
]
export const venomDeck=[...venom.map(c=>c.id),'VB2-158','VB2-067','VB2-069','VB2-071','VB2-075','VB2-076'].flatMap(id=>[id,id])
