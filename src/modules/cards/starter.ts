import type { CardId } from '../../shared/contracts/cards.ts'

export interface StarterDeck { readonly id:string; readonly name:string; readonly description:string; readonly cards:readonly CardId[] }
function makeDeck(id:string,name:string,description:string,uniques:readonly CardId[]):StarterDeck {
  return Object.freeze({id,name,description,cards:Object.freeze(uniques.flatMap(x=>[x,x]))})
}
// Two provisional 20-card lists, each capped at 2 copies per card. Not final formats.
export const starterDecks:readonly StarterDeck[]=Object.freeze([
  makeDeck('hounds','Гончие','Дешёвые отряды, ранения и абордаж',[
    'VB2-002','VB2-004','VB2-006','VB2-067','VB2-069','VB2-071','VB2-075','VB2-076','VB2-077','VB2-085']),
  makeDeck('mammoths','Чёрные мамонты','Провокация, броня и тяжёлые отряды',[
    'VB2-002','VB2-013','VB2-015','VB2-068','VB2-069','VB2-075','VB2-076','VB2-077','VB2-085','VB2-087']),
])
