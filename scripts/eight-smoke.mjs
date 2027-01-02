import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']})
try{
 for(const width of [320,390,1280]){
  const touch=width<600
  const p=await b.newPage({viewport:{width,height:width===320?590:width===390?844:800},isMobile:touch,hasTouch:touch,offline:true})
  p.setDefaultTimeout(10000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const press=x=>touch?x.tap():x.click()
  for(const [i,num] of [2,3,1,4,5,6,7,8].entries()){
   await p.goto('about:blank')
   await p.goto(pathToFileURL('preview/Voidbreakers-III-v0.1.1.html').href+'#/battle')
   await press(p.getByRole('checkbox'))
   await p.getByLabel('Моя фракция').selectOption(String(i))
   const start=p.locator('.pve-choice').first()
   await start.scrollIntoViewIfNeeded()
   if(i===3)await p.screenshot({path:'preview/heart-'+width+'.png'})
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await press(start)
   await p.locator('[data-card-id="B03-L0'+num+'"]').first().waitFor()
   assert.deepEqual(errors,[])
   console.log(width,i,'OK')
  }
  await p.close()
 }
}finally{await b.close()}
