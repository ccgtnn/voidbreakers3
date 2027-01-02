import {chromium} from 'playwright-core'
import {existsSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const executablePath=process.env.CHROME_BIN??['/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync)
const browser=await chromium.launch({executablePath,args:['--no-sandbox','--disable-dev-shm-usage']})
mkdirSync('preview/formation-screens',{recursive:true})
try{
 for(const [width,height] of [[320,590],[390,844],[1280,800]]){
  const touch=width<600,context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1})
  try{
   const p=await context.newPage(),errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await context.setOffline(true);await p.goto(pathToFileURL('preview/VB3-Base03-Formation.html').href)
   const click=x=>touch?x.tap():x.click()
   const btn=name=>p.getByRole('button',{name,exact:true})
   const front=p.locator('.rank').nth(1)
   const hp=()=>front.locator('.unit-hp').allTextContents()
   const turn=async()=>{await click(btn('Конец хода'));await btn('Конец хода').waitFor()}
   await p.locator('.unit-portrait').first().waitFor()
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   await click(p.getByRole('button',{name:/Пламенный вихрь/}));assert.deepEqual(await hp(),['3','1'])
   await p.screenshot({path:'preview/formation-screens/prism-front-'+width+'.png',fullPage:true})
   await click(btn('Призма · задний ряд'));await click(p.getByRole('button',{name:/Полярная ночь/}))
   assert.equal(await front.locator('.frost-bound').count(),2)
   await turn();assert.deepEqual(await hp(),['4','2'])
   assert.equal(await front.locator('.frost-bound').count(),0)
   await click(btn('Гелиос · сломан Щит'));await turn()
   assert.equal(await p.locator('.aegis').count(),3)
   assert.equal(await p.locator('.flurry-vortex').count(),0)
   await click(btn('Гелиос · целый строй'));await turn()
   assert.equal(await p.locator('.flurry-vortex[data-attacks-left="2"]').count(),4)
   assert.equal(await p.locator('.aegis').count(),0)
   await p.screenshot({path:'preview/formation-screens/helios-'+width+'.png',fullPage:true})
   const spear=btn('Копьё рассвета').first()
   await click(spear);assert.equal(await spear.locator('[data-attacks-left="1"]').count(),1)
   await click(spear);assert.equal(await spear.locator('[data-attacks-left="0"]').count(),1)
   assert.ok(await spear.isDisabled())
   assert.deepEqual(errors,[])
   console.log('OK',width,height,'offline, touch/mouse, front/back, formation/counterplay, two attacks')
  }finally{await context.close()}
 }
}finally{await browser.close()}
