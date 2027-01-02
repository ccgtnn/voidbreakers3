// Second Sun deck. Keep the original decks and their seeded replays untouched.
export const fanatics=[
 {id:'VB3-SUN-01',artId:'sun-vanguard',faction:'sun',rarity:'rare',kind:'unit',
  name:'Копьё рассвета',cost:3,attack:3,health:1,keywords:['rush','ward'],abilities:[],
  text:'Натиск. Щит.'},
 {id:'VB3-SUN-02',artId:'sun-praetor',faction:'sun',rarity:'rare',kind:'unit',
  name:'Страж монумента',cost:4,attack:2,health:4,keywords:['taunt','ward'],abilities:[],
  text:'Провокация. Щит.'},
 {id:'VB3-SUN-03',artId:'sun-sanctuary',faction:'sun',rarity:'common',kind:'spell',
  name:'Солнечная защита',cost:2,aim:'allyUnit',
  text:'Дайте союзному существу +2 к здоровью и щит.',
  effect:{kind:'sequence',effects:[{kind:'buffStats',scope:'chosen',attack:0,health:2},{kind:'grantWard',scope:'chosen'}]}},
 {id:'VB3-SUN-04',artId:'sun-ordeal',faction:'sun',rarity:'epic',kind:'spell',
  name:'Испытание полудня',cost:3,aim:'allyRow',
  text:'Нанесите 1 урон каждому существу в выбранном союзном ряду. Выжившие получают +2 к атаке.',
  effect:{kind:'sequence',effects:[{kind:'damage',scope:'chosenRow',amount:1},{kind:'buffStats',scope:'chosenRow',attack:2,health:0}]}}
]
export const fanaticsDeck=[...fanatics.map(c=>c.id),'VB2-223','VB2-067','VB2-069','VB2-071','VB2-076','VB2-085'].flatMap(id=>[id,id])
