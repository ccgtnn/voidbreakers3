import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium'})
 for(const [width,height,touch] of [[390,844,true],[1280,800,false]]){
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
