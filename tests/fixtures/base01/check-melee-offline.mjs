import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
const file=pathToFileURL('preview/VB3-FX-02-Melee.html').href
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
const source='[data-slot="0:1"]',target='[data-slot="1:0"]'
try{
 for(const [width,height] of [[390,844],[1280,800],[320,590]]){
  const p=await browser.newPage({offline:true,viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:'no-preference'})
  p.setDefaultTimeout(10000)
  const errors=[],external=[]
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url()!==file&&!r.url().startsWith('data:'))external.push(r.url())})
  await p.goto(file)
  const tap=async s=>{const el=p.locator(s).first();if(width<500)await el.tap();else await el.click()}
  const visible=async s=>{const b=await p.locator(s).boundingBox();assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width+1&&b.y+b.height<=height+1,JSON.stringify({s,b,width,height}))}
  await visible('#show-melee');await visible('#show-hunt')
  await p.evaluate(({source,target})=>{
   window.frames=[];window.fxRuns=[]
   let last=''
   new MutationObserver(records=>{
    for(const [i,r] of records.entries())if(r.attributeName==='data-running'){
     const value=records.slice(i+1).find(n=>n.target===r.target&&n.attributeName==='data-running')?.oldValue??r.target.getAttribute('data-running')
     if(r.oldValue!=='true'&&value==='true')window.fxRuns.push(document.querySelector('.combat-shell')?.dataset.revision)
    }
    const shell=document.querySelector('.combat-shell'),a=document.querySelector(source),b=document.querySelector(target)
    if(!shell||!a||!b)return
    const item={rev:shell.dataset.revision,hp:[a,b].map(x=>x.querySelector('.unit-hp')?.textContent??null),
     labels:[a,b].map(x=>[...x.querySelectorAll('.melee-contact')].map(e=>e.textContent)),
     lift:a.hasAttribute('data-melee-lift'),copies:a.querySelectorAll('.unit-portrait').length,
     moved:!!a.querySelector('.unit-portrait')?.style.translate}
    const key=JSON.stringify(item)
    if(key!==last){window.frames.push(item);last=key}
   }).observe(document.querySelector('#arena'),{subtree:true,childList:true,attributes:true,attributeOldValue:true,characterData:true})
  },{source,target})
  const rev=()=>p.locator('.combat-shell').getAttribute('data-revision')
  const hp=()=>Promise.all([source,target].map(x=>p.locator(x+' .unit-hp').textContent()))
  const outcome=()=>p.waitForFunction(({source,target})=>document.querySelector(source+' .unit-hp')?.textContent==='2'&&document.querySelector(target+' .unit-hp')?.textContent==='1',{source,target})
  const settled=async()=>{await outcome();await p.locator('.combat-shell[aria-busy=false]').waitFor();await p.locator('canvas[data-running=false]').waitFor()}
  const state=()=>p.evaluate(()=>window.frames)
  const clear=()=>p.evaluate(()=>{window.frames.length=0;window.fxRuns.length=0})
  await tap('#show-melee');await p.locator(source+' .unit-hp').waitFor()
  await visible('#hunt-repeat');await visible('#hunt-manual')
  await settled()
  const frames=await state()
  assert.deepEqual([...new Set(frames.map(f=>f.hp.join(',')))],['3,3','2,1'])
  assert.ok(frames.some(f=>f.lift&&f.moved&&f.hp[0]==='3'))
  assert.ok(frames.some(f=>f.hp.join(',')==='2,1'&&JSON.stringify(f.labels)===JSON.stringify([['−1'],['−2']])))
  assert.ok(frames.every(f=>f.copies===1))
  assert.equal(await rev(),String(Number(frames[0].rev)+1))
  assert.deepEqual(await p.evaluate(()=>window.fxRuns),[await rev()])
  assert.equal(await p.locator('[data-melee-lift]').count(),0)
  assert.equal(await p.locator(source+' .unit-portrait').evaluate(n=>n.style.translate),'')
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  if(width===320){
   await tap('#hunt-repeat');await visible('#hunt-repeat');await tap('[aria-label="Покинуть бой"]')
   await visible('#show-melee');assert.deepEqual(errors,[]);assert.deepEqual(external,[])
   console.log('320x590 start/repeat/exit OK');await p.close();continue
  }
  await clear();await tap('#hunt-old');await settled()
  const old=await state()
  assert.deepEqual([...new Set(old.map(f=>f.hp.join(',')))],['3,3','2,1'])
  assert.ok(old.every(f=>!f.lift&&f.labels.every(x=>x.length===0)))
  assert.equal(await p.locator('#hunt-old').getAttribute('aria-pressed'),'true')
  // Repeat/exit in flight, then wait long enough for an incorrectly retained timer.
  await tap('#hunt-new');await p.locator(source+'[data-melee-lift]').waitFor()
  await tap('#hunt-repeat');await p.locator(source+' .unit-hp').waitFor();assert.deepEqual(await hp(),['3','3'])
  await p.locator(source+'[data-melee-lift]').waitFor();await tap('[aria-label="Покинуть бой"]')
  await p.locator('#show-melee').waitFor();await p.waitForTimeout(900);assert.equal(await p.locator('canvas').count(),0)
  await tap('#show-melee');await tap('#hunt-manual');assert.deepEqual(await hp(),['3','3'])
  const initial=Number(await rev())
  if(width>=500){
   const a=await p.locator(source).boundingBox(),b=await p.locator(target).boundingBox()
   await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:8});await p.mouse.up()
  }else{await tap(source);await tap(target)}
  await tap(target);await settled();assert.equal(Number(await rev()),initial+1)
  if(width===390){
   // A legal hero blow on the same starting deal.
   await tap('#hunt-manual');await p.locator(source+' .unit-hp').waitFor()
   const hero=p.locator('[data-hero="1"] .hero-health'),before=Number(await hero.textContent())
   await tap(source);await tap('[data-hero="1"]')
   await p.waitForFunction(expected=>Number(document.querySelector('[data-hero="1"] .hero-health')?.textContent)===expected,before-2)
   await p.locator('canvas[data-running=false]').waitFor()
   // The crab kills the courier. It must disappear, not reappear in its home cell.
   await tap('#hunt-manual');await p.locator(source+' .unit-hp').waitFor()
   await tap(source);await tap('[data-slot="1:1"]')
   await p.locator(source+' .unit-portrait').waitFor({state:'detached'})
   await p.locator('canvas[data-running=false]').waitFor()
   assert.equal(await p.locator(source+' .unit-portrait').count(),0)
   assert.equal(await p.locator('[data-slot="1:1"] .unit-hp').textContent(),'2')
  }
  await tap('[aria-label="Покинуть бой"]');await p.locator('#show-melee').waitFor()
  await tap('input[name=effects][value=reduced]');await clear();await tap('#show-melee');await outcome()
  assert.deepEqual(await p.evaluate(()=>window.fxRuns),[])
  assert.equal(await p.locator('[data-melee-lift]').count(),0)
  if(width===390){
   // Control FX-01 through the unchanged shared toolbar and actual offline UI.
   await tap('[aria-label="Покинуть бой"]');await tap('input[name=effects][value=normal]')
   await p.evaluate(()=>{
    window.huntHP=[]
    new MutationObserver(()=>{
     const u=document.querySelector('[data-slot="1:0"] .unit-hp')
     const hp=u?.textContent??null
     if(window.huntHP.at(-1)!==hp)window.huntHP.push(hp)
    }).observe(document.querySelector('#arena'),{subtree:true,childList:true,attributes:true,characterData:true})
   })
   await tap('#show-hunt')
   await p.locator('[data-slot="1:0"] .hunt-mark').waitFor()
   await p.locator('[data-slot="1:0"] .unit-portrait').waitFor({state:'detached'})
   assert.deepEqual(await p.evaluate(()=>window.huntHP),['6','4','2','0',null])
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[])
  console.log(width+'x'+height+' offline contact/recoil/legacy/reduced/reset/manual OK')
  await p.close()
 }
}finally{await browser.close()}
