import { createCatalog } from '../../shared/contracts/catalog.ts'
import type { CardDefinition } from '../../shared/contracts/cards.ts'
import { pveCatalog, pveDecks } from './pve.ts'

// Temporary neutral candidates. Neither is collectible or saved to deck drafts.
export const FLURRY_TRIAL_VERSION='vb3-base03-flurry-trial-v1'
export const FLURRY_DUELIST='VB3-TRIAL-FLURRY-01'
export const FLURRY_GRANT='VB3-TRIAL-FLURRY-02'
export const flurryCandidates:readonly CardDefinition[]=[
 {id:FLURRY_DUELIST,faction:'neutral',name:'Дуэлянт рубежа',artId:'vb2-075',
  rarity:'common',cost:3,kind:'unit',attack:2,health:3,keywords:['flurry'],abilities:[],
  text:'Шквал. Может атаковать дважды за ход.'},
 {id:FLURRY_GRANT,faction:'neutral',name:'Двойной удар',artId:'ven-slash',
  rarity:'rare',cost:2,kind:'spell',aim:'allyUnit',effect:{kind:'grantFlurry',scope:'chosen'},
  text:'Дайте союзному существу Шквал (две атаки за ход).'}
]
export const flurryTrialCatalog=createCatalog([...Object.values(pveCatalog),...flurryCandidates])

// Same 20-card archetypes, replacing two neutral pairs. Keep the mana curve:
// 3-cost Courier -> Duelist, 2-cost Marksman/Guard -> Double Strike.
export const flurryTrialDecks=pveDecks.map((d,i)=>{
 if(i!==7&&i!==11)return d
 const grantReplaces=i===7?'VB2-071':'VB2-069'
 return {...d,id:'trial-flurry-'+d.id,name:d.name+' · Шквал',
  description:i===7?'Поставьте Метку и атакуйте дважды. 2 Дуэлянта, 2 Двойных удара.':
   'Усилите Росток, затем дайте ему Шквал. 2 Дуэлянта, 2 Двойных удара.',
  cards:d.cards.map(id=>id==='VB2-075'?FLURRY_DUELIST:id===grantReplaces?FLURRY_GRANT:id)}
})
