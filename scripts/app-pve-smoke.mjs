import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const version=JSON.parse(readFileSync('package.json','utf8')).version
const url=pathToFileURL('preview/Voidbreakers-III-v'+version+'.html').href
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']})
try {
 for(const [width,height] of [[320,590],[390,844],[1280,800]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600})
  p.setDefaultTimeout(7000)
  await p.context().setOffline(true)
  const errors=[]
  p.on('pageerror',err=>{console.error(err);errors.push(err.message)})
  const button=name=>p.getByRole('button',{name,exact:true})
  const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+p.url()+' '+width)
  await p.goto(url+'#/collection')
  await p.getByText('82 из 82').waitFor()
  await fit()
  await p.goto(url+'#/decks')
  await p.getByText('Состав допустим').waitFor()
  await fit()
  await p.locator('button[aria-label^="Убрать «"]').first().click()
  await p.getByText('19 / 20').waitFor()
  await p.reload()
  await p.getByText('19 / 20').waitFor()
  await p.locator('button[aria-label^="Ещё «"]:enabled').first().click()
  await p.getByText('Состав допустим').waitFor()
  await p.getByText('К выбору противника →').click()
  await button('Играть своей').click()
  await p.getByText(/^Моя ·/).waitFor()
  await p.reload()
  const select=p.locator('.battle-select select')
  await select.first().waitFor()
  await fit()
  const seen=new Set()
  for(let i=0;i<8;i++){
   await select.nth(0).selectOption(String(i))
   assert.equal(await select.nth(1).locator('option').count(),14)
   assert.notEqual(Number(await select.nth(1).inputValue())%8,i)
   for(const title of await p.locator('.pve-choice strong').allTextContents())seen.add(title)
  }
  assert.equal(seen.size,16)
  await select.nth(1).selectOption('10')
  await select.nth(2).selectOption('1')
  await p.locator('.pve-choice').nth(1).click()
  const hand=()=>p.locator('.hand-card').evaluateAll(cards=>cards.map(c=>c.dataset.cardId))
  const ready=()=>p.locator('.player-hud .end-turn:enabled').waitFor()
  await ready()
  assert.ok((await hand()).includes('VB3-COIN'))
  const cards=await hand()
  await button('Журнал боя').click()
  await button('Сдаться').click()
  await button('Повторить раздачу').click()
  await ready()
  assert.deepEqual(await hand(),cards)
  await p.locator('.player-hud .end-turn').click()
  await ready()
  assert.deepEqual(errors,[])
  console.log('OK',width,height,'catalog, edit, storage, custom PvE, 16 decks, 14 rivals, bot first, coin, replay, next turn')
  await p.close()
 }
}finally{await browser.close()}
