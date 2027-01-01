import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium'})
 if(process.argv.includes('--direct'))await directPvE(browser,server.resolvedUrls.local[0])
 else if(process.argv.includes('--full'))await playFullMatch(browser,server.resolvedUrls.local[0])
 else if(process.argv.includes('--touch-rows'))await touchRows(browser,server.resolvedUrls.local[0])
 else if(process.argv.includes('--reset'))await rapidInput(browser,server.resolvedUrls.local[0],true)
 else if(process.argv.includes('--rapid'))await rapidInput(browser,server.resolvedUrls.local[0])
 else for(const [width,height,touch] of [[390,844,true],[1280,800,false]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
  p.setDefaultTimeout(4000)
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await p.goto(server.resolvedUrls.local[0]+'tests/fixtures/base01/')
  const tap=s=>touch?p.locator(s).tap():p.locator(s).click()
  const slot=i=>'[data-slot="0:'+i+'"]'
  const card=id=>'[data-card-id="VB2-'+id+'"]'
  const row=(side,r)=>'[data-row="'+side+':row:'+r+'"] .row-choice'
  const rev=async n=>p.locator('[data-revision="'+n+'"]').waitFor()
  for(const r of [0,1]){
   await rev(11)
   await tap(card('223'))
   await tap(slot(4))
   assert.equal(await p.locator('.row-choice').count(),0)
   await tap(slot(5))
   await rev(11)
   assert.equal(await p.locator('.row-choice').count(),2)
   await tap(row(0,r))
   await rev(12)
   assert.equal(await p.locator('.shield').count(),r?2:3)
   assert.equal(await p.locator(slot(5)+' .shield').count(),r)
   await tap('#reset')
  }
  await p.selectOption('#position',{index:1})
  await rev(24)
  await tap(card('024'))
  await tap(row(1,1))
  await rev(25)
  assert.equal(await p.locator('.frost').count(),2)
  await tap(card('034'))
  await tap(row(1,0))
  await rev(26)
  assert.equal(await p.locator('.foe-row .occupied').count(),2)
  await tap('.player-hud .end-turn')
  await rev(27)
  assert.equal(await p.locator('.own-row .frost').count(),2)
  await p.selectOption('#position',{index:2})
  await rev(15)
  await tap(card('106'))
  await tap('.cast-button')
  await rev(16)
  assert.equal(await p.locator('.own-row .occupied').count(),8)
  for(const i of [3,7])assert.equal(await p.locator(slot(i)+' .unit-atk').innerText(),'1')
  for(const index of [0,1,2]){
   await p.selectOption('#position',{index})
   for(const which of ['#a','#b']){
    await tap(which)
    await p.locator('.combat-shell').waitFor()
   }
  }
  assert.deepEqual(errors,[])
  console.log(width,'OK')
  await p.close()
 }
}finally{await browser?.close();await server.close()}

// Run separately with --rapid. Use the same legal play and single attack as line B.
async function rapidInput(browser,base,resetBeforeContact=false){
 const {position,match,apply}=await import('./scene.mjs')
 const initial=position(0),play=match(initial,'223:5:ar1')
 const deployed=apply(initial,play),attack=match(deployed,'hit:0:eh')
 const expected=apply(deployed,attack)
 const p=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'no-preference'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(4000)
 await p.goto(base+'tests/fixtures/base01/?fx=normal')
 await p.locator('[data-revision="11"]').waitFor()
 const time=await p.evaluate(()=>Date.now())
 await p.clock.install({time:new Date(time)})
 await p.clock.pauseAt(new Date(time+1000))
 // Use real pointer events without waiting for animation frames between clicks.
 async function click(selector){
  const box=await p.locator(selector).boundingBox()
  assert.ok(box,selector)
  // A newly mounted Vue listener ignores events timestamped at its mount time.
  await p.clock.runFor(1)
  await p.mouse.click(box.x+box.width/2,box.y+box.height/2)
 }
 const read=()=>p.evaluate(()=>({
  commands:window.arenaCommands,
  revision:Number(document.querySelector('.combat-shell').dataset.revision),
  pending:document.querySelector('.combat-shell').getAttribute('aria-busy')==='true',
  running:document.querySelector('.battle-fx').dataset.running==='true',
  mana:parseInt(document.querySelector('.player-mana b').textContent,10),
  hand:Array.from(document.querySelectorAll('.hand-card'),el=>Number(el.dataset.handUid)),
  shields:Array.from(document.querySelectorAll('.board-slot .shield'),el=>el.closest('[data-slot]').dataset.slot),
  hp:Number(document.querySelector('[data-hero="1"] .hero-health').textContent)
 }))
 const start=await read()
 assert.equal(start.mana,4)
 assert.deepEqual(start.hand,initial.sides[0].hand.map(h=>h.uid))
 await click('[data-card-id="VB2-223"]')
 await click('[data-slot="0:5"]')
 assert.deepEqual(await read(),start)
 await click('[data-row="0:row:1"] .row-choice')
 await p.clock.runFor(80)
 const before=await read()
 assert.equal(before.revision,12)
 assert.ok(before.pending&&before.running)
 assert.deepEqual(before.commands,[play])
 assert.equal(before.mana,start.mana-4)
 assert.deepEqual(before.hand,start.hand.filter(uid=>uid!==play.handUid))
 if(resetBeforeContact){
  const hint=()=>p.locator('.combat-toolbar p').textContent()
  const ownHP=()=>p.locator('[data-hero="0"] .hero-health').textContent()
  await click('[data-slot="0:0"]')
  await click('[data-hero="1"]')
  assert.equal(await hint(),'Действие принято')
  assert.deepEqual(await read(),before)
  await click('#reset')

  // The new arena starts at the same revision and reuses the same unit IDs.
  // Keep the old play in the emission log to catch even rejected late attacks.
  const restored={commands:[play],revision:11,pending:false,running:false,
   mana:4,hand:start.hand,shields:[],hp:initial.sides[1].health}
  async function checkReset(){
   assert.deepEqual(await read(),restored)
   assert.equal(Number(await ownHP()),initial.sides[0].health)
   assert.notEqual(await hint(),'Действие принято')
  }
  await checkReset()
  await p.clock.runFor(1600)
  await checkReset()

  // Use a different attacker so a leaked attack cannot satisfy this check.
  const fresh=match(initial,'hit:1:eh')
  const result=apply(initial,fresh)
  await click('[data-slot="0:1"]')
  await click('[data-hero="1"]')
  await p.clock.runFor(1200)
  const done=await read()
  assert.deepEqual(done,{...restored,commands:[play,fresh],revision:12,hp:result.sides[1].health})
  assert.deepEqual(errors,[])
  console.log('B01-05 OK',done)
  await p.close()
  return
 }
 for(let i=0;i<2;i++){
  await click('[data-slot="0:0"]')
  await click('[data-hero="1"]')
  assert.deepEqual(await read(),before)
 }
 // 240 ms landing + 220 ms row effect. Bracket contact with a frame margin.
 await p.clock.runFor(340)
 const waiting=await read()
 assert.ok(waiting.pending)
 assert.equal(waiting.revision,12)
 assert.deepEqual(waiting.commands,[play])
 await p.clock.runFor(100)
 const contact=await read()
 assert.equal(contact.revision,13)
 assert.deepEqual(contact.commands,[play,attack])
 assert.equal(contact.hp,start.hp)
 await p.clock.runFor(1200)
 const done=await read()
 assert.deepEqual(done,{commands:[play,attack],revision:13,pending:false,running:false,
  mana:before.mana,hand:before.hand,shields:['0:4','0:5'],hp:expected.sides[1].health})
 await p.clock.runFor(500)
 assert.deepEqual(await read(),done)
 assert.deepEqual(errors,[])
 console.log('B01-04 OK',done)
 await p.close()
}

// --touch-rows: the arena always displays the active player at side 0.
// Compare emissions with that view and map them back to legal engine commands.
async function touchRows(browser,base){
 const {position,match,apply,facing}=await import('./scene.mjs')
 const start=position(1)
 const ice=match(start,'24::er1'),frozen=apply(start,ice)
 const fire=match(frozen,'34::er0'),burned=apply(frozen,fire)
 const end=match(burned,'end'),passed=apply(burned,end)
 const steps=[[start,ice],[frozen,fire],[burned,end]]
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(4000)
 await p.goto(base+'tests/fixtures/base01/?fx=normal')
 await p.locator('[data-revision="11"]').waitFor()
 await p.selectOption('#position',{index:1})
 await p.locator('[data-revision="24"]').waitFor()
 const time=await p.evaluate(()=>Date.now())
 await p.clock.install({time:new Date(time)})
 await p.clock.pauseAt(new Date(time+1000))
 async function tap(selector){
  await p.clock.runFor(1)
  const box=await p.locator(selector).boundingBox()
  assert.ok(box,selector)
  await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
 }
 async function check(state,count,mana){
  const actual=await p.evaluate(()=>({
   commands:window.arenaCommands,
   revision:Number(document.querySelector('.combat-shell').dataset.revision),
   mana:parseInt(document.querySelector('.player-mana b').textContent,10),
   hand:Array.from(document.querySelectorAll('.hand-card'),el=>Number(el.dataset.handUid))
  }))
  assert.equal(actual.commands.length,count)
  actual.commands.forEach((cmd,i)=>{
   const [prior,expected]=steps[i],ui=facing(prior)
   const legal=ui.legal.find(a=>a.kind===cmd.kind&&a.handUid===cmd.handUid&&a.target?.row===cmd.target?.row)
   assert.deepEqual(cmd,legal)
   assert.deepEqual(ui.original(legal),expected)
  })
  assert.equal(actual.revision,24+count)
  assert.equal(actual.mana,mana)
  assert.deepEqual(actual.hand,state.sides[state.active].hand.map(h=>h.uid))
 }
 async function board(state,side){
  const slots=await p.locator('.board-slot.occupied').evaluateAll(list=>list.map(el=>[
   el.dataset.slot,Number(el.querySelector('.unit-hp').textContent),!!el.querySelector('.frost')
  ]))
  assert.deepEqual(slots,state.sides[0].board.flatMap((u,i)=>u?[[side+':'+i,u.health,!!u.frozenUntil]]:[]))
 }
 await check(start,0,6)
 await board(start,1)
 await tap('[data-card-id="VB2-024"]')
 await tap('[data-row="1:row:1"] .row-choice')
 await p.clock.runFor(60)
 await tap('[data-card-id="VB2-034"]')
 await tap('[data-row="1:row:0"] .row-choice')
 assert.equal(await p.locator('.combat-toolbar p').textContent(),'Действие принято')
 assert.equal(await p.locator('.battle-fx').getAttribute('data-running'),'true')
 await check(frozen,1,3)
 // Between the two contacts, all four soldiers still stand.
 await p.clock.runFor(240)
 await check(burned,2,0)
 await board(frozen,1)
 assert.deepEqual(frozen.sides[0].board.flatMap((u,i)=>u?.frozenUntil?[i]:[]),[4,5])
 assert.deepEqual(burned.events.filter(e=>e.kind==='damage').map(e=>e.target.slot),[0,1,2,3])
 await p.clock.runFor(1200)
 await check(burned,2,0)
 await board(burned,1)
 await tap('.player-hud .end-turn')
 await check(passed,3,passed.sides[0].mana)
 await p.clock.runFor(1400)
 await check(passed,3,passed.sides[0].mana)
 await board(passed,0)
 assert.equal(await p.locator('.own-row .frost').count(),2)
 assert.deepEqual(errors,[])
 console.log('B01-06 OK: 24 → 25 queued → 26 → 27',ice,fire)
 await p.close()
}

// Only drive the human seat. Advance virtual time for each automatic opponent action.
async function playFullMatch(browser,base){
 const {opponentDelay}=await import('../../../src/modules/battle-view/opponentTurn.ts')
 const {fullMatch,facing,apply,match,botCommand,catalog}=await import('./scene.mjs')
 const {startBattle}=await import('../../../src/modules/battle/index.ts')
 const {default:data}=await import('./data.json',{with:{type:'json'}})
 const p=await browser.newPage({viewport:{width:390,height:844}})
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 p.setDefaultTimeout(4000)
 const observe=await observeDeals(p)
 await p.goto(base+'tests/fixtures/base01/?seed=15')
 await p.locator('[data-revision="11"]').waitFor()
 await p.selectOption('#position','full')
 const names=['Орден Солнца','Коллегия стихий']
 const portraits=await p.locator('#factions img').evaluateAll(images=>images.map(i=>i.src))
 assert.equal(new Set(portraits).size,2)
 let faction=0
 const time=await p.evaluate(()=>Date.now())
 await p.clock.install({time:new Date(time)})
 await p.clock.pauseAt(new Date(time+1000))
 async function click(selector){
  await p.clock.runFor(1)
  await p.locator(selector).evaluate(el=>el.click())
 }
 const slot=(side,i)=>'[data-slot="'+side+':'+i+'"]'
 async function check(state){
  const actual=await p.evaluate(()=>({
   revision:Number(document.querySelector('.combat-shell').dataset.revision),
   player:document.querySelector('.player-hud strong').textContent,
   enemy:document.querySelector('.foe-hud strong').textContent,
   portraits:[0,1].map(i=>document.querySelector('[data-hero="'+i+'"] img').src),
   locked:document.querySelector('.player-hud .end-turn').disabled,
   hand:Array.from(document.querySelectorAll('.hand-card'),el=>[Number(el.dataset.handUid),el.dataset.cardId]),
   hp:Array.from(document.querySelectorAll('.hero-health'),el=>Number(el.textContent)),
   occupied:document.querySelectorAll('.board-slot.occupied').length
  }))
  assert.deepEqual(actual,{
   revision:state.revision,player:names[faction],enemy:names[1-faction],
   portraits:[portraits[faction],portraits[1-faction]],locked:state.active===1||state.winner!==null,
   hand:state.sides[0].hand.map(h=>[h.uid,h.cardId]),
   hp:[1,0].map(i=>Math.max(0,state.sides[i].health)),
   occupied:state.sides.reduce((n,f)=>n+f.board.filter(Boolean).length,0)
  })
 }
 async function start(){
  assert.equal(await p.locator('.combat-shell').count(),0)
  assert.equal(await p.locator('#factions input:checked').inputValue(),String(faction))
  const deal=await observe(()=>click('#factions button[type=submit]'))
  const initial=fullMatch(faction,15)
  const reference=startBattle(catalog,{matchId:'reference',catalogVersion:'base01-test',
   decks:faction?[data.decks[1],data.decks[0]]:data.decks,seed:15,shuffle:true})
  assert.deepEqual(deal,{seed:15,sides:reference.sides.map(({hand,deck})=>({hand,deck}))})
  assert.equal(initial.turn,1)
  assert.equal(initial.active,0)
  assert.equal(initial.revision,0)
  for(const [i,f] of initial.sides.entries()){
   assert.deepEqual(f.hand,reference.sides[i].hand)
   assert.deepEqual(f.deck,reference.sides[i].deck)
   assert.equal(f.hand.length+f.deck.length,20)
   assert.ok(f.board.every(u=>!u))
  }
  assert.equal(await p.locator('#a:visible,#b:visible,#factions:visible').count(),0)
  await check(initial)
  return {initial,deal}
 }
 const {initial:sun}=await start()
 await click('.player-hud .end-turn')
 const pending=apply(sun,match(sun,'end'))
 await check(pending)
 await p.clock.runFor(150)
 await check(pending)
 await click('#choose')
 faction=1
 await click('#factions input[value="1"]')
 const {initial,deal:control}=await start()
 await p.clock.runFor(2000)
 await check(initial)
 await click('.player-hud .end-turn')
 await check(apply(initial,match(initial,'end')))
 assert.deepEqual(await observe(()=>click('#reset')),control)
 await p.clock.runFor(2000)
 await check(initial)
 let state=initial,botSteps=0,returns=0
 while(state.winner===null){
  assert.ok(state.revision<300,'no result within 300 commands')
  if(state.active===1){
   const {view,legal}=facing(state)
   assert.equal(view.viewer,0)
   assert.deepEqual(legal,[])
   assert.ok(view.events.every(e=>e.kind!=='draw'||e.side!==1||!('cardId' in e||'handUid' in e)))
   const next=apply(state,botCommand(state))
   await p.clock.runFor(opponentDelay(state.events,false))
   await check(next)
   botSteps++
   if(next.active===0&&next.winner===null)returns++
   state=next
   continue
  }
  const {legal,original}=facing(state)
  const cmd=legal.find(a=>a.kind==='attack'&&a.target.kind==='hero')
   ??legal.find(a=>a.kind==='attack')??legal.find(a=>a.kind==='play')??legal.find(a=>a.kind==='end')
  if(cmd.kind==='end')await click('.player-hud .end-turn')
  if(cmd.kind==='attack')await click(slot(0,cmd.source.slot))
  if(cmd.kind==='play'){
   await click('[data-hand-uid="'+cmd.handUid+'"]')
   if(cmd.slot!==undefined)await click(slot(0,cmd.slot))
   else if(!cmd.target)await click('.cast-button')
  }
  const t=cmd.target
  if(t?.kind==='unit')await click(slot(t.side,t.slot))
  if(t?.kind==='hero')await click('[data-hero="'+t.side+'"]')
  if(t?.kind==='row')await click('[data-row="'+t.side+':row:'+t.row+'"] .row-choice')
  state=apply(state,original(cmd))
  await check(state)
 }
 assert.ok(botSteps>0&&returns>0)
 await p.clock.runFor(2000)
 await check(state)
 assert.notEqual(state.winner,'draw')
 assert.equal(await p.locator('#winner').textContent(),'Победитель — '+names[state.winner===0?faction:1-faction])
 assert.deepEqual(await observe(()=>click('#repeat-deal')),control)
 await check(initial)
 await p.clock.runFor(2000)
 await check(initial)
 assert.equal(await p.locator('.result-overlay').count(),0)

 // Finish the replay quickly and exercise the other result action.
 await click('[aria-label="Журнал боя"]')
 await click('button:text-is("Сдаться")')
 const fresh=await observe(()=>click('#new-deal'))
 assert.notEqual(fresh.seed,control.seed)
 const next=fullMatch(faction,fresh.seed)
 await check(next)
 assert.deepEqual(fresh.sides,next.sides.map(({hand,deck})=>({hand,deck})))
 await click('.player-hud .end-turn')
 await check(apply(next,match(next,'end')))
 assert.deepEqual(await observe(()=>click('#reset')),fresh)
 await p.clock.runFor(2000)
 await check(next)
 for(const [index,revision] of [11,24,15].entries()){
  await p.selectOption('#position',{index})
  await p.locator('[data-revision="'+revision+'"]').waitFor()
  assert.equal(await p.locator('#a:visible,#b:visible').count(),2)
 }
 assert.deepEqual(errors,[])
 console.log('B01-11 OK',control.seed,fresh.seed,names[state.winner===0?faction:1-faction],state.turn,'turns',state.revision,'commands',{botSteps,returns})
 await p.close()
}

// Arm a new observation before each action, even when the expected deal is identical.
async function observeDeals(p){
 let count=0,receive
 await p.exposeFunction('__base01Deal',(seed,sides)=>{
  count++
  receive?.({seed,sides})
 })
 return async action=>{
  const before=count
  const snapshot=Promise.withResolvers()
  receive=snapshot.resolve
  const timeout=setTimeout(()=>snapshot.reject(Error('Missing fresh deal snapshot')),5000)
  try{
   const [,deal]=await Promise.all([action(),snapshot.promise])
   assert.equal(count,before+1)
   return deal
  }finally{clearTimeout(timeout);receive=undefined}
 }
}

async function directPvE(browser,base){
 const url=base+'tests/fixtures/base01/'
 for(const [width,height] of [[390,844],[1280,800]]){
  const mobile=width===390
  const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
  p.setDefaultTimeout(6000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const press=selector=>mobile?p.locator(selector).tap():p.locator(selector).click()
  let leaks=0
  await p.exposeFunction('__base01Deal',()=>{leaks++})
  await p.addInitScript(()=>{
   window.sawBattle=false
   new MutationObserver(()=>{
    if(document.querySelector('.combat-shell'))window.sawBattle=true
   }).observe(document,{childList:true,subtree:true})
  })
  await p.goto(url+'?pve=1'+(mobile?'':'&fx=normal'))
  await p.locator('#factions button[type=submit]').waitFor()
  assert.equal(await p.evaluate(()=>window.sawBattle),false)
  assert.equal(await p.locator('nav:visible').count(),0)
  await press('#factions button[type=submit]')
  const shell=p.locator('.combat-shell')
  await shell.waitFor()
  assert.equal(await shell.evaluate(el=>el.offsetHeight),height)
  assert.equal(await p.locator('nav:visible').count(),0)
  assert.equal(await p.locator('.hand-card').count(),4)
  await press('.hand-card:first-child')
  await press('[aria-label="Отменить выбор"]')
  await press('.player-hud .end-turn')
  await p.locator('[data-revision="1"][aria-busy="true"]').waitFor()
  await p.locator('.combat-shell.player-active:not([data-revision="1"])').waitFor()
  if(mobile){
   for(const action of ['#repeat-deal','#new-deal']){
    await press('[aria-label="Журнал боя"]')
    await press('button:text-is("Сдаться")')
    await press('button:text-is("Подтвердить сдачу")')
    await press(action)
    await p.locator('[data-revision="0"]').waitFor()
   }
  }
  await press('.player-hud .end-turn')
  await press('[aria-label="Покинуть бой"]')
  await press('button:text-is("Выйти к выбору фракции")')
  await p.locator('#factions button[type=submit]').waitFor()
  await p.waitForTimeout(500)
  assert.equal(await shell.count(),0)
  assert.equal(await p.evaluate(()=>'arenaCommands' in window),false)
  assert.equal(leaks,0)
  assert.deepEqual(errors,[])
  console.log('Direct PvE OK',width,height)
  await p.close()
 }
 const p=await browser.newPage()
 const observe=await observeDeals(p)
 await p.goto(url+'?seed=15')
 await p.locator('[data-revision="11"]').waitFor()
 await p.selectOption('#position','full')
 const click=s=>p.locator(s).click()
 const first=await observe(()=>click('#factions button[type=submit]'))
 assert.equal(first.seed,15)
 await click('[aria-label="Журнал боя"]')
 await click('button:text-is("Сдаться")')
 assert.deepEqual(await observe(()=>click('#repeat-deal')),first)
 assert.deepEqual(await observe(()=>click('#reset')),first)
 console.log('Fresh snapshots OK: start, repeat, reset')
 await p.close()
}
