// The Black Mammoths turn surplus plating into ammunition.
export const mammoths=[
 {id:'VB3-MAM-01',artId:'mammoth-smith',faction:'legions',rarity:'common',kind:'unit',
  name:'Полевая сварщица',cost:2,attack:2,health:2,
  text:'При выходе дайте своему герою 3 брони.',
  abilities:[{on:'deploy',effect:{kind:'armor',scope:'ownHero',amount:3}}]},
 {id:'VB3-MAM-02',artId:'mammoth-tusk',faction:'legions',rarity:'rare',kind:'unit',
  name:'Белый Бивень',cost:5,attack:4,health:5,keywords:['taunt'],
  text:'Провокация. В начале вашего хода дайте своему герою 2 брони.',
  abilities:[{on:'turnStart',effect:{kind:'armor',scope:'ownHero',amount:2}}]},
 {id:'VB3-MAM-03',artId:'mammoth-volley',faction:'legions',rarity:'rare',kind:'spell',
  name:'Бортовой залп',cost:3,aim:'enemyRow',
  text:'Потратьте до 3 брони героя. Нанесите каждому врагу в выбранном ряду 1 урон и ещё 1 за каждую потраченную броню.',
  effect:{kind:'armorShot',scope:'chosenRow',amount:1,cap:3}},
 {id:'VB3-MAM-04',artId:'mammoth-rail',faction:'legions',rarity:'epic',kind:'spell',
  name:'Рельсотрон',cost:4,aim:'enemyCharacter',
  text:'Потратьте до 4 брони героя. Нанесите выбранному врагу 2 урона и ещё 1 за каждую потраченную броню.',
  effect:{kind:'armorShot',scope:'chosen',amount:2,cap:4}}
]
export const mammothDeck=[...mammoths.map(c=>c.id),'VB2-002','VB2-013','VB2-015','VB2-067','VB2-071','VB2-075'].flatMap(id=>[id,id])
