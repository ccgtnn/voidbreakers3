import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {preview} from 'vite'
const server=await preview({base:'/voidbreakers3/',preview:{host:'127.0.0.1',port:0}})
const url=server.resolvedUrls.local[0]
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']})
try{
 const ctx=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
 const p=await ctx.newPage()
 p.setDefaultTimeout(12000)
 p.on('pageerror',e=>console.log(e.message))
 p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())})
 await p.goto(url)
 console.log(url)
 await p.getByText('Офлайн готов').waitFor()
 await p.waitForFunction(()=>navigator.serviceWorker.controller)
 const cdp=await ctx.newCDPSession(p)
 const manifest=await cdp.send('Page.getAppManifest')
 assert.equal(manifest.errors.length,0)
 assert.equal(JSON.parse(manifest.data).display,'standalone')
 const check=await cdp.send('Page.getInstallabilityErrors')
 console.log(check)
 assert.deepEqual(check.installabilityErrors,[])
 await ctx.setOffline(true)
 await p.reload()
 await p.locator('.hero').waitFor()
 for(const key of ['collection','decks','battle']){
   await p.goto(url+'#/'+key)
   await p.locator('h1').filter({hasText:({collection:'Коллекция',decks:'Колоды',battle:'Сражение'})[key]}).first().waitFor()
   console.log(key)
 }
 await p.locator('.deck-choice').first().click()
 await p.locator('.combat-shell').waitFor()
 console.log('Offline match OK')
}finally{await b.close();server.httpServer.close()}
