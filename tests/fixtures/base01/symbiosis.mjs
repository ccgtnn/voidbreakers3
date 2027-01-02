export const symbiosis=[
 {id:'VB3-SYM-01',artId:'sym-seed',faction:'growth',rarity:'rare',kind:'unit',
  name:'Живой росток',cost:2,attack:1,health:3,
  text:'В начале вашего хода получает +1/+1.',
  abilities:[{on:'turnStart',effect:{kind:'buffStats',scope:'source',attack:1,health:1}}]},
 {id:'VB3-SYM-02',artId:'sym-titan',faction:'growth',rarity:'epic',kind:'unit',
  name:'Лесотитан',cost:7,attack:6,health:7,keywords:['rush'],
  text:'Натиск. В начале вашего хода получает +2/+2.',
  abilities:[{on:'turnStart',effect:{kind:'buffStats',scope:'source',attack:2,health:2}}]},
 {id:'VB3-SYM-03',artId:'sym-claw',faction:'growth',rarity:'common',kind:'spell',
  name:'Дикий коготь',cost:2,aim:'allyUnit',
  text:'Дайте союзному существу +2/+1.',
  effect:{kind:'buffStats',scope:'chosen',attack:2,health:1}},
 {id:'VB3-SYM-04',artId:'sym-shell',faction:'growth',rarity:'rare',kind:'spell',
  name:'Кокон',cost:2,aim:'allyUnit',
  text:'Дайте союзному существу щит. Возьмите карту.',
  effect:{kind:'sequence',effects:[{kind:'grantWard',scope:'chosen'},{kind:'draw',count:1}]}}
]
export const symDeck=[...symbiosis.map(c=>c.id),'VB2-131','VB2-067','VB2-069','VB2-075','VB2-076','VB2-237'].flatMap(id=>[id,id])
