import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
const file=pathToFileURL('preview/VB3-FX-03-Death.html').href
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
const source='[data-slot="0:1"]',target='[data-slot="1:1"]',other='[data-slot="1:0"]'
try{
 for(const [width,height] of [[390,844],[320,590],[1280,800]]){
  const p=await browser.newPage({offline:true,viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:'no-preference'})
  p.setDefaultTimeout(10000)
  const errors=[],external=[]
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url()!==file&&!r.url().startsWith('data:'))external.push(r.url())})
  await p.goto(file)
  const tap=async s=>{const el=p.locator(s).first();if(width<500)await el.tap();else await el.click()}
  const visible=async s=>{const b=await p.locator(s).boundingBox();assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width+1&&b.y+b.height<=height+1,JSON.stringify({s,b,width,height}))}
  for(const s of ['#show-death','#show-melee','#show-hunt'])await visible(s)
  await p.evaluate(({source,target})=>{
   window.frames=[]
   let last=''
   new MutationObserver(()=>{
    const nodes=[source,target].map(s=>document.querySelector(s))
    if(nodes.some(n=>!n))return
    const item={hp:nodes.map(n=>n.querySelector('.unit-hp')?.textContent??null),
      uids:nodes.map(n=>n.dataset.unitUid),moved:!!nodes[0].querySelector('.unit-portrait')?.style.translate,
      labels:nodes.map(n=>[...n.querySelectorAll('.melee-contact')].map(e=>e.textContent)),
      copies:nodes.map(n=>n.querySelectorAll('.unit-portrait').length)}
    const key=JSON.stringify(item)
    if(key!==last){window.frames.push(item);last=key}
   }).observe(document.querySelector('#arena'),{subtree:true,childList:true,attributes:true,characterData:true})
  },{source,target})
  const hp=()=>Promise.all([source,target].map(s=>p.locator(s+' .unit-hp').textContent()))
  const handoff=async()=>{await p.locator(source+' .unit-portrait').waitFor({state:'detached'});await p.locator(target+' .unit-portrait').waitFor({state:'detached'})}
  const done=()=>p.locator('canvas[data-running=false]').waitFor({state:'attached'})
  await tap('#show-death');await p.locator(source+' .unit-hp').waitFor();assert.deepEqual(await hp(),['3','1'])
  await visible('#hunt-repeat');await visible('#hunt-manual')
  await handoff();await done()
  const frames=await p.evaluate(()=>window.frames)
  assert.ok(frames.some(f=>f.hp.join(',')==='0,0'&&f.moved&&f.labels[0].includes('−3')&&f.labels[1].includes('−2')),JSON.stringify(frames))
  assert.ok(frames.every(f=>f.copies.every(n=>n<=1)))
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  await tap('#hunt-repeat');await p.locator(source+' .unit-hp').waitFor();assert.deepEqual(await hp(),['3','1'])
  await p.waitForFunction(({source,target})=>!document.querySelector(source+' .unit-portrait')&&!document.querySelector(target+' .unit-portrait')&&document.querySelector('canvas[data-running=true]'),{source,target})
  await p.locator('#hunt-repeat').evaluate(n=>n.click());assert.deepEqual(await hp(),['3','1'])
  await p.waitForFunction(({source,target})=>!document.querySelector(source+' .unit-portrait')&&!document.querySelector(target+' .unit-portrait')&&document.querySelector('canvas[data-running=true]'),{source,target})
  await p.locator('[aria-label="Покинуть бой"]').evaluate(n=>n.click());await visible('#show-death');await p.waitForTimeout(800);assert.equal(await p.locator('canvas').count(),0)
  if(width!==320){
   await tap('#show-death');await tap('#hunt-old');await handoff();await done()
   await tap('#hunt-new');await tap('#hunt-manual');assert.deepEqual(await hp(),['3','1'])
   await tap(source);await tap(target);await handoff();await done()
   await tap('#hunt-manual');await tap('.hand-card[data-card-id="VB2-189"]');await tap(other)
   await p.locator(other+' .hunt-mark').waitFor();await done()
   await tap(source);await tap(other)
   await p.locator(other+' .unit-portrait').waitFor({state:'detached'});await done()
   assert.equal(await p.locator(source+' .unit-hp').textContent(),'2')
   assert.equal(await p.locator(source+' .unit-portrait').evaluate(n=>n.style.translate),'')
   await tap('[aria-label="Покинуть бой"]');await tap('input[name=effects][value=reduced]');await tap('#show-death')
   await handoff();await done();assert.equal(await p.locator('[data-melee-lift]').count(),0)
   if(width===390){
    await tap('[aria-label="Покинуть бой"]');await tap('input[name=effects][value=normal]')
    await tap('#show-hunt');await p.locator(other+' .hunt-mark').waitFor();await p.locator(other+' .unit-portrait').waitFor({state:'detached'});await done()
    await tap('[aria-label="Покинуть бой"]');await tap('#show-melee');await p.waitForFunction(s=>document.querySelector(s+' .unit-hp')?.textContent==='2',source);await done()
   }
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[])
  console.log(width+'x'+height+' offline death/legacy/launch/repeat/exit OK')
  await p.close()
 }
}finally{await browser.close()}
