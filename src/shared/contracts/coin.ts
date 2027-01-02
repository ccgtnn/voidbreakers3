import type { SpellCard } from './cards.ts'

export const coin:SpellCard = Object.freeze({
 id:'VB3-COIN', name:'Монетка', kind:'spell', cost:0,
 faction:'neutral', rarity:'common', artId:'rift-coin',
 text:'Даёт 1 дополнительную ману до конца этого хода.',
 effect:Object.freeze({kind:'temporaryMana'})
})
