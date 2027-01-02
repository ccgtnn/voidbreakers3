import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
const file=pathToFileURL('preview/VB3-FX-04-Polar-Night.html').href
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
const row='[data-row="1:row:1"]',first='[data-slot="1:4"]',second='[data-slot="1:6"]',third='[data-slot="1:7"]',leave='[aria-label="Покинуть бой"]'
try{
 for(const [width,height] of [[390,844],[320,590],[1280,800]]){
  const p=await browser.newPage({offline:true,viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:'no-preference'})
  p.setDefaultTimeout(15000)
  const errors=[],external=[]
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url()!==file&&!r.url().startsWith('data:'))external.push(r.url())})
  await p.goto(file)
  const tap=async s=>{const el=p.locator(s).first();width<500?await el.tap():await el.click()}
  const visible=async s=>{const b=await p.locator(s).boundingBox();assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width+1&&b.y+b.height<=height+1,JSON.stringify({s,b,width,height}))}
  const ice=()=>p.locator('.frost-rim')
  const done=()=>p.locator('canvas[data-running=false]').waitFor({state:'attached'})
  const spinning=()=>p.waitForFunction(()=>document.querySelector('canvas[data-running=true]'))
  const three=()=>p.waitForFunction(()=>document.querySelectorAll('.frost-rim').length===3)
  const uids=()=>Promise.all([first,second,third].map(x=>p.locator(x).getAttribute('data-unit-uid')))
  for(const s of ['#show-hunt','#show-melee','#show-death','#show-frost'])await visible(s)
  await tap('#show-frost');await tap('#hunt-manual');await visible('#hunt-repeat');await visible('#hunt-manual')
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  const before=await uids()
  if(width===320){
   await tap('#hunt-repeat');await spinning();await p.locator('#hunt-repeat').evaluate(n=>n.click())
   await spinning();await p.locator(leave).evaluate(n=>n.click());await visible('#show-frost')
  }else{
   // Sample the actual canvas before contact; no pixels outside the selected row.
   await p.evaluate(row=>{
    window.waveSample=null
    const sample=()=>{
     const c=document.querySelector('canvas[data-running=true]'),r=document.querySelector(row)
     if(c&&r&&!document.querySelector('.frost-rim')){
      const g=c.getContext('2d'),b=c.getBoundingClientRect(),a=r.getBoundingClientRect(),sx=c.width/b.width,sy=c.height/b.height
      if(c.width>1&&c.height>1){
       const data=g.getImageData(0,0,c.width,c.height).data
       let inside=0,outside=0
       for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
        if(data[(y*c.width+x)*4+3]===0)continue
        if(x<(a.left-b.left)*sx-1||x>(a.right-b.left)*sx+1||y<(a.top-b.top)*sy-1||y>(a.bottom-b.top)*sy+1)outside++
        else inside++
       }
       if(inside||outside){window.waveSample={inside,outside};return}
      }
     }
     if(!window.waveSample)requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
   },row)
   await tap('.hand-card[data-card-id="VB2-024"]');assert.equal(await p.locator('.row-choice').count(),2)
   await tap(row+' .row-choice');await three()
   assert.deepEqual(await uids(),before)
   assert.deepEqual(await p.locator('.frost-rim').evaluateAll(ns=>ns.map(n=>n.closest('[data-slot]').dataset.slot)),['1:4','1:6','1:7'])
   assert.equal(await p.locator(row+' .empty-slot .frost-rim').count(),0)
   const pixels=await p.evaluate(()=>window.waveSample);assert.ok(pixels?.inside>0&&pixels.outside===0,JSON.stringify(pixels))
   assert.equal(await p.locator(first+' .unit-hp').textContent(),'1')
   await done();assert.equal(await ice().count(),3)
   await tap('.end-turn')
   await p.waitForFunction(()=>document.querySelectorAll('.frost-rim').length===0&&document.querySelector('canvas[data-running=true]'))
   await done();assert.deepEqual(await uids(),before)
   assert.equal(await p.locator('.frost-rim').count(),0)
   // Compare legacy on exactly the same initial field, then familiar and the other row.
   await tap('#hunt-old');await p.waitForFunction(()=>document.querySelectorAll('.unit-portrait.frost').length===3)
   assert.equal(await ice().count(),0)
   await tap('#hunt-new');await tap('#hunt-manual')
   await tap('.hand-card[data-card-id="VB2-205"]');await tap('[data-slot="0:0"]');await tap(first)
   await p.locator(first+' .frost-rim').waitFor();await done()
   assert.equal(await ice().count(),1);assert.equal(await p.locator('[data-slot="0:0"] .unit-portrait').count(),1)
   await tap('#hunt-manual');await tap('.hand-card[data-card-id="VB2-024"]');await tap('[data-row="1:row:0"] .row-choice')
   await p.waitForFunction(()=>document.querySelectorAll('.frost-rim').length===3)
   assert.equal(await p.locator(row+' .frost-rim').count(),0)
   await tap('#hunt-repeat');await spinning();await p.locator('#hunt-repeat').evaluate(n=>n.click());assert.equal(await ice().count(),0)
   await spinning();await p.locator(leave).evaluate(n=>n.click());await visible('#show-frost')
   await tap('input[name=effects][value=reduced]');await tap('#show-frost');await three()
   assert.equal(await p.locator('canvas[data-running=true]').count(),0)
   await tap(leave);await visible('#show-frost')
   await tap('input[name=effects][value=normal]')
   if(width===390){
    // Access to the prior scenes and the unchanged regular faction selection.
    await tap('#show-hunt');await tap('#hunt-manual');assert.equal(await p.locator('.combat-shell').count(),1);await tap(leave)
    await tap('#show-melee');await tap('#hunt-manual');assert.equal(await p.locator('.combat-shell').count(),1);await tap(leave)
    await tap('#show-death');await tap('#hunt-manual');assert.equal(await p.locator('.combat-shell').count(),1);await tap(leave)
    await tap('#factions button[type=submit]');await p.locator('.combat-shell').waitFor()
   }
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[])
  console.log(width+'x'+height+' offline '+(width===320?'menu/repeat/exit':'row confinement, both rows, real thaw, familiar, old/new, reset/reduced')+' OK')
  await p.close()
 }
}finally{await browser.close()}
