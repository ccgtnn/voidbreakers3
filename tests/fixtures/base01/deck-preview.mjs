import {catalog,decks} from './scene.mjs'


// Only aggregate the starting list. No match state or shuffled deck is needed.
function composition(deck){
 const copies=new Map()
 for(const id of deck)copies.set(id,(copies.get(id)??0)+1)
 return Array.from(copies,([id,count])=>({card:catalog[id],count}))
  .sort((a,b)=>a.card.cost-b.card.cost||a.card.name.localeCompare(b.card.name,'ru'))
}

function row({card,count}){
 const item=document.createElement('li')
 const mana=document.createElement('span')
 mana.className='deck-cost'
 mana.textContent=card.cost
 mana.setAttribute('aria-label','Мана '+card.cost)
 const name=document.createElement('strong')
 name.textContent=card.name
 const copies=document.createElement('b')
 copies.textContent='×'+count
 const type=document.createElement('small')
 type.textContent=card.kind==='unit'
  ?'Существо · атака '+card.attack+' · здоровье '+card.health
  :'Заклинание'
 const ability=document.createElement('p')
 ability.textContent=card.beast&&card.faction==='neutral'?'Зверь. Получает усиления стаи.':card.text
 item.append(mana,name,copies,type,ability)
 return item
}

export function setupDeckPreview(picker,factions,selectedDeck){
 const trigger=picker.querySelector('#view-deck')
 const dialog=document.querySelector('#deck-preview')
 const list=dialog.querySelector('ul')
 trigger.hidden=false
 trigger.onclick=()=>{
  const side=selectedDeck()
  const deck=decks[side]
  const entries=composition(deck)
  const units=entries.reduce((sum,{card,count})=>sum+(card.kind==='unit'?count:0),0)
  dialog.querySelector('h2').textContent=factions[side].name
  const title=factions[side].deck
  dialog.querySelector('header p').textContent=(title?'«'+title+'» · ':'')+'Карт '+deck.length+' · Существ '+units+' · Заклинаний '+(deck.length-units)
  list.replaceChildren(...entries.map(row))
  dialog.showModal()
  list.scrollTop=0
 }
 dialog.querySelector('button').onclick=()=>dialog.close()
}
