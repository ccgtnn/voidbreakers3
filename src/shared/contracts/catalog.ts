import type { CardDefinition, Catalog } from './cards.ts'
const aims = new Set(['markedEnemyUnit','fullHealthEnemyUnit','enemyUnit','enemyCharacter','enemyRow','allyUnit','allyCharacter','allyRow','anyUnit','anyCharacter'])
const scopes = new Set(['chosen','source','ownHero','enemyHero','allyUnits','otherBeasts','enemyUnits','enemyFrozenUnits','chosenRow'])
const keywords = new Set(['taunt','ward','rush','charge','healGrowth','flurry'])
const triggers = new Set(['deploy','death','turnStart','turnEnd','enemyTurnEnd'])
const rarities = new Set(['common','rare','epic','legendary'])
const integer = (x: unknown, min: number, max: number) => Number.isSafeInteger(x) && Number(x)>=min && Number(x)<=max
const record = (x: unknown): x is Record<string, unknown> => Boolean(x && typeof x==='object' && !Array.isArray(x))
const id = (x: unknown): x is string => typeof x==='string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,95}$/.test(x) && !['__proto__','constructor','prototype'].includes(x)
function requireValue(ok: unknown, label: string): asserts ok {
  if (!ok) throw new Error('Invalid catalog: '+label)
}
function checkEffect(e: unknown, refs: {units:Set<string>;tokens:Set<string>}, context: {aim?: unknown; source: boolean; deploy?:boolean; turnStart?:boolean}, budget: {nodes:number}, depth=0): void {
  requireValue(depth<=8 && ++budget.nodes<=128 && record(e), 'effect limit/shape')
  const scope=e.scope
  requireValue(scope!=='otherBeasts'||(context.source&&e.kind==='buffStats'),'pack requires a unit buff')
  requireValue(scope!=='enemyFrozenUnits'||e.kind==='damage','frozen enemies require damage')
  const scoped=['damage','heal','armor','woundedDamage','buffStats','freeze','grantWard','grantFlurry'].includes(String(e.kind))
  if(scoped){
    requireValue(typeof scope==='string'&&scopes.has(scope),'scope')
    requireValue(scope!=='chosen'||(context.aim&&context.aim!=='allyRow'&&context.aim!=='enemyRow'),'chosen requires character aim')
    requireValue(scope!=='chosenRow'||context.aim==='allyRow'||context.aim==='enemyRow','chosenRow requires row aim')
    requireValue(scope!=='source'||context.source,'source requires unit ability')
    if(['buffStats','freeze','grantWard','grantFlurry'].includes(String(e.kind))){
      requireValue(scope!=='ownHero'&&scope!=='enemyHero','unit-only scope')
      requireValue(scope!=='chosen'||['markedEnemyUnit','fullHealthEnemyUnit','enemyUnit','allyUnit','anyUnit'].includes(String(context.aim)),'unit-only chosen aim')
    }
  }
  switch(e.kind){
    case 'damage': case 'heal': case 'armor':
      requireValue(integer(e.amount,1,1000),'amount');break
    case 'armorShot':
      requireValue(!context.source&&((scope==='chosenRow'&&context.aim==='enemyRow')||
        (scope==='chosen'&&(context.aim==='enemyUnit'||context.aim==='enemyCharacter'))),'armor shot target')
      requireValue(integer(e.amount,1,100)&&integer(e.cap,1,100),'armor shot values')
      break
    case 'woundedDamage': requireValue(integer(e.amount,1,1000)&&integer(e.woundedAmount,1,1000),'wounded damage');break
    case 'consumeTokens':
      requireValue(context.deploy&&!context.aim&&id(e.cardId),'consume requires untargeted deploy and token ID')
      refs.tokens.add(e.cardId)
      requireValue(integer(e.attack,0,100)&&integer(e.health,0,100)&&(e.attack!==0||e.health!==0),'consume bonus')
      break
    case 'buffStats': requireValue(integer(e.attack,0,100)&&integer(e.health,0,100)&&(e.attack!==0||e.health!==0),'buff');break
    case 'freeze': case 'grantWard': case 'grantFlurry': break
    case 'wardFormation':
      requireValue(context.source&&context.turnStart&&integer(e.minPerRow,1,4)&&integer(e.attack,0,100)&&integer(e.health,0,100)&&e.flurry===true,'ward formation requires turnStart and valid reward')
      break
    case 'markEnemy':
      requireValue(scope==='chosen'&&context.aim==='enemyUnit','mark requires enemy unit aim');break
    case 'destroyMarked':
      requireValue(scope==='chosen'&&context.aim==='markedEnemyUnit'&&integer(e.maxHeroDamage,1,1000),'marked destruction requires marked enemy aim and damage cap');break
    case 'temporaryMana': requireValue(!context.source&&!context.aim&&depth===0,'temporary mana spell');break
    case 'draw': requireValue(integer(e.count,1,10),'draw count');break
    case 'summon': requireValue(id(e.cardId)&&integer(e.count,1,8),'summon');refs.units.add(e.cardId);break
    case 'combo':
      requireValue(context.deploy||!context.source,'combo requires play')
      requireValue(typeof e.activeText==='string'&&e.activeText.trim(),'combo description')
      checkEffect(e.bonus,refs,context,budget,depth+1)
      if(e.base!==undefined)checkEffect(e.base,refs,context,budget,depth+1)
      break
    case 'sequence':
      requireValue(Array.isArray(e.effects)&&e.effects.length>0&&e.effects.length<=16,'sequence')
      for(const nested of e.effects)checkEffect(nested,refs,context,budget,depth+1)
      break
    default: throw new Error('Invalid catalog: unsupported effect '+String(e.kind))
  }
}
function deepFreeze<T>(x:T):T {
  if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.freeze(x);for(const v of Object.values(x))deepFreeze(v)}
  return x
}
// Normalize and validate external JSON once; details are deliberately not read from card text.
export function createCatalog(input: readonly unknown[]): Catalog {
  const out: Record<string,CardDefinition>=Object.create(null), refs={units:new Set<string>(),tokens:new Set<string>()}
  requireValue(Array.isArray(input) && input.length>0,'empty')
  for(const raw of input){
    requireValue(record(raw)&&id(raw.id)&&id(raw.faction)&&id(raw.artId),'identity')
    requireValue(!Object.hasOwn(out,raw.id),'duplicate '+raw.id)
    requireValue(typeof raw.name==='string'&&raw.name.trim()&&typeof raw.text==='string'&&rarities.has(String(raw.rarity))&&integer(raw.cost,0,10),'metadata '+raw.id)
    requireValue(raw.aim===undefined||aims.has(String(raw.aim)),'aim '+raw.id)
    requireValue(raw.onMarkedEnemyDeath===undefined||raw.kind==='unit'&&raw.onMarkedEnemyDeath==='drawOncePerTurn','marked enemy death reaction')
    requireValue(raw.onOwnTurnHeroLoss===undefined||raw.kind==='unit'&&
      (raw.onOwnTurnHeroLoss==='growSelf'||raw.onOwnTurnHeroLoss==='reflectLoss'),'own-turn hero loss reaction')
    requireValue(raw.legend===undefined||raw.kind==='unit'&&raw.rarity==='legendary'&&
      ['heart','debt','keel','memory','mirror','fang'].some(x=>x===raw.legend),'legend ability')
    requireValue(raw.frontRowSpellDamage===undefined||raw.kind==='unit'&&integer(raw.frontRowSpellDamage,1,10),'front row spell aura')
    requireValue(raw.beast===undefined||(raw.kind==='unit'&&raw.beast===true),'beast')
    if(raw.kind==='unit'){
      requireValue(integer(raw.attack,0,1000)&&integer(raw.health,1,1000)&&Array.isArray(raw.abilities)&&raw.abilities.length<=16,'unit '+raw.id)
      requireValue(raw.token===undefined||raw.token===true,'token')
      requireValue(raw.keywords===undefined||(Array.isArray(raw.keywords)&&raw.keywords.every(k=>keywords.has(String(k)))&&new Set(raw.keywords).size===raw.keywords.length),'keywords')
      const budget={nodes:0}
      for(const ability of raw.abilities){
        requireValue(record(ability)&&triggers.has(String(ability.on)),'trigger')
        requireValue(ability.row===undefined||ability.row==='front'||ability.row==='back','ability row')
        checkEffect(ability.effect,refs,{aim:ability.on==='deploy'?raw.aim:undefined,source:true,deploy:ability.on==='deploy',turnStart:ability.on==='turnStart'},budget)
      }
    }else if(raw.kind==='spell'){
      checkEffect(raw.effect,refs,{aim:raw.aim,source:false},{nodes:0})
    }else throw new Error('Invalid catalog: unsupported card kind '+String(raw.kind))
    out[raw.id]=deepFreeze(structuredClone(raw) as unknown as CardDefinition)
  }
  for(const ref of refs.tokens)requireValue(out[ref]?.kind==='unit'&&out[ref].token,'unknown token '+ref)
  for(const ref of refs.units)requireValue(out[ref]?.kind==='unit','unknown summon '+ref)
  return Object.freeze(out)
}
