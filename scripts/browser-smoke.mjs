import { chromium } from 'playwright-core'
import { runBattleSmoke } from './battle-smoke.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const version=JSON.parse(fs.readFileSync('package.json','utf8')).version
const root=path.resolve('dist')
const chrome=process.env.CHROME_BIN ?? ['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(p=>fs.existsSync(p))
if(!chrome)throw Error('Set CHROME_BIN to a Chromium/Chrome executable')
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp'}
const server=http.createServer((req,res)=>{
  const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname)
  const file=p===root?path.join(root,'index.html'):p
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return}
  res.setHeader('Content-Type',mime[path.extname(file)]??'application/octet-stream')
  fs.createReadStream(file).pipe(res)
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
let browser
try{
  browser=await chromium.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
  const base='http://127.0.0.1:'+server.address().port+'/'
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true})
  const page=await context.newPage(), errors=[], requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>requests.push(r.url()))
  await page.goto(base+'#/settings')
  await page.getByRole('heading',{name:'Доступность'}).waitFor()
  assert.equal(requests.filter(x=>x.includes('.webp')).length,0,'Deep settings must not load menu artwork')
  await page.getByRole('checkbox').check()
  await page.reload()
  await page.getByRole('checkbox').waitFor()
  assert.ok(await page.getByRole('checkbox').isChecked())
  await page.getByRole('link',{name:'Главное меню'}).click()
  await page.getByRole('heading',{name:'Сражение'}).waitFor()
  await page.waitForLoadState('networkidle')
  assert.equal(requests.filter(x=>x.includes('.webp')).length,3)
  assert.ok(await page.getByText('Версия '+version,{exact:true}).isVisible())
  for(const name of ['Сражение','Кампании','Экспедиции','Коллекция','Колоды','Поселение','Терминал']){
    const link=name==='Сражение'?page.locator('.hero'):page.getByRole('link',{name:new RegExp(name)})
    await link.click()
    await page.getByRole('heading',{name,exact:true}).waitFor()
    await page.getByRole(name==='Кампании'?'button':'link',{name:'Главное меню'}).click()
    await page.getByRole('heading',{name:'Сражение'}).waitFor()
  }
  for(const [width,height] of [[320,740],[390,844]]){
    await page.setViewportSize({width,height})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Horizontal overflow at '+width)
    assert.equal(await page.locator('nav a').count(),6)
    if(process.env.SMOKE_SCREENSHOTS && width===390)await page.screenshot({path:path.join(process.env.SMOKE_SCREENSHOTS,'vb3-390.png'),fullPage:true})
  }
  const desktop=await browser.newPage({viewport:{width:1280,height:800}})
  desktop.on('pageerror',e=>errors.push(e.message))
  await desktop.goto(base)
  await desktop.getByRole('heading',{name:'Сражение'}).waitFor()
  await desktop.waitForLoadState('networkidle')
  assert.ok(await desktop.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
  if(process.env.SMOKE_SCREENSHOTS)await desktop.screenshot({path:path.join(process.env.SMOKE_SCREENSHOTS,'vb3-1280.png'),fullPage:true})
  await context.setOffline(true)
  const standalone=await context.newPage()
  standalone.on('pageerror',e=>errors.push(e.message))
  await standalone.goto(pathToFileURL(path.resolve('preview/Voidbreakers-III-v'+version+'.html')).href)
  await standalone.getByRole('heading',{name:'Сражение'}).waitFor()
  await standalone.getByRole('link',{name:/Кампании/}).click()
  await standalone.getByRole('heading',{name:'Кампании',exact:true}).waitFor()
  await standalone.getByRole('button',{name:/Начать · Глава 1/}).click()
  await standalone.getByRole('button',{name:'Начать бой'}).click()
  await standalone.getByRole('button',{name:'Журнал боя'}).click()
  await standalone.getByRole('button',{name:'Сдаться'}).click()
  await standalone.getByRole('heading',{name:'Поражение'}).waitFor()
  await standalone.getByRole('button',{name:'Вернуться в кампанию'}).click()
  await standalone.getByRole('button',{name:'Повторить бой'}).click()
  await standalone.getByRole('button',{name:'Покинуть бой'}).click()
  await standalone.getByRole('button',{name:'Повторить бой'}).waitFor()
  await standalone.getByRole('button',{name:'Все главы'}).click()
  await standalone.getByText('Пройдено 0 / 3').waitFor()
  await standalone.getByRole('button',{name:'Главное меню'}).click()
  await standalone.locator('.hero').click()
  await standalone.locator('.deck-choice').first().click()
  await standalone.locator('.combat-shell').waitFor()
  await standalone.locator('.player-hud .end-turn').click()
  await standalone.locator('.player-hud .end-turn').waitFor()
  await standalone.waitForFunction(()=>!document.querySelector('.player-hud .end-turn').disabled)
  await standalone.getByRole('button',{name:'Журнал боя'}).click()
  await standalone.getByRole('button',{name:'Сдаться'}).click()
  await standalone.getByRole('heading',{name:'Поражение'}).waitFor()
  await standalone.getByRole('link',{name:'Главное меню'}).click()
  await standalone.locator('.hero').waitFor()
  await runBattleSmoke(browser,base)
  assert.deepEqual(errors,[])
  console.log('Browser smoke OK: 8 destinations, settings persisted, 320/390/1280 widths, lazy menu art, standalone.')
}finally{await browser?.close();server.close()}
