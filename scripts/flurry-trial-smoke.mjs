import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const version=JSON.parse(readFileSync('package.json','utf8')).version
const url=pathToFileURL('preview/Voidbreakers-III-v'+version+'.html').href
const executablePath=process.env.CHROME_BIN??['/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync)
const browser=await chromium.launch({executablePath,args:['--no-sandbox','--disable-dev-shm-usage']})
mkdirSync('preview/flurry-screens',{recursive:true})
try{
 for(const [width,height] of [[320,590],[390,844],[1280,800]]){
  const touch=width<600
  const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1})
  try{
   const p=await context.newPage(),errors=[]
   p.setDefaultTimeout(15000)
   p.on('pageerror',e=>errors.push(e.message))
   await context.setOffline(true)
   await p.addInitScript(reducedMotion=>{
    const native=crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1){a[0]=1;return a}return native(a)}
    try{localStorage.setItem('vb3:preferences:v1',JSON.stringify({reducedMotion,volume:70}))}catch{}
   },width!==390)
   const press=x=>touch?x.tap():x.click()
   const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow')
   await p.goto(url+'#/battle')
   const toggle=p.getByRole('checkbox',{name:'Испытание Шквала'})
   await toggle.waitFor()
   assert.equal(await p.locator('.battle-select select').first().locator('option').count(),8)
   await press(toggle)
   assert.equal(await p.getByLabel(/Seed раздачи/).inputValue(),'14')
   await p.locator('input[type=number]').fill('1')
   await p.getByText('База 03 · эксперимент').waitFor()
   await fit()
   assert.equal(await p.locator('.battle-select select').first().locator('option').count(),8)
   await p.getByLabel('Моя фракция').selectOption('7')
   assert.equal(await p.locator('.custom').count(),0)
   await p.screenshot({path:'preview/flurry-screens/select-'+width+'.png'})
   await press(p.locator('.pve-choice').last())
   const pass=p.locator('.player-hud .end-turn:enabled')
   const shell=p.locator('.combat-shell')
   const settled=()=>p.locator('.combat-shell[aria-busy="false"]').waitFor()
   const ready=async()=>{await pass.waitFor();await settled()}
   const own=p.locator('[data-slot="0:4"]')
   const hero=p.locator('[data-hero="1"]')
   const hp=async()=>Number(await hero.locator('.hero-health').innerText())
   const passRound=async()=>{
    await ready()
    const prior=Number(await shell.getAttribute('data-revision'))
    await press(pass)
    await p.waitForFunction(rev=>{
     const el=document.querySelector('.combat-shell')
     return el?.classList.contains('player-active')&&Number(el.dataset.revision)>rev+1
    },prior)
    await ready()
   }
   for(let round=0;round<2;round++)await passRound()
   await ready()
   await press(p.locator('[data-card-id="VB3-TRIAL-FLURRY-01"]').first())
   await press(own)
   await own.locator('.flurry-vortex').waitFor()
   await settled()
   assert.equal(await own.locator('.flurry-vortex').getAttribute('data-attacks-left'),'0')
   await passRound()
   await own.locator('.flurry-vortex[data-attacks-left="2"]').waitFor()
   await fit()
   const previousHp=await hp(),revision=Number(await shell.getAttribute('data-revision'))
   await p.screenshot({path:'preview/flurry-screens/ready-'+width+'.png'})
   for(const n of [1,2]){
    await press(own);await press(hero)
    await own.locator('.flurry-vortex[data-attacks-left="'+(2-n)+'"]').waitFor()
    await settled()
    assert.equal(await hp(),previousHp-2*n)
    assert.equal(Number(await shell.getAttribute('data-revision')),revision+n)
   }
   assert.ok(!(await own.getAttribute('class')).split(' ').includes('ready'))
   await p.screenshot({path:'preview/flurry-screens/spent-'+width+'.png'})
   // User cannot attack a third time even by repeating the exact taps.
   await press(own);await press(hero)
   assert.equal(Number(await shell.getAttribute('data-revision')),revision+2)
   await p.goto(url+'#/collection');await p.getByText('82 из 82').waitFor()
   assert.deepEqual(errors,[])
   console.log('OK',width,height,'offline PvE trial, no new-collection leak, 2 attacks, rejects third')
  }finally{await context.close()}
 }
}finally{await browser.close()}
