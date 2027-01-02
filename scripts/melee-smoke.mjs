import assert from 'node:assert/strict'

// Observe real portrait draws, ignoring the procedural light atlas.
export async function observePortraits(p){
 await p.evaluate(()=>{
  const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage
  window.portraits=[]
  proto.drawImage=function(image,...args){
   if(image instanceof HTMLImageElement && this.canvas.matches('.battle-fx')){
    const [x,y,w,h]=args.slice(-4),box=this.canvas.getBoundingClientRect()
    const point=this.getTransform().transformPoint({x:x+w/2,y:y+h/2})
    window.portraits.push({x:box.left+point.x*box.width/this.canvas.width,y:box.top+point.y*box.height/this.canvas.height})
   }
   return draw.call(this,image,...args)
  }
 })
}

export const center=loc=>loc.evaluate(el=>{
 const r=el.getBoundingClientRect()
 return {x:r.x+r.width/2,y:r.y+r.height/2}
})
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)

export async function meleeSmoke(browser,base,setupPage,touchSession,seed){
 const hero=seed===42,bot=seed===20
 const {p,context,errors}=await setupPage(browser,base,{width:320,height:720,seed,deck:hero?0:1,
  touch:true,reducedMotion:false,fromMenu:false})
 try{
  const press=loc=>loc.evaluate(el=>el.click())
  const own=p.locator('[data-slot="0:4"]'),foe=p.locator('[data-slot="1:0"]')
  const pass=p.locator('.player-hud .end-turn')
  // Keep click timestamps after the Vue listeners mounted on this page.
  const time=new Date(await p.evaluate(()=>Date.now()))
  await p.clock.install({time})
  await p.clock.pauseAt(new Date(+time+1000))
  await press(p.locator(bot?'[data-hand-uid="3"]':'[data-hand-uid="1"]'))
  await press(own)
  await p.clock.runFor(400)
  await press(pass)
  await p.clock.runFor(2500)
  if(!hero){
   await press(pass)
   if(bot){
    // Stop at the first frame of the bot's attack after its summon.
    await p.clock.runFor(360+995)
    assert.equal(await p.locator('.combat-shell').getAttribute('data-revision'),'6')
   }else await p.clock.runFor(2500)
  }
  const attacker=bot?p.locator('[data-slot="1:4"]'):own
  const target=hero?p.locator('[data-hero="1"]'):bot?own:foe
  const source=attacker.locator('.unit-portrait')
  const victim=target.locator(hero?'img':'.unit-portrait')
  const hp=target.locator(hero?'.hero-health':'.unit-hp')
  const a=await center(source),b=await center(victim),initial=Number(await hp.innerText())
  await observePortraits(p)
  if(hero){
   const c=await touchSession(p)
   for(const [type,point] of [['touchStart',a],['touchMove',b],['touchEnd',null]])
    await c.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{...point,id:1}]:[]})
   await p.clock.runFor(16)
  }else if(!bot){await press(attacker);await press(target)}
  const wait=ms=>p.clock.runFor(ms)
  await wait(48)
  // The airborne portrait rises independently of the grounded wind-up.
  const [dx,dy]=await attacker.evaluate(el=>['x','y'].map(axis=>parseFloat(el.style.getPropertyValue('--melee-ground-'+axis))))
  assert.ok(dist({x:a.x+dx,y:a.y+dy},b)>dist(a,b)+3,'wind-up')
  assert.ok((await center(source)).y<a.y+dy-3,'portrait lifts above its shadow')
  await wait(96)
  assert.ok(dist(await center(source),b)<dist(a,b)-10,'advance')
  assert.equal(Number(await hp.innerText()),initial)
  assert.ok(dist(await center(victim),b)<1)
  // A bot command can start between two animation frames.
  for(let i=0;i<4&&Number(await hp.innerText())===initial;i++)await wait(16)
  const hit=await center(source)
  if(process.env.SMOKE_SCREENSHOTS)await p.screenshot({path:process.env.SMOKE_SCREENSHOTS+'/melee-hit-'+seed+'.png'})
  const radius=loc=>loc.evaluate(el=>{const r=el.getBoundingClientRect();return Math.min(r.width,r.height)*.48})
  assert.ok(Math.abs(dist(hit,b)-await radius(source)-await radius(victim)-1)<3,'contact')
  assert.ok(Number(await hp.innerText())<initial)
  await wait(32)
  assert.ok(dist(await center(victim),b)>3,'recoil')
  assert.deepEqual(await p.evaluate(()=>window.portraits),[],'no canvas clone')
  await wait(224)
  assert.ok(dist(await center(victim),b)<1,'target recovered')
  if(bot){
   assert.equal(await source.count(),0)
   const shards=await p.evaluate(()=>window.portraits)
   assert.ok(shards.length && shards.slice(0,4).every(pos=>dist(pos,hit)<6),'death stayed at impact')
  }else assert.ok(dist(await center(source),a)<1,'survivor returned')
  assert.deepEqual(errors,[])
 }finally{await context.close()}
}
