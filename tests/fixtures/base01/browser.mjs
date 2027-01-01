import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium'})
 if(process.argv.includes('--reset'))await rapidInput(browser,server.resolvedUrls.local[0],true)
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
