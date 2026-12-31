import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { CARD_CATALOG_VERSION, starterCatalog as c, starterDecks, cardArtUrl } from '../src/modules/cards/index.ts'
import { startBattle, dispatch, getLegalActions, project } from '../src/modules/battle/index.ts'

const source=JSON.parse(readFileSync(new URL('./fixtures/vb2-starter-source.json',import.meta.url),'utf8'))
const ids=Object.keys(c),pirate='VB2-TOKEN-HOUND-PIRATE'
const label={common:'Обычная',rare:'Редкая',epic:'Эпическая',legendary:'Легендарная'}
const n=(...a)=>[...a,...Array(24).fill('VB2-067')]
const make=(a,b=n(),opts={})=>startBattle(c,{matchId:'starter-test',catalogVersion:CARD_CATALOG_VERSION,decks:[n(...a),b],seed:42,shuffle:false,...opts})
const legal=s=>getLegalActions(c,s,s.active)
const commit=(s,cmd)=>{assert.ok(cmd,'expected legal command');const r=dispatch(c,s,cmd);assert.equal(r.ok,true,r.reason);return r.state}
const end=s=>commit(s,legal(s).find(a=>a.kind==='end'))
const reach=(s,mana)=>{for(let i=0;i<10&&s.sides[0].mana<mana;i++)s=end(end(s));assert.equal(s.active,0);assert.ok(s.sides[0].mana>=mana);return s}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const play=(s,id,slot,target)=>{const hand=s.sides[s.active].hand.find(h=>h.cardId===id);assert.ok(hand,id);return commit(s,legal(s).find(a=>a.kind==='play'&&a.handUid===hand.uid&&a.slot===slot&&equal(a.target,target)))}
const hero=side=>({kind:'hero',side})
const ref=(s,side,slot)=>({kind:'unit',side,slot,uid:s.sides[side].board[slot].uid})
const attack=(s,slot,t)=>commit(s,legal(s).find(a=>a.kind==='attack'&&a.source.slot===slot&&equal(a.target,t)))
const boardIds=(s,side)=>s.sides[side].board.filter(Boolean).map(u=>u.cardId)

test('catalog keeps source identity, rarity, cost, stats and exact text of all 14 released cards',()=>{
  assert.equal(ids.length,15)
  assert.equal(source.cards.length,14)
  for(const {card:x} of source.cards){
    const d=c[x.id];assert.ok(d,x.id);assert.equal(d.name,x.name);assert.equal(d.text,x.text);assert.equal(d.cost,x.cost)
    assert.equal(label[d.rarity],x.rarity);assert.equal(d.faction,x.faction==='Вольные легионы'?'legions':'neutral')
    assert.equal(d.kind,x.type==='Существо'?'unit':'spell');assert.equal(d.artId,x.id.toLowerCase())
    if(d.kind==='unit')assert.equal(d.attack+'/'+d.health,x.stats)
    assert.ok(Object.isFrozen(d))
  }
  assert.equal(c[pirate].name,source.token.name);assert.equal(c[pirate].attack,source.token.attack)
  assert.equal(c[pirate].health,source.token.health);assert.deepEqual(c[pirate].keywords,source.token.keywords)
  assert.equal(c[pirate].token,true)
  for(const id of ['VB2-008','VB2-016'])assert.equal(c[id],undefined,'unported legendary must not be playable')
})

test('all 15 art files are byte-identical to their originals and each card has a resolvable illustration',()=>{
  assert.equal(source.art.length,15)
  assert.equal(readdirSync('src/modules/cards/art').length,15)
  for(const p of source.art){
    const url=cardArtUrl(p.artId),data=readFileSync(new URL(url))
    const sha=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex')
    assert.equal(sha,p.sha,p.path);assert.equal(data.subarray(8,12).toString(),'WEBP')
  }
  for(const id of ids)assert.ok(cardArtUrl(c[id].artId),id)
  assert.equal(cardArtUrl('unknown'),undefined);assert.equal(cardArtUrl('constructor'),undefined)
})

test('both provisional starter decks have 20 valid non-token cards and distinct faction card packages',()=>{
  assert.equal(starterDecks.length,2)
  for(const d of starterDecks){
    const counts=new Map();assert.equal(d.cards.length,20);assert.equal(new Set(d.cards).size,10)
    for(const id of d.cards){assert.ok(c[id]&&!c[id].token,id);counts.set(id,(counts.get(id)||0)+1)}
    assert.ok([...counts.values()].every(n=>n<=2));assert.ok(Object.isFrozen(d.cards))
  }
  assert.ok(starterDecks[0].cards.includes('VB2-006'));assert.ok(!starterDecks[1].cards.includes('VB2-006'))
  assert.ok(starterDecks[1].cards.includes('VB2-015'));assert.ok(!starterDecks[0].cards.includes('VB2-015'))
  assert.throws(()=>startBattle(c,{matchId:'token',catalogVersion:CARD_CATALOG_VERSION,decks:[[pirate],['VB2-067']],seed:1}),/Invalid decks/)
})

test('Кровавый след: 1 to an unwounded target, 3 to already wounded target, same for own hero',()=>{
  let s=reach(make(['VB2-002','VB2-002','VB2-002']),3)
  s=play(s,'VB2-002',undefined,hero(1));assert.equal(s.sides[1].health,23)
  s=play(s,'VB2-002',undefined,hero(1));assert.equal(s.sides[1].health,20)
  s=play(s,'VB2-002',undefined,hero(0));assert.equal(s.sides[0].health,23)
})

test('Вербовщик Гончих: deploys one real pirate with rush, cannot hit hero on summon turn',()=>{
  let s=make(['VB2-004'],n('VB2-067'));s=end(s);s=play(s,'VB2-067',4);s=end(s)
  s=play(s,'VB2-004',5);assert.deepEqual(boardIds(s,0),[pirate,'VB2-004'])
  const p=s.sides[0].board[0];assert.equal(p.attack,1);assert.equal(p.health,1)
  const a=legal(s).filter(x=>x.kind==='attack'&&x.source.uid===p.uid);assert.equal(a.length,1);assert.deepEqual(a[0].target,ref(s,1,4))
  assert.ok(!legal(s).some(x=>x.kind==='attack'&&x.source.slot===5))
})

test('На абордаж! summons exactly three pirates, but cannot overflow the eight-slot field',()=>{
  let s=reach(make(['VB2-006','VB2-006','VB2-006']),3)
  s=play(s,'VB2-006');assert.deepEqual(boardIds(s,0),Array(3).fill(pirate))
  s=reach(end(end(s)),3);s=play(s,'VB2-006');assert.equal(boardIds(s,0).length,6)
  s=reach(end(end(s)),3);s=play(s,'VB2-006');assert.equal(boardIds(s,0).length,8)
  assert.equal(s.events.filter(e=>e.kind==='summon').length,2)
})

test('Бронепехотинец provokes enemies and leaves exactly 3 hero armor on death',()=>{
  let s=make(['VB2-013'],n('VB2-087'));s=reach(s,4);s=play(s,'VB2-013',4)
  s=end(s);s=reach(end(s),7);s=end(s);s=play(s,'VB2-087',1)
  s=end(end(s));assert.ok(legal(s).filter(a=>a.kind==='attack').every(a=>a.target.kind==='unit'&&a.target.slot===4))
  s=attack(s,1,ref(s,0,4));assert.equal(s.sides[0].board[4],null);assert.equal(s.sides[0].armor,3)
})

test('Мобильный бастион grants three armor each owner end turn, not enemy end or deployment',()=>{
  let s=reach(make(['VB2-015']),7);s=play(s,'VB2-015',7);assert.equal(s.sides[0].armor,0)
  s=end(s);assert.equal(s.sides[0].armor,3);s=end(s);assert.equal(s.sides[0].armor,3);s=end(s);assert.equal(s.sides[0].armor,6)
})

test('neutral targeted damage and healing match original recipes',()=>{
  let s=make(['VB2-071','VB2-077'],n('VB2-067'))
  s=end(s);s=play(s,'VB2-067',0);s=end(s);s=play(s,'VB2-071',0,ref(s,1,0))
  assert.equal(s.sides[1].board[0].health,2)
  s=end(end(s));s=play(s,'VB2-077',5,ref(s,1,0));assert.equal(s.sides[1].board[0].health,3)
})

test('neutral death effects draw one card and heal three health, exactly once',()=>{
  let s=reach(make(['VB2-068','VB2-075'],n('VB2-087','VB2-085','VB2-002')),4)
  s=play(s,'VB2-068',4);s=play(s,'VB2-075',5)
  s=end(s);s=play(s,'VB2-002',undefined,hero(0));assert.equal(s.sides[0].health,23)
  s=reach(end(s),7);s=end(s);s=play(s,'VB2-087',0);s=end(end(s));s=attack(s,0,ref(s,0,4));assert.equal(s.sides[0].health,24)
  s=play(s,'VB2-085',1);s=end(end(s));const count=s.sides[0].hand.length
  s=attack(s,1,ref(s,0,5));assert.equal(s.sides[0].hand.length,Math.min(10,count+1));assert.ok(s.events.some(e=>e.kind==='draw'&&e.side===0)||s.events.some(e=>e.kind==='burn'&&e.side===0))
})

function command(s){
 const a=legal(s),v=project(s,s.active)
 // Test-only deterministic heuristic from own view. Not a production AI or balance measure.
 const score=x=>{
  if(x.kind==='attack')return x.target.kind==='hero'?100:80
  if(x.kind==='play'){
    const id=v.hand.find(h=>h.uid===x.handUid)?.cardId,d=c[id]
    if(d?.kind==='spell'&&x.target&&x.target.side===s.active)return -100
    if(id==='VB2-071'&&x.target?.side===s.active)return -100
    if(id==='VB2-077'&&x.target?.side!==s.active)return -100
    return 10+(d?.cost??0)
  }
  return x.kind==='end'?0:-1000
 }
 return a.toSorted((x,y)=>score(y)-score(x))[0]
}
function match(seed,reverse=false){
 let s=startBattle(c,{matchId:'starter-match',catalogVersion:CARD_CATALOG_VERSION,seed,decks:reverse?[starterDecks[1].cards,starterDecks[0].cards]:[starterDecks[0].cards,starterDecks[1].cards]})
 const commands=[]
 while(s.winner===null&&commands.length<500){const x=command(s);commands.push(x);s=commit(s,x)}
 assert.notEqual(s.winner,null);return {winner:s.winner,revision:s.revision,commands}
}
test('eight headless matches with real decks finish; identical seed and commands reproduce exactly',()=>{
 for(const seed of [1,2,42,99])for(const reverse of [false,true]){const r=match(seed,reverse);assert.ok(r.revision>5)}
 assert.deepEqual(match(42),match(42))
})
