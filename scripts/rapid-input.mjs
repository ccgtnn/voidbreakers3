import { center, dist, observePortraits } from './melee-smoke.mjs'
import assert from 'node:assert/strict'

// Seed 2, Mammoths. Only the clock and public DOM are used. The player
// trades UID 10 for UID 12, then immediately reuses slot 4 or ends the turn.
export async function rapidInput(setupPage,browser,base,mode){
 const fast=mode==='fast'
 const {p,context,errors}=await setupPage(browser,base,{width:fast?390:320,height:fast?844:720,touch:true,
  seed:2,deck:1,reducedMotion:fast,fromMenu:false})
 try{
  const end='.player-hud .end-turn',own='[data-slot="0:4"]',foe='[data-slot="1:0"]'
  const press=selector=>p.locator(selector).evaluate(el=>el.click())
  const rev=()=>p.locator('.combat-shell').getAttribute('data-revision')
  const hp=()=>p.locator(own+' .unit-hp,'+foe+' .unit-hp').allTextContents()
  const pass=async revision=>{
   await press(end)
   await p.locator('.combat-shell[data-revision="'+revision+'"][aria-busy="false"]').waitFor()
  }
  await pass(2)
  await press('[data-hand-uid="2"]')
  await press(own)
  await pass(6)
  // Keep click timestamps after the Vue listeners mounted on this page.
  const time=new Date(await p.evaluate(()=>Date.now()))
  await p.clock.install({time})
  await p.clock.pauseAt(new Date(time.getTime()+1000))
  const attacker=p.locator(own+' .unit-portrait'),victim=p.locator(foe+' .unit-portrait')
  const start=await center(attacker)
  await observePortraits(p)
  await press(own)
  await press(foe)
  if(fast){
   assert.equal(await p.locator('.unit-portrait[style*="translate"]').count(),0)
   assert.deepEqual(await hp(),[])
   assert.equal(await p.locator('.battle-fx').getAttribute('data-running'),'false')
  }
  assert.equal(await rev(),'7')
  if(!fast)await p.clock.runFor(100)
  if(mode==='reuse'){
   // Sample the canvas at the DOM handoff, before the next animation frame.
   await p.evaluate(({own,foe})=>{
    const slot=document.querySelector(own),canvas=document.querySelector('.battle-fx')
    const observer=new MutationObserver(()=>{
     if(!slot.dataset.unitUid)return
     const box=canvas.getBoundingClientRect()
     window.handoffAlpha=[own,foe].map(selector=>{
      const r=document.querySelector(selector).getBoundingClientRect()
      const x=(r.left+r.width/2-box.left)*canvas.width/box.width
      const y=(r.top+r.height/2-box.top)*canvas.height/box.height
      return canvas.getContext('2d').getImageData(x,y,1,1).data[3]
     })
     observer.disconnect()
    })
    observer.observe(slot,{attributes:true,attributeFilter:['data-unit-uid']})
   },{own,foe})
   await press('[data-hand-uid="13"]')
   await press(own)
  }else await press(end)
  if(!fast){
   await press(end)
   assert.equal(await rev(),'7')
   assert.deepEqual(await hp(),['2','2'])
   if(mode==='leave'){
    await press('[aria-label="Покинуть бой"]')
    await p.locator('.deck-choice').first().evaluate(el=>el.click())
    await p.clock.runFor(500)
    assert.equal(await rev(),'0')
    return
   }
   await p.clock.runFor(70)
   assert.deepEqual(await hp(),['2','2'])
   await p.clock.runFor(55)
   assert.deepEqual(await hp(),['0','0'])
   assert.equal(await rev(),'7')
   const hit=await center(attacker),recoiled=await center(victim)
   assert.ok(dist(start,hit)>50)
   assert.deepEqual(await p.evaluate(()=>window.portraits),[])
   await p.clock.runFor(45)
   const shards=await p.evaluate(()=>window.portraits)
   for(const point of [hit,recoiled])assert.ok(shards.some(pos=>dist(pos,point)<5),'both portraits enter decay in place')
   assert.ok(shards.every(pos=>dist(pos,start)>50),'no return after death')
   if(mode==='reuse'){
    await p.evaluate(()=>window.portraits=[])
    await p.clock.runFor(32)
    const continuing=await p.evaluate(()=>window.portraits)
    for(const point of [hit,recoiled])assert.ok(continuing.some(pos=>dist(pos,point)<6),'reuse cut off decay')
   }
  }
  assert.equal(await rev(),'8')
  if(mode==='reuse'){
   const uid=await p.locator(own).getAttribute('data-unit-uid')
   assert.ok(uid && uid!=='10')
   const [fresh,dying]=await p.evaluate(()=>window.handoffAlpha)
   assert.equal(fresh,0,'old canvas pixels over new unit')
   assert.ok(dying>0,'other death was erased')
   assert.equal(await p.locator(own+' .event-float:is(.death,.damage)').count(),0)
   assert.equal(await p.locator(end).isEnabled(),true)
  }else{
   assert.deepEqual(await hp(),[])
   assert.equal(await p.locator(end).isDisabled(),true)
  }
 }finally{await context.close();assert.deepEqual(errors,[])}
}
