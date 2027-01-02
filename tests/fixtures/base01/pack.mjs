const lynx='VB3-PACK-01'
export const pack=[
 {id:lynx,artId:'pack-lynx',faction:'flawless',rarity:'common',kind:'unit',
  name:'Лунная рысь',cost:1,attack:1,health:2,beast:true,keywords:['rush'],abilities:[],
  text:'Зверь. Натиск.'},
 {id:'VB3-PACK-02',artId:'pack-tamer',faction:'flawless',rarity:'rare',kind:'unit',
  name:'Укротительница',cost:3,attack:2,health:2,
  text:'При выходе даёт всем вашим зверям +1/+1.',
  abilities:[{on:'deploy',effect:{kind:'buffStats',scope:'otherBeasts',attack:1,health:1}}]},
 {id:'VB3-PACK-03',artId:'pack-pair',faction:'flawless',rarity:'rare',kind:'spell',
  name:'Парные хищники',cost:2,text:'Призовите двух Лунных рысей 1/2 с Натиском.',
  effect:{kind:'summon',cardId:lynx,count:2}},
 {id:'VB3-PACK-04',artId:'pack-alpha',faction:'flawless',rarity:'epic',kind:'unit',
  name:'Альфа стаи',cost:4,attack:4,health:4,beast:true,
  text:'Зверь. В конце вашего хода даёт остальным вашим зверям +1 к атаке.',
  abilities:[{on:'turnEnd',effect:{kind:'buffStats',scope:'otherBeasts',attack:1,health:0}}]}
]
export const packDeck=[...pack.map(c=>c.id),'VB2-067','VB2-069','VB2-075','VB2-076','VB2-085','VB2-071'].flatMap(id=>[id,id])
