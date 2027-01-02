import {chromium} from 'playwright-core'
import {existsSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const executablePath=process.env.CHROME_BIN??['/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync)
const browser=await chromium.launch({executablePath,args:['--no-sandbox','--disable-dev-shm-usage']})
mkdirSync('preview/vortex-screens',{recursive:true})
try{
 for(const [width,height] of [[320,590],[390,844],[1280,800]]){
  const touch=width<600,context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1})
  try{
   const p=await context.newPage(),errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await context.setOffline(true);await p.goto(pathToFileURL('preview/VB3-Flurry-Vortex.html').href)
   const target=p.locator('.target'),vortex=target.locator('.flurry-vortex')
   const count=async n=>{await target.locator('.flurry-vortex[data-attacks-left="'+n+'"]').waitFor()}
   const click=x=>touch?x.tap():x.click()
   await count(2)
   assert.equal(await target.locator('.unit-flurry').count(),0)
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   const stream=vortex.locator('.wind-first').first()
   const before=await stream.evaluate(x=>getComputedStyle(x).transform)
   await p.waitForTimeout(160)
   assert.notEqual(await stream.evaluate(x=>getComputedStyle(x).transform),before,'orbit actually rotates')
   await p.screenshot({path:'preview/vortex-screens/ready-'+width+'.png'})
   const attack=p.getByRole('button',{name:'Атаковать'})
   await click(attack);await count(1)
   await click(attack);await count(0);assert.ok(await attack.isDisabled())
   await p.screenshot({path:'preview/vortex-screens/spent-'+width+'.png'})
   await click(p.getByRole('button',{name:'Новый ход'}));await count(2)
   await click(p.getByRole('checkbox',{name:'Щит'}));await target.locator('.aegis').waitFor()
   await click(p.getByRole('checkbox',{name:'Метка'}));await target.locator('.unit-mark').waitFor()
   await click(p.getByRole('checkbox',{name:'Заморозка'}));await count(0)
   await click(p.getByRole('checkbox',{name:'Заморозка'}));await count(2)
   await click(p.getByRole('checkbox',{name:'Меньше движения'}))
   assert.equal(await stream.evaluate(x=>getComputedStyle(x).animationName),'none')
   await target.scrollIntoViewIfNeeded()
   await p.screenshot({path:'preview/vortex-screens/status-'+width+'.png'})
   await click(p.getByRole('checkbox',{name:'Шквал',exact:true}))
   await vortex.waitFor({state:'detached'})
   assert.deepEqual(errors,[])
   console.log('OK',width,height,'offline, continuous orbit, 2/1/0, combined statuses, reduced motion')
  }finally{await context.close()}
 }
}finally{await browser.close()}
