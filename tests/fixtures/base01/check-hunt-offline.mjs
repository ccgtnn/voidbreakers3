import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
const file=pathToFileURL('preview/VB3-FX-01-Hunt.html').href
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
const slot='[data-slot="1:0"]',card=id=>'.hand-card[data-card-id="VB2-'+id+'"]'
try{
 for(const [width,height] of [[390,844],[1280,800],[320,590]]){
  const p=await browser.newPage({offline:true,viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:'no-preference'})
  p.setDefaultTimeout(12000)
  const errors=[],external=[]
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url()!==file&&!r.url().startsWith('data:'))external.push(r.url())})
  await p.goto(file)
  const tap=async s=>{const el=p.locator(s).first();if(width<500)await el.tap();else await el.click()}
  const visible=async s=>{const b=await p.locator(s).boundingBox();assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width+1&&b.y+b.height<=height+1,JSON.stringify({s,b,width,height}))}
  await visible('#show-hunt')
  await p.evaluate(()=>{
   window.frames=[];window.fxRuns=[]
   let last=''
   new MutationObserver(records=>{
    for(const [i,r] of records.entries())if(r.attributeName==='data-running'){
     const newValue=records.slice(i+1).find(n=>n.target===r.target&&n.attributeName==='data-running')?.oldValue??r.target.getAttribute('data-running')
     if(r.oldValue!=='true'&&newValue==='true')window.fxRuns.push(document.querySelector('.combat-shell')?.dataset.revision)
    }
    const u=document.querySelector('[data-slot="1:0"]'),shell=document.querySelector('.combat-shell')
    if(!u||!shell)return
    const item={hp:u.querySelector('.unit-hp')?.textContent??null,mark:!!u.querySelector('.unit-mark'),rev:shell.dataset.revision,labels:[...u.querySelectorAll('.hunt-contact')].map(e=>e.textContent),uid:u.dataset.unitUid}
    const key=JSON.stringify(item)
    if(key!==last){window.frames.push(item);last=key}
   }).observe(document.querySelector('#arena'),{subtree:true,childList:true,attributes:true,attributeOldValue:true,characterData:true})
  })
  const hp=()=>p.locator(slot+' .unit-hp').textContent()
  const startRev=async()=>{await p.locator(slot+' .unit-hp').waitFor();return p.locator('.combat-shell').getAttribute('data-revision')}
  const done=()=>p.locator(slot+' .unit-portrait').waitFor({state:'detached'})
  const clean=()=>p.locator('canvas[data-running=false]').waitFor()
  const states=()=>p.evaluate(()=>window.frames)
  const clear=()=>p.evaluate(()=>window.frames.length=0)
  await tap('#show-hunt');await startRev()
  assert.equal(await hp(),'6');await visible('#hunt-repeat');await visible('#hunt-manual')
  await done();await clean()
  let f=await states();const revision=f[0].rev
  console.log(width,'hunt hp',f.map(x=>x.hp).join(','))
  assert.deepEqual([...new Set(f.map(x=>x.hp))],['6','4','2','0',null])
  assert.ok(f.every(x=>x.labels.length<=1));assert.ok(f.some(x=>x.hp==='6'&&x.mark))
  assert.equal(Number(await p.locator('.combat-shell').getAttribute('data-revision')),Number(revision)+2)
  assert.deepEqual(await p.evaluate(()=>window.fxRuns),[String(Number(revision)+1),String(Number(revision)+2)])
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  if(width===320){assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await tap('#hunt-repeat');await startRev();await visible('#hunt-repeat');await tap('[aria-label="Покинуть бой"]');await visible('#show-hunt');console.log('320x590 start/repeat/exit OK');await p.close();continue}
  await clear();await tap('#hunt-old');await startRev();await done();await clean()
  f=await states();assert.deepEqual([...new Set(f.map(x=>x.hp))],['6','0',null])
  assert.equal(await p.locator('#hunt-old').getAttribute('aria-pressed'),'true')
  await tap('#hunt-new');await startRev()
  await p.waitForTimeout(750);await tap('#hunt-repeat');assert.equal(await hp(),'6')
  await p.waitForTimeout(750);await tap('[aria-label="Покинуть бой"]');await p.locator('#show-hunt').waitFor()
  await p.waitForTimeout(1000);assert.equal(await p.locator('canvas').count(),0)
  await tap('#show-hunt');await tap('#hunt-manual');assert.equal(await hp(),'6')
  // Local manual interaction: drag the mark on desktop, tap on touch.
  const initial=Number(await startRev())
  if(width>=500){
   const a=await p.locator(card(189)).first().boundingBox(),b=await p.locator(slot).boundingBox()
   await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:12});await p.mouse.up()
  }else{await tap(card(189));await tap(slot)}
  await p.locator(slot+' .hunt-mark').waitFor()
  await tap(card(220));await tap('[aria-label="Отменить выбор"]')
  assert.equal(await p.locator(slot+' .hunt-mark').count(),1)
  await tap(card(220));await tap(slot);await tap(slot)
  await done();await clean()
  assert.equal(Number(await p.locator('.combat-shell').getAttribute('data-revision')),initial+2)
  await tap('[aria-label="Покинуть бой"]');await p.locator('#show-hunt').waitFor()
  await tap('input[name=effects][value=reduced]');await clear();await tap('#show-hunt');await startRev();await done()
  f=await states();assert.deepEqual([...new Set(f.map(x=>x.hp))],['6',null])
  assert.equal(await p.locator('canvas').getAttribute('data-running'),'false')
  assert.deepEqual(errors,[]);assert.deepEqual(external,[])
  console.log(width+'x'+height+' offline normal/classic/reduced, reset/exit, manual OK')
  await p.close()
 }
}finally{await browser.close()}
