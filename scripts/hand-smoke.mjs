import assert from 'node:assert/strict'

export async function handInput(browser,base,{setupPage,geometry,drag,touchSession},width,height){
 const touch=true
 const {p,context,errors}=await setupPage(browser,base,{width,height,touch,deck:0,seed:42,fromMenu:false,reducedMotion:width===390})
 try{
  const first=p.locator('.hand-card').first(),slot=p.locator('[data-slot="0:4"]')
  const shell=p.locator('.combat-shell'),area=p.locator('.combat-hand')
  const revision=()=>shell.getAttribute('data-revision')
  const mana=()=>p.locator('.player-mana b').innerText()
  const board=await p.locator('.combat-board').boundingBox()
  const initial=await mana()
  const cards=await p.locator('.hand-card').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top))
  assert.equal(cards[1]-cards[0],5)
  assert.ok(cards[0]>(await area.boundingBox()).y+2)
  await p.locator('.hand-card').nth(1).tap()
  assert.match(await p.locator('.hand-preview').innerText(),/После гибели возьмите карту/)
  assert.deepEqual(await p.locator('.combat-board').boundingBox(),board)
  await p.getByRole('button',{name:'Отменить выбор'}).tap()
  await geometry(p)
  const session=await touchSession(p)
  const point=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x===undefined?[]:[{x,y,id:1}]})
  async function cancel(interrupted){
   const box=await first.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2
   const dest=await slot.boundingBox()
   await point('touchStart',x,y)
   await point('touchMove',x,y-30)
   await point('touchMove',x,dest.y+20)
   await p.waitForFunction(y=>(document.querySelector('.drag-ghost')?.getBoundingClientRect().bottom??Infinity)<y,dest.y+20)
   const ghost=await p.locator('.drag-ghost').boundingBox()
   assert.ok(ghost&&ghost.y+ghost.height<dest.y+20)
   if(!interrupted)await point('touchMove',x,(await area.boundingBox()).y+3)
   await point(interrupted?'touchCancel':'touchEnd')
   await p.locator('.hand-card.selected').waitFor({state:'detached'})
   assert.equal(await p.locator('.placeable,.chosen,.targetable,.drag-ghost,.hand-preview').count(),0)
   assert.equal(await p.locator('[data-flying-from]').count(),0)
   await slot.tap()
   assert.equal(await revision(),'0')
   assert.equal(await mana(),initial)
  }
  await cancel(false)
  await cancel(true)
  if(width===320){await first.tap();await slot.tap()}
  else await drag(p,first,slot,true)
  await shell.locator('[data-unit-uid]').first().waitFor()
  assert.equal(await revision(),'1')
  for(const rev of [4,7]){
   await p.locator('.player-hud .end-turn').tap()
   await p.locator('.combat-shell[data-revision="'+rev+'"][aria-busy="false"]').waitFor()
  }
  const deploy=p.locator('[data-hand-uid="13"]'),place=p.locator('[data-slot="0:0"]')
  await drag(p,deploy,place,true)
  await p.locator('.chosen').waitFor()
  assert.equal(await deploy.count(),1)
  assert.equal(await p.locator('[data-flying-from]').count(),0)
  assert.equal(await revision(),'7')
  await p.getByRole('button',{name:'Отменить выбор'}).tap()
  await slot.tap()
  assert.equal(await revision(),'7')
  await deploy.tap()
  await place.tap()
  await slot.tap()
  assert.equal(await revision(),'8')
  assert.equal(await deploy.count(),0)
  await p.locator('.combat-shell[aria-busy="false"]').waitFor()
  assert.equal(await place.locator('.unit-portrait').count(),1)
  assert.deepEqual(errors,[])
 }finally{await context.close()}
}
