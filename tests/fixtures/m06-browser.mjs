import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
const file=pathToFileURL('preview/Voidbreakers-III-v0.1.1.html').href
const chrome=process.env.CHROME_BIN??['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync)
assert.ok(chrome,'Set CHROME_BIN to a Chromium/Chrome executable')
const browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox','--disable-dev-shm-usage']})
try{
 const cases=[[320,590,true],[390,844,true],[1280,800,false]]
 const results=await Promise.all(cases.map(async ([width,height,cover])=>{
  const p=await browser.newPage({offline:true,viewport:{width,height},isMobile:width<500,hasTouch:width<500})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const press=async el=>{if(width<500)await el.tap();else await el.click()}
  await p.goto(file+'#/settings')
  await p.getByRole('checkbox').check()
  await p.goto(file+'#/battle')
  await p.getByLabel('Моя фракция').selectOption('3')
  await p.getByLabel('Противник').selectOption('1')
  await p.getByLabel('Правило рядов').selectOption(String(cover))
  assert.equal(await p.getByLabel(/Seed раздачи/).inputValue(),'482')
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  await press(p.getByRole('button',{name:/Споровый рой/}))
  const end=p.locator('.player-hud .end-turn')
  await end.waitFor()
  const opening=await p.locator('.hand-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.cardId))
  for(let turn=1;turn<=4;turn++){
   await press(end)
   await p.waitForFunction(n=>{const el=document.querySelector('.player-hud .end-turn');return el&&!el.disabled&&document.querySelector('.player-mana b')?.textContent?.trim()===n+'/'+n},turn+1,{timeout:20000})
  }
  await press(p.locator('.hand-card[data-card-id="VB2-067"]').first())
  await press(p.locator('[data-slot="0:0"]'))
  await p.waitForFunction(()=>document.querySelector('[data-slot="0:0"]').classList.contains('occupied'))
  await press(p.locator('.hand-card[data-card-id="VB2-134"]').first())
  await press(p.locator('[data-slot="0:4"]'))
  await p.waitForFunction(()=>document.querySelector('[data-slot="0:4"]').classList.contains('occupied'))
  const queen=p.locator('[data-slot="0:4"]')
  assert.equal(await queen.locator('.cover-tag').count(),cover?1:0)
  if(cover)assert.match(await queen.getAttribute('aria-label'),/Прикрыт/)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  const bounds=await queen.boundingBox()
  assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=height)
  assert.deepEqual(errors,[])
  if(process.env.SMOKE_SCREENSHOTS)await p.screenshot({path:join(process.env.SMOKE_SCREENSHOTS,'m06-'+width+'x'+height+'.png')})
  await p.close()
  return {width,height,cover,opening}
 }))
 for(const r of results)assert.deepEqual(r.opening,results[0].opening,'same draw both rules')
 console.log(JSON.stringify(results))
}finally{await browser.close()}
