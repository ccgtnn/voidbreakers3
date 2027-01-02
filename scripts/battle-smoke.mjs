// Real UI integration: the browser receives only a deterministic random seed.
// An independent engine instance is the oracle, never a hook into the Vue match.
import { meleeSmoke } from './melee-smoke.mjs'
import { landingSmoke } from './landing-smoke.mjs'
import { handInput } from './hand-smoke.mjs'
import { rapidInput } from './rapid-input.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
import { startBattle, dispatch, project, getLegalActions } from '../src/modules/battle/index.ts'
import { starterDecks, starterCatalog as catalog, CARD_CATALOG_VERSION } from '../src/modules/cards/index.ts'
import { chooseOpponent } from '../src/app/battle/opponent.ts'
const shell='.combat-shell'
const slot=(p,side,index)=>p.locator('[data-slot="'+side+':'+index+'"]')
const hero=(p,side)=>p.locator('[data-hero="'+side+'"]')
const end=p=>p.locator('.player-hud .end-turn')
const card=(p,uid)=>p.locator('[data-hand-uid="'+uid+'"]')
const stateFor=(seed,deck)=>startBattle(catalog,{matchId:'browser-oracle',catalogVersion:CARD_CATALOG_VERSION,seed,decks:[starterDecks[deck].cards,starterDecks[1-deck].cards]})
function advance(state,command){
 const result=dispatch(catalog,state,command)
 assert.ok(result.ok,result.reason)
 return result.state
}
const actions=s=>getLegalActions(catalog,s,s.active)
const choose=(s,a=actions(s))=>chooseOpponent(project(s,s.active),a,catalog)
function botTurn(s){
 for(let n=0;s.active===1&&s.winner===null;n++){
  assert.ok(n<41,'opponent guard')
  s=advance(s,choose(s))
 }
 return s
}
const touchSessions=new WeakMap()
async function touchSession(p){
 let session=touchSessions.get(p)
 if(!session){session=await p.context().newCDPSession(p);touchSessions.set(p,session)}
 return session
}
async function click(p,locator,touch){
 if(!touch)return locator.click()
 await locator.scrollIntoViewIfNeeded()
 const b=await locator.boundingBox();assert.ok(b,'tap geometry')
 const session=await touchSession(p)
 await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2,id:0}]})
 await p.waitForTimeout(55)
 await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
}
function target(p,t){return t.kind==='hero'?hero(p,t.side):slot(p,t.side,t.slot)}
async function drag(p,from,to,touch){
 await from.scrollIntoViewIfNeeded()
 const a=await from.boundingBox(),b=await to.boundingBox()
 assert.ok(a&&b,'drag geometry')
 const x=a.x+a.width/2,y=a.y+a.height/2,tx=b.x+b.width/2,ty=b.y+b.height/2
 if(touch){
  const session=await touchSession(p)
  {
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:0}]})
   // Move vertically first to disambiguate a card drag from native horizontal hand scroll.
   await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+(ty-y)*.22,id:0}]})
   for(let i=1;i<=7;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(tx-x)*i/7,y:y+(ty-y)*(.22+.78*i/7),id:0}]})
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }
 }else{
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(tx,ty,{steps:8});await p.mouse.up()
 }
}
async function ready(p,s){
 await p.waitForFunction(({revision,finished})=>{
  const el=document.querySelector('.combat-shell')
  return el?.getAttribute('data-revision')===String(revision)&&
   (finished||el.getAttribute('aria-busy')==='false')
 },{revision:s.revision,finished:s.winner!==null},{timeout:6000})
}
async function check(p,s){
 await ready(p,s)
 const v=project(s,0)
 assert.equal(await p.locator('.board-slot').count(),16)
 assert.equal(await p.locator('.hand-card').count(),v.hand.length)
 for(const side of [0,1]){
  assert.equal(Number(await hero(p,side).locator('.hero-health').innerText()),Math.max(0,v.fighters[side].health))
  assert.equal(await hero(p,side).locator('.hero-armor').count(),v.fighters[side].armor?1:0)
  const actual=await p.locator('[data-slot^="'+side+':"]').evaluateAll(els=>els.map(e=>e.classList.contains('occupied')?[Number(e.querySelector('.unit-atk').textContent),Number(e.querySelector('.unit-hp').textContent)]:null))
  assert.deepEqual(actual,v.fighters[side].board.map(u=>u?[u.attack,Math.max(0,u.health)]:null))
 }
 assert.deepEqual(await p.locator('.hand-card').evaluateAll(els=>els.map(e=>Number(e.dataset.handUid))),v.hand.map(h=>h.uid))
}
async function geometry(p){
 const g=await p.evaluate(()=>{
  const hand=document.querySelector('.combat-hand').getBoundingClientRect(),board=document.querySelector('.combat-board').getBoundingClientRect()
  const slots=[...document.querySelectorAll('.board-slot')].map(e=>e.getBoundingClientRect())
  return {w:innerWidth,h:innerHeight,doc:document.documentElement.scrollWidth,handBottom:hand.bottom,boardTop:board.top,boardBottom:board.bottom,slots:slots.every(r=>r.width>=44&&r.height>=44&&r.top>=board.top&&r.bottom<=board.bottom)}
 })
 assert.ok(g.doc<=g.w+1,JSON.stringify(g))
 assert.ok(g.handBottom<=g.h+1,'hand outside viewport '+JSON.stringify(g))
 assert.ok(g.slots,JSON.stringify(g))
 return g
}
async function setupPage(browser,base,{width,height,touch,seed,deck,reducedMotion=true,fromMenu=true,dpr=1,campaign=false}){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,isMobile:touch,hasTouch:touch})
 const p=await context.newPage()
 p.setDefaultTimeout(6000)
 const errors=[],requests=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('requestfailed',r=>errors.push(r.url()+': '+r.failure()?.errorText))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 p.on('request',r=>requests.push(r.url()))
 await p.addInitScript(({seed,reducedMotion})=>{
  const native=crypto.getRandomValues.bind(crypto)
  crypto.getRandomValues=arr=>{if(arr instanceof Uint32Array&&arr.length===1){arr[0]=seed;return arr}return native(arr)}
  try{localStorage.setItem('vb3:preferences:v1',JSON.stringify({reducedMotion,volume:70}))}catch{}
  // Track actual opponent timers, without changing their speed or behavior.
  const timers=new Set(),set=window.setTimeout.bind(window),clear=window.clearTimeout.bind(window)
  window.setTimeout=(fn,delay,...args)=>{
   if(delay!==360&&delay!==35)return set(fn,delay,...args)
   const id=set(()=>{timers.delete(id);fn(...args)},delay)
   timers.add(id);return id
  }
  window.clearTimeout=id=>{timers.delete(id);return clear(id)}
  window.__smokePendingBotTimers=()=>timers.size
 },{seed,reducedMotion})
 await p.goto(base+(fromMenu?'':'#/battle'))
 if(fromMenu){
  await p.getByRole('heading',{name:'Сражение'}).waitFor()
  await p.waitForLoadState('networkidle')
  assert.equal(requests.filter(x=>x.includes('.webp')).length,3)
  assert.ok(!requests.some(x=>/BattlePage|forge-|vb2-004-/.test(x)),'menu loaded battle assets')
  await click(p,campaign?p.getByRole('link',{name:/Кампании/}):p.locator('.hero'),touch)
 }
 if(campaign){
  await p.getByRole('button',{name:/Начать · Глава 1/}).tap()
  await p.getByRole('button',{name:'Начать бой'}).tap()
 }else{
  await p.getByRole('heading',{name:'Сражение',exact:true}).waitFor()
  await click(p,p.locator('.deck-choice').nth(deck),touch)
 }
 await p.locator(shell).waitFor()
 await p.waitForLoadState('networkidle')
 assert.ok(await p.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0)))
 return {p,context,errors,requests}
}
async function execute(p,s,a,touch,mode='tap'){
 if(a.kind==='end'){await click(p,end(p),touch);return botTurn(advance(s,a))}
 if(a.kind==='play'){
  const h=card(p,a.handUid)
  if(mode==='drag'&&a.slot!==undefined)await drag(p,h,slot(p,0,a.slot),touch)
  else if(mode==='drag'&&a.target)await drag(p,h,target(p,a.target),touch)
  else if(mode==='drag')await drag(p,h,slot(p,0,7),touch)
  else{
   await click(p,h,touch)
   if(a.slot!==undefined){
    if(mode==='negative'){
     // An enemy empty slot or an unrelated target cannot place our unit or consume the card.
     const forbidden=p.locator('[data-slot^="1:"]:not(.occupied)').first()
     if(await forbidden.count())await click(p,forbidden,touch)
     assert.equal(await p.locator(shell).getAttribute('data-revision'),String(s.revision))
     assert.ok(await h.evaluate(el=>el.classList.contains('selected')))
    }
    assert.ok(await slot(p,0,a.slot).evaluate(el=>el.classList.contains('placeable')),'slot not advertised')
    await click(p,slot(p,0,a.slot),touch)
   }else if(!a.target)await click(p,p.getByRole('button',{name:'Разыграть',exact:true}),touch)
  }
  if(a.target&&(a.slot!==undefined||mode!=='drag')){
   assert.ok(await target(p,a.target).evaluate(el=>el.classList.contains('targetable')),'target not advertised')
   await click(p,target(p,a.target),touch)
  }
 }else if(a.kind==='attack'){
  if(mode==='drag')await drag(p,slot(p,0,a.source.slot),target(p,a.target),touch)
  else{
   await click(p,slot(p,0,a.source.slot),touch)
   assert.ok(await target(p,a.target).evaluate(el=>el.classList.contains('targetable')))
   await click(p,target(p,a.target),touch)
  }
 }else throw Error('Unexpected command '+a.kind)
 return advance(s,a)
}
async function screenshot(p,name){if(process.env.SMOKE_SCREENSHOTS){await p.screenshot({path:path.join(process.env.SMOKE_SCREENSHOTS,name+'.png'),fullPage:true})}}

async function fullMatch(browser,base,config){
 const {p,context,errors}=await setupPage(browser,base,config)
 const {seed,deck,touch,width}=config
 let s=stateFor(seed,deck),steps=0,coverage=new Set()
 try{
  await check(p,s);await geometry(p)
  await screenshot(p,'battle-opening-'+width)
  while(s.winner===null&&steps++<250){
   const legal=actions(s),v=project(s,0)
   // Cover targeted deployment on our own side before other actions where available.
   const ownDeploy=legal.find(a=>a.kind==='play'&&a.slot!==undefined&&a.target?.kind==='unit'&&a.target.side===0&&catalog[v.hand.find(h=>h.uid===a.handUid).cardId].id==='VB2-077')
   const spell=legal.find(a=>a.kind==='play'&&a.slot===undefined&&a.target?.kind==='hero'&&a.target.side===1)
   const unit=legal.find(a=>a.kind==='play'&&a.slot===4&&a.target===undefined)
   const a=(!coverage.has('own-deploy')&&ownDeploy)||(!coverage.has('spell')&&spell)||(!coverage.has('unit')&&unit)||choose(s)
   assert.ok(a)
   let mode='tap'
   if(a.kind==='play'&&a.slot!==undefined&&!coverage.has('unit')){mode='drag';coverage.add('unit')}
   if(a.kind==='play'&&a.slot===undefined&&a.target){mode='drag';coverage.add('spell')}
   if(a.kind==='play'&&a.slot===undefined&&!a.target){mode='drag';coverage.add('untargeted-spell')}
   if(a.kind==='play'&&a.slot!==undefined&&a.target?.side===0){
    coverage.add('own-deploy')
    if(a.target.kind==='unit'&&!coverage.has('own-unit-deploy')){mode='negative';coverage.add('own-unit-deploy')}
   }
   if(a.kind==='attack'&&!coverage.has('attack')){mode='drag';coverage.add('attack')}
   s=await execute(p,s,a,touch,mode)
   try{await check(p,s)}catch(error){
    console.error('UI command mismatch',width,steps,a,mode,'expected',s.revision,'actual',await p.locator(shell).getAttribute('data-revision'),'hint',await p.locator('.combat-toolbar p').innerText())
    await screenshot(p,'battle-failed-'+width);throw error
   }
   if(steps===8){await geometry(p);await screenshot(p,'battle-mid-'+width)}
  }
  assert.notEqual(s.winner,null,'UI game must end naturally')
  assert.ok(coverage.has('unit')&&coverage.has('attack'),'missing drag coverage')
  assert.equal(await p.locator('.result h2').innerText(),s.winner===0?'Победа':s.winner===1?'Поражение':'Ничья')
  await screenshot(p,'battle-result-'+width)
  await click(p,p.getByRole('button',{name:'Сыграть снова'}),touch)
  await check(p,stateFor(seed,deck))
  await click(p,p.getByRole('button',{name:'Покинуть бой'}),touch)
  if(config.campaign){
   await p.getByText('Развязка главы').waitFor()
   await p.getByRole('button',{name:/Продолжить · Глава 2/}).tap()
   await p.getByText('Золотое перо',{exact:true}).waitFor()
   await p.getByRole('button',{name:'Все главы'}).tap()
   await p.getByRole('button',{name:'Главное меню'}).tap()
   await p.getByRole('link',{name:/Кампании/}).tap()
   await p.getByText('Пройдено 1 / 3').waitFor()
   assert.deepEqual(errors,[])
   return {coverage,winner:s.winner}
  }
  try{await p.locator('.deck-choice').first().waitFor();await p.waitForTimeout(200);assert.ok(await p.locator('.deck-choice').first().isVisible(),'ghost navigation after exit')}catch(error){await screenshot(p,'battle-failed-leave-'+width);throw error}
  await click(p,p.getByRole('link',{name:'Главное меню'}),touch)
  await p.locator('.hero').waitFor()
  assert.deepEqual(errors,[])
  console.log('Full match',width,seed,steps,'commands',s.winner,'coverage:',[...coverage].join(', '))
  return {coverage,winner:s.winner}
 }finally{await context.close()}
}

async function crowdedHandAndTimers(browser,base){
 // Both reduced-motion and regular animation paths, and a full ten-card hand.
 const config={width:320,height:568,touch:true,seed:1,deck:0,reducedMotion:true}
 const {p,context,errors}=await setupPage(browser,base,config)
 try{
  let s=stateFor(config.seed,config.deck)
  for(let i=0;i<12&&s.winner===null&&s.sides[0].hand.length<10;i++){
   s=await execute(p,s,actions(s).find(a=>a.kind==='end'),true)
   await check(p,s)
  }
  assert.equal(s.sides[0].hand.length,10)
  await geometry(p)
  const scroller=p.locator('.combat-hand')
  assert.ok(await scroller.evaluate(el=>el.scrollWidth>el.clientWidth))
  const hr=await scroller.boundingBox(),session=await touchSession(p)
  const sx=hr.x+hr.width*.82,sy=hr.y+hr.height*.48
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:sx,y:sy,id:0}]})
  for(let i=1;i<=6;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:sx-hr.width*.65*i/6,y:sy,id:0}]})
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await p.waitForFunction(()=>document.querySelector('.combat-hand').scrollLeft>0)
  await check(p,s)
  for(const [width,height] of [[320,568],[390,844]]){
   if(width!==320)await p.setViewportSize({width,height})
   for(const index of [9,0]){
    const h=p.locator('.hand-card').nth(index)
    await h.tap()
    assert.equal(await h.getAttribute('aria-pressed'),'true')
    assert.equal(await p.locator('.hand-preview span').innerText(),catalog[project(s,0).hand[index].cardId].text)
    assert.equal(await p.locator(shell).getAttribute('data-revision'),String(s.revision))
    await geometry(p)
   }
   await screenshot(p,'battle-ten-cards-'+width)
  }
  assert.equal(await p.locator('.battle-fx').getAttribute('data-running'),'false')
  assert.equal(await p.locator('.battle-fx').evaluate(el=>el.width*el.height),1)
  await click(p,p.getByRole('button',{name:'Журнал боя'}),true)
  await click(p,p.getByRole('button',{name:'Сдаться'}),true)
  await p.getByRole('heading',{name:'Поражение'}).waitFor()
  await click(p,p.getByRole('link',{name:'Главное меню'}),true)
  await p.locator('.hero').waitFor()
  assert.deepEqual(errors,[])
 }finally{await context.close()}

 const normal=await setupPage(browser,base,{width:390,height:844,touch:true,seed:42,deck:0,reducedMotion:false,dpr:2})
 try{
  let s=stateFor(42,0)
  const play=actions(s).find(a=>a.kind==='play'&&a.slot===4)
  s=await execute(normal.p,s,play,true,'drag')
  await check(normal.p,s)
  assert.equal(await normal.p.locator('.event-float.summon').evaluate(el=>getComputedStyle(el).animationName),'combat-summon')
  const fx=normal.p.locator('.battle-fx')
  const visibleFx=async name=>{
   await normal.p.waitForFunction(()=>document.querySelector('.battle-fx')?.dataset.running==='true')
   // During wind-up the portrait moves in the DOM. Sample the first
   // painted frame instead of assuming a hit at a fixed wall-clock offset.
   const result=await fx.evaluate(async el=>{
    const until=performance.now()+1200
    let lit=0
    do{
     await new Promise(requestAnimationFrame)
     lit=0
     const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data
     for(let i=3;i<data.length;i+=4)if(data[i]>8)lit++
    }while(lit<=40&&el.dataset.running==='true'&&performance.now()<until)
    return {pixels:el.width*el.height,lit,pointer:getComputedStyle(el).pointerEvents}
   })
   assert.ok(result.lit>40,name+' canvas was blank: '+JSON.stringify(result))
   assert.ok(result.pixels<=900000)
   assert.equal(result.pointer,'none')
   await screenshot(normal.p,name)
  }
  await visibleFx('battle-summon-390')
  await normal.p.waitForFunction(()=>document.querySelector('.battle-fx')?.dataset.running==='false')
  assert.equal(await fx.evaluate(el=>el.width*el.height),1,'idle buffer not released')
  // Seed 42: opponent casts a damaging spell; our unit then attacks the hero
  // and trades with the opponent's next summon. No injected battle state.
  const spellRevision=s.revision+2
  s=await execute(normal.p,s,actions(s).find(a=>a.kind==='end'),true)
  await normal.p.waitForFunction(revision=>document.querySelector('.combat-shell').dataset.revision===String(revision),spellRevision)
  await visibleFx('battle-spell-390')
  await check(normal.p,s)
  s=await execute(normal.p,s,actions(s).find(a=>a.kind==='attack'),true)
  await visibleFx('battle-strike-390')
  await check(normal.p,s)
  s=await execute(normal.p,s,actions(s).find(a=>a.kind==='end'),true)
  await check(normal.p,s)
  s=await execute(normal.p,s,actions(s).find(a=>a.kind==='attack'&&a.target.kind==='unit'),true)
  await normal.p.waitForTimeout(245)
  await visibleFx('battle-death-390')
  await check(normal.p,s)
  await normal.p.emulateMedia({reducedMotion:'reduce'})
  await normal.p.waitForFunction(()=>document.querySelector('.battle-fx')?.dataset.running==='false')
  assert.equal(await fx.evaluate(el=>el.width*el.height),1,'OS motion preference did not clear buffer')
  await normal.p.emulateMedia({reducedMotion:'no-preference'})
  const oldCanvas=await fx.elementHandle()
  await click(normal.p,end(normal.p),true)
  assert.equal(await normal.p.evaluate(()=>window.__smokePendingBotTimers()),1)
  await click(normal.p,normal.p.getByRole('button',{name:'Покинуть бой'}),true)
  assert.equal(await normal.p.evaluate(()=>window.__smokePendingBotTimers()),0)
  await normal.p.waitForTimeout(450)
  assert.equal(await normal.p.locator(shell).count(),0)
  assert.equal(await oldCanvas.evaluate(el=>el.width*el.height),1,'detached canvas retained its buffer')
  await click(normal.p,normal.p.locator('.deck-choice').nth(1),true)
  await check(normal.p,stateFor(42,1))
  await click(normal.p,end(normal.p),true)
  await normal.p.evaluate(()=>location.hash='#/settings')
  await normal.p.getByRole('heading',{name:'Доступность'}).waitFor()
  assert.equal(await normal.p.evaluate(()=>window.__smokePendingBotTimers()),0,'timer survived route unmount')
  assert.deepEqual(normal.errors,[])
 }finally{await normal.context.close()}
}
export async function runBattleSmoke(browser,base){
 for(const seed of [10,20,42])await meleeSmoke(browser,base,setupPage,touchSession,seed)
 for(const mode of ['tap','drag','reduced'])await landingSmoke(browser,base,setupPage,touchSession,mode)
 for(const [w,h] of [[320,568],[390,844]])await handInput(browser,base,{setupPage,geometry,drag,touchSession},w,h)
 for(const mode of ['end','reuse','leave','fast'])await rapidInput(setupPage,browser,base,mode)
 const story=await fullMatch(browser,base,{width:320,height:740,touch:true,seed:19,deck:0,campaign:true})
 assert.equal(story.winner,0,'first chapter victory')
 const desktop=await fullMatch(browser,base,{width:1280,height:800,touch:false,seed:19,deck:0})
 const mobile=await fullMatch(browser,base,{width:390,height:844,touch:true,seed:1,deck:0})
 assert.equal(desktop.winner,0,'expected victory scenario')
 assert.equal(mobile.winner,1,'expected defeat scenario')
 const coverage=new Set([...desktop.coverage,...mobile.coverage])
 for(const feature of ['unit','attack','spell','own-deploy','own-unit-deploy','untargeted-spell'])assert.ok(coverage.has(feature),'missing coverage: '+feature)
 await crowdedHandAndTimers(browser,base)
 console.log('Battle smoke OK: natural result, replay, menu, touch/mouse drag, target selection, 10-card hand, surrender and timer cleanup.')
}
