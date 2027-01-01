import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const before=process.argv.includes('--before')
const out=process.env.OUT||'row-results'
mkdirSync(out,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox']})
try{
for(const touch of [false,true]){
 const mode=touch?'touch':'mouse'
 const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},isMobile:touch,hasTouch:touch})
 page.setDefaultTimeout(3000)
 const errors=[]
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 const cdp=await page.context().newCDPSession(page)
 const finger=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[p]:[]})
 const tap=p=>touch?page.touchscreen.tap(p.x,p.y):page.mouse.click(p.x,p.y)
 const center=async selector=>{
  const b=await page.locator(selector).first().boundingBox()
  return {x:b.x+b.width/2,y:b.y+b.height/2}
 }
 const slot=(side,i)=>center('[data-slot="'+side+':'+i+'"]')
 const card=id=>center('[data-card-id="'+id+'"]')
 async function open(query=''){
  await page.goto(server.resolvedUrls.local[0]+'tests/fixtures/row.html?'+query)
  await page.waitForSelector('[data-card-id="row"]')
  await page.evaluate(()=>document.fonts.ready)
  return page.evaluate(()=>window.before)
 }
 async function lift(p,q){
  if(touch){await finger('touchStart',p);await finger('touchMove',{x:p.x,y:p.y-32});await finger('touchMove',q)}
  else{await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(q.x,q.y,{steps:6})}
 }
 const release=()=>touch?finger('touchEnd'):page.mouse.up()
 async function read(label){
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  const report=await page.evaluate(()=>window.report)
  console.log(JSON.stringify({mode,label,...report}))
  assert.deepEqual(errors,[])
  return report
 }
 for(const id of ['hit','row'])for(const drag of [false,true]){
  const initial=await open()
  console.log(JSON.stringify(initial))
  const p=await card(id),q=await slot(1,0)
  if(drag){await lift(p,q);await release()}else{await tap(p);await tap(q)}
  const r=await read(id+(drag?' drag':' tap'))
  assert.equal(r.commands.length,before&&id==='row'?0:1)
 }
 // matrix
 if(!before){
  const shot=name=>page.screenshot({path:out+'/'+mode+'-'+name+'.png'})
  for(const side of [1,0])for(const row of [0,1])for(const count of [2,4,0]){
   const id=side?'row':'ally'
   const initial=await open('row='+row+'&count='+count)
   const p=await card(id),first=await slot(side,row*4),second=await slot(side,row*4+1)
   const gap={x:(first.x+second.x)/2,y:first.y}
   const q=count===4?gap:count===2&&row?await slot(side,row*4+3):first
   const drag=count===4||row===0&&count===2||row===1&&!count
   const name=[id,row,count,drag?'drag':'tap'].join('-')
   console.log(JSON.stringify({name,initial}))
   if(drag)await lift(p,q)
   else{
    await tap(p)
    if(!touch)await page.mouse.move(q.x,q.y)
   }
   await page.waitForSelector('.row-choice')
   assert.equal(await page.locator('.row-choice').count(),2)
   if(drag)await page.waitForSelector('[data-row="'+side+':row:'+row+'"].row-aim')
   if(drag&&count===2)await shot(id+'-1-selection')
   if(drag)await release()
   else await tap(q)
   const r=await read(name)
   assert.deepEqual(r.commands,initial.rows.filter(a=>a.target.side===side&&a.target.row===row))
   assert.equal(r.commands.length,1)
   assert.equal(r.state.mana,initial.state.mana-1)
   assert.equal(r.state.hand.length,initial.state.hand.length-1)
   const expected=initial.state.boards
   expected[side]=expected[side].map(h=>h===null?null:h-2)
   assert.deepEqual(r.state.boards,expected)
   assert.equal(r.events.filter(e=>e.kind==='damage'&&e.amount===2).length,count)
   if(drag&&count===2){await page.waitForTimeout(260);await shot(id+'-2-result')}
  }
  for(const test of ['wrong-row','wrong-ally','outside','stale','cancel','excluded','dismiss']){
   const initial=await open(test==='excluded'?'exclude=0':'')
   const p=await card(test==='wrong-ally'?'ally':'row')
   const q=test==='outside'?{x:4,y:4}:await slot(test==='wrong-row'?0:1,0)
   if(test==='dismiss'||test==='excluded'){
    await tap(p)
    assert.equal(await page.locator('.row-choice').count(),test==='excluded'?1:2)
    await tap(test==='dismiss'?await center('.dismiss-button'):q)
   }else{
    await lift(p,q)
    if(test==='stale'){
     await page.evaluate(()=>window.advance())
     initial.state=(await read('advanced')).state
    }
    if(test==='cancel'&&touch)await finger('touchCancel')
    else{
     if(test==='cancel')await page.evaluate(()=>{
      const card=document.querySelector('[data-card-id=row]')
      card.dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,bubbles:true}))
     })
     await release()
    }
   }
   const r=await read(test)
   assert.deepEqual(r.commands,[])
   assert.deepEqual(r.state,initial.state)
  }
  for(const test of ['hero','attack','place','inspect']){
   await open()
   await tap(test==='attack'?await slot(0,0):test==='inspect'?await slot(1,0):await card(test==='hero'?'hit':'guard'))
   if(test==='inspect')assert.match(await page.locator('.hand-preview').innerText(),/Страж/i)
   else await tap(test==='place'?await slot(0,3):await center('[data-hero="1"]'))
   const r=await read(test)
   assert.equal(r.commands.length,test==='inspect'?0:1)
   if(test==='place')assert.equal(r.commands[0].slot,3)
   if(test==='attack'||test==='hero')assert.deepEqual(r.commands[0].target,{kind:'hero',side:1})
  }
 }
 await page.close()
}
}finally{await browser.close();await server.close()}
