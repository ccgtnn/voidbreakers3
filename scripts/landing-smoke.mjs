import assert from 'node:assert/strict'

// Real arena, seed 86. The same card appears at both ends of the hand.
// Playwright controls time, never the battle state or Vue internals.
export async function landingSmoke(browser,base,setupPage,touchSession,mode){
 const reduced=mode==='reduced'
 const {p,context,errors}=await setupPage(browser,base,{seed:86,deck:0,touch:true,
  width:reduced?390:320,height:reduced?844:568,fromMenu:false,reducedMotion:reduced})
 try{
  // Keep click timestamps after the Vue listeners mounted on this page.
  const time=new Date(await p.evaluate(()=>Date.now()))
  await p.clock.install({time})
  await p.clock.pauseAt(new Date(time.getTime()+1000))
  const card=p.locator('[data-hand-uid="7"]'),twin=p.locator('[data-hand-uid="1"]')
  const slot=p.locator('[data-slot="0:4"]'),token=slot.locator('.unit-portrait')
  const click=loc=>loc.evaluate(el=>el.click())
  const rev=()=>p.locator('.combat-shell').getAttribute('data-revision')
  const light=()=>p.locator('.battle-fx').evaluate(el=>el.getContext('2d')
   .getImageData(0,0,el.width,el.height).data.some((v,i)=>i%4===3&&v>8))
  const center=async loc=>loc.evaluate(el=>{
   const b=el.getBoundingClientRect()
   return {x:b.left+b.width/2,y:b.top+b.height/2}
  })
  assert.equal(await card.getAttribute('data-card-id'),await twin.getAttribute('data-card-id'))
  let start=await center(card)
  const end=await center(slot)
  if(mode==='drag'){
   const c=await touchSession(p)
   const point=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:x===undefined?[]:[{x,y,id:1}]})
   await point('touchStart',start.x,start.y)
   await point('touchMove',start.x,start.y-45)
   await point('touchMove',end.x,end.y)
   // CDP may acknowledge touchMove before Chromium delivers the coalesced
   // pointermove. Wait for the rendered drag to reach the release coordinates.
   const ghost=p.locator('.drag-ghost')
   for(let i=0;i<60;i++){
    await p.clock.runFor(16)
    if(await ghost.count() && await ghost.evaluate((el,pos)=>
     Math.abs(parseFloat(el.style.left)-pos.x)<2 && Math.abs(parseFloat(el.style.top)-pos.y)<2,end))break
    await p.waitForTimeout(16)
   }
   start=await center(ghost)
   assert.ok(Math.abs(start.x-end.x)<2 && start.y<end.y)
   await point('touchEnd')
   await p.clock.runFor(16)
  }else{
   await click(card)
   assert.equal(await token.count(),0)
   assert.equal(await card.count(),1)
   await click(slot)
  }
  assert.equal(await rev(),'1')
  assert.equal(await twin.count(),1)
  assert.equal(await card.count(),0)
  assert.equal(await p.locator('.unit-portrait').count(),1)
  assert.equal(await slot.getAttribute('data-unit-uid'),'8')
  const near=(a,b)=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<2,JSON.stringify({mode,a,b}))
  if(reduced){
   near(await center(token),end)
   assert.equal(await token.getAttribute('data-flying-from'),null)
   assert.equal(await light(),false)
   return
  }
  near(await center(token),start)
  assert.equal(await token.getAttribute('data-flying-from'),'7')
  await p.clock.runFor(112)
  const mid=await center(token)
  assert.ok(mid.y>Math.min(start.y,end.y)&&mid.y<Math.max(start.y,end.y),JSON.stringify({start,mid,end}))
  assert.equal(await light(),false)
  if(mode==='drag'){
   await click(p.getByRole('button',{name:'Покинуть бой'}))
   await click(p.locator('.deck-choice').first())
   await p.clock.runFor(400)
   assert.equal(await rev(),'0')
   assert.equal(await p.locator('[data-flying-from],.unit-portrait').count(),0)
   assert.equal(await light(),false)
   return
  }
  // The first end-turn intent is buffered. A second one cannot cut the flight short.
  const pass=p.locator('.player-hud .end-turn')
  await click(pass)
  await click(pass)
  await p.clock.runFor(96)
  assert.equal(await rev(),'1')
  assert.equal(await token.getAttribute('data-flying-from'),'7')
  await p.clock.runFor(104)
  near(await center(token),end)
  assert.equal(await token.getAttribute('data-flying-from'),null)
  assert.equal(await light(),true)
  assert.equal(await rev(),'2')
 }finally{await context.close();assert.deepEqual(errors,[])}
}
