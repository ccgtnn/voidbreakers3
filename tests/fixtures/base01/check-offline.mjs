import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {catalog} from './scene.mjs'
import data from './data.json' with {type:'json'}

const url=pathToFileURL('preview/VB3-Base01-8F-PvE.html').href+'?seed=15'
const comboUrl=url.replace("?seed=15","?seed=762")
const cultUrl=url.replace('?seed=15','?seed=4')
const cultOnly=process.argv.includes('--cult')
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium'})
try{
 const errors=[],external=[]
 let p
 async function openPage(width,height){
  p=await browser.newPage({offline:true,viewport:{width,height},isMobile:width<500,hasTouch:width<500})
  p.setDefaultTimeout(8000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('requestfailed',r=>errors.push(r.url().slice(0,120)))
  p.on('request',r=>{
   if(r.url()!==url&&r.url()!==comboUrl&&r.url()!==cultUrl&&!r.url().startsWith('data:'))external.push(r.url().slice(0,120))
  })
  await p.addInitScript(()=>{
   Object.defineProperty(window,'matchMedia',{
    value:window.matchMedia,writable:false,configurable:false
   })
   window.loadFailures=[]
   window.addEventListener('error',e=>{
    if(e.target!==window)window.loadFailures.push(e.target.tagName)
   },true)
  })
 }
 const tap=s=>p.viewportSize().width<500?p.locator(s).tap():p.locator(s).click()
 const start='#factions button[type=submit]'
 const hand=()=>p.locator('.hand-card').evaluateAll(cards=>cards.map(c=>c.dataset.cardId))
 async function checkDeck(side){
  const mode=await p.locator('#effects input:checked').inputValue()
  await tap('#view-deck')
  const dialog=p.locator('#deck-preview[open]')
  assert.equal(await dialog.locator('h2').textContent(),['Орден Солнца','Коллегия стихий','Вольные легионы','Поросль','Арканум','Мираж','Культ Бездны','Безупречные'][side])
  const rows=await dialog.locator('li').evaluateAll(items=>items.map(item=>({
   cost:Number(item.querySelector('.deck-cost').textContent),
   name:item.querySelector('strong').textContent,
   count:Number(item.querySelector('b').textContent.slice(1))
  })))
  if(side===6)assert.match(await dialog.locator('header p').textContent(),/Кровавый ритуал.*Карт 20/)
  if(side===4){
   assert.match(await dialog.locator('header p').textContent(),/Генезис.*Карт 20/)
   assert.equal(rows.length,11)
   assert.equal(rows.filter(row=>row.count===1).length,2)
  }
  const cards=data.decks[side].map(id=>catalog[id])
  assert.deepEqual(rows.map(r=>r.cost),rows.map(r=>r.cost).sort((a,b)=>a-b))
  assert.equal(rows.length,new Set(cards.map(c=>c.id)).size)
  assert.deepEqual(rows.flatMap(r=>Array(r.count).fill(r.name)).sort(),cards.map(c=>c.name).sort())
  assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth),true)
  await dialog.locator('li').last().scrollIntoViewIfNeeded()
  if(side)await p.keyboard.press('Escape')
  else await tap('#deck-preview button')
  await dialog.waitFor({state:'hidden'})
  assert.equal(await p.locator('.combat-shell').count(),0)
  assert.equal(await p.locator('#effects input:checked').inputValue(),mode)
  assert.equal(await p.locator('input[name=faction]:checked').inputValue(),String(side))
 }
 const pick=async(player,enemy)=>{
  await tap('input[name=faction][value="'+player+'"]')
  await p.selectOption('#opponent',String(enemy))
  if(player===6){
   assert.ok(await p.locator('#tactic-6').isVisible())
   assert.match(await p.locator('#tactic-6').textContent(),/урон своему герою/i)
   assert.equal(await p.locator('#opponent option[value="6"]').count(),0)
  }
  if(player>=5)await checkDeck(player)
  await tap(start)
  await p.locator('[data-revision="0"]').waitFor()
 }
 const pass=async()=>{
  const revision=await p.locator('.combat-shell').getAttribute('data-revision')
  await tap('.player-hud .end-turn')
  await p.locator('.player-active:not([data-revision="'+revision+'"]) .player-hud .end-turn:enabled').waitFor()
 }
 const surrender=async winner=>{
  await tap('[aria-label="Журнал боя"]')
  await tap('button:text-is("Сдаться")')
  await tap('button:text-is("Подтвердить сдачу")')
  assert.equal(await p.locator('#winner').textContent(),'Победитель — '+winner)
 }
 async function checkCult(width){
  await pick(6,0)
  const first=await hand()
  const play=async(id,slot)=>{
   await tap('.hand-card[data-card-id="VB2-'+id+'"]')
   await tap('[data-slot="0:'+slot+'"]')
   await p.locator('[data-slot="0:'+slot+'"] .unit-portrait img').evaluate(img=>img.decode())
  }
  for(const reverse of [false,true]){
   assert.deepEqual(await hand(),first)
   await pass()
   await pass()
   await play(reverse?169:171,0)
   await play(reverse?171:169,1)
   const fanatic=p.locator('.unit-portrait[title="Фанатик боли"]')
   await fanatic.locator('.unit-hp:text-is("'+(reverse?3:4)+'")').waitFor()
   assert.deepEqual(await fanatic.locator('b').allTextContents(),reverse?['2','3']:['3','4'])
   await surrender('Орден Солнца')
   await tap(reverse?'#change-faction':'#repeat-deal')
   if(!reverse)await p.locator('[data-revision="0"]').waitFor()
  }
  await pick(0,6)
  assert.equal(await p.locator('.foe-hud strong').textContent(),'Культ Бездны')
  await pass()
  await surrender('Культ Бездны')
  assert.deepEqual(await p.evaluate(()=>window.loadFailures),[])
  console.log('Cult: both orders, both sides, deck, hint and repeat OK',width)
 }
 async function checkMirage(width){
  await pick(5,4)
  const first=await hand()
  await pass()
  const cards=await hand()
  const select=id=>tap('.hand-card[data-card-id="VB2-'+id+'"]')
  const cancel=()=>tap('[aria-label="Отменить выбор"]')
  await select(142)
  assert.equal(await p.locator('.preview-price').textContent(),'0')
  await cancel()
  assert.deepEqual(await hand(),cards)
  await select(146)
  assert.match(await p.locator('.hand-preview span').textContent(),/если в этот ход/i)
  await cancel()
  await select(142)
  await tap('[data-slot="1:0"]')
  await p.locator('[data-slot="1:0"] .unit-hp:text-is("1")').waitFor()
  for(const [id,text] of [[145,'2 карты'],[143,'+1/+1'],[146,'4 урона']]){
   await select(id)
   const preview=await p.locator('.hand-preview span').textContent()
   assert.ok(preview.includes('Серия активна')&&preview.includes(text),preview)
   if(id!==146)await cancel()
  }
  await tap('[data-hero="1"]')
  await p.locator('[data-hero="1"] .hero-health:text-is("20")').waitFor()
  await surrender('Арканум')
  await tap('#repeat-deal')
  await p.locator('[data-revision="0"]').waitFor()
  assert.deepEqual(await hand(),first)
  await pass()
  await select(146)
  await tap('[data-slot="1:0"]')
  await p.locator('[data-slot="1:0"] .unit-hp:text-is("1")').waitFor()
  await select(142)
  assert.equal(await p.locator('.board-slot.targetable').count(),0)
  await cancel()
  await surrender('Арканум')
  await tap('#change-faction')
  await pick(4,5)
  await pass()
  await surrender('Мираж')
  assert.deepEqual(await p.evaluate(()=>window.loadFailures),[])
  console.log('Mirage, both orders and both sides OK',width)
 }
 for(const [width,height] of [[320,590],[1280,800],[390,844]]){
  await openPage(width,height)
  await p.goto(cultUrl)
  await p.locator(start).waitFor()
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const box=await p.locator(start).boundingBox()
  assert.ok(box.y>=0&&box.y+box.height<=height)
  if(width===320){
   await tap('input[name=faction][value="6"]')
   const button=await p.locator(start).boundingBox()
   assert.ok(button.y+button.height<=height)
   await tap(start)
   await p.locator('.combat-shell').waitFor()
   await p.close()
   continue
  }
  if(!process.argv.includes('--mirage'))await checkCult(width)
  if(cultOnly){await p.close();continue}
  await p.goto(comboUrl)
  await checkMirage(width)
  if(process.argv.includes('--mirage')){await p.close();continue}
  await p.goto(url)
  const names=['Орден Солнца','Коллегия стихий','Вольные легионы','Поросль','Арканум','Мираж','Культ Бездны','Безупречные']
  const rival=p.locator('#opponent')
  assert.equal(await rival.inputValue(),'1')
  for(const [player,enemy,preferred] of [[4,2,1],[2,4,0],[2,1,4],[1,2,0],[3,1,2],[2,3,1]]){
   await tap('input[name=faction][value="'+player+'"]')
   assert.equal(await rival.inputValue(),String(preferred))
   assert.deepEqual(await rival.locator('option').allTextContents(),[...names.filter((_,i)=>i!==player),...(player===0?[]:['Орден · Фанатики']),...(player===1?[]:['Коллегия · Гроза']),...(player===2?[]:['Легионы · Мамонты'])])
   await rival.selectOption(String(enemy))
   if(player>=2)await checkDeck(player)
   await tap(start)
   const fighters=()=>p.locator('.fighter-info strong').allTextContents()
   await p.locator('[data-revision="0"]').waitFor()
   const first=await hand()
   assert.deepEqual(await fighters(),[names[enemy],names[player]])
   if(player===4){
    assert.equal(first.length,4)
    assert.match(await p.locator('.player-mana').textContent(),/колода 16$/)
    assert.match(await p.locator('.foe-hud .fighter-info span').textContent(),/Рука 3 · Колода 17/)
    const play=async(id,slot)=>{
     const card=p.locator('.hand-card[data-card-id="VB2-'+id+'"]').first()
     if(width<500)await card.tap()
     else await card.click()
     await tap(slot===undefined?'.cast-button':'[data-slot="0:'+slot+'"]')
    }
    const pass=async()=>{
     const revision=await p.locator('.combat-shell').getAttribute('data-revision')
     await tap('.player-hud .end-turn')
     await p.locator('.player-active:not([data-revision="'+revision+'"]) .player-hud .end-turn:enabled').waitFor()
    }
    await play('067',0)
    await pass()
    await play('067',1)
    for(let i=0;i<5;i++)await pass()
    await play('052',4)
    const body=p.locator('[data-slot="0:4"] .unit-portrait')
    await body.locator('img').evaluate(img=>img.decode())
    await pass()
    assert.deepEqual(await body.locator('b').allTextContents(),['4','10'])
    await play('064')
    await body.locator('.unit-hp:text-is("13")').waitFor()
    assert.deepEqual(await body.locator('b').allTextContents(),['4','13'])
    console.log('Arcanum wave 4/10 to 4/13',width)
   }else{
    await tap('.player-hud .end-turn')
    await p.locator('.player-active:not([data-revision="0"]) .player-hud .end-turn:enabled').waitFor()
   }
   if(player===3&&width===390){
    const pass=async()=>{
     const revision=await p.locator('.combat-shell').getAttribute('data-revision')
     await tap('.player-hud .end-turn')
     await p.locator('.player-active:not([data-revision="'+revision+'"]) .end-turn:enabled').first().waitFor()
    }
    await pass()
    await pass()
    await tap('.hand-card[data-card-id="VB2-134"]')
    await tap('[data-slot="0:4"]')
    await pass()
    const portrait=name=>p.locator('.unit-portrait[title="'+name+'"]')
    const spore=portrait('Спора')
    await spore.locator('img').evaluate(img=>img.decode())
    assert.ok((await hand()).includes('VB2-135'))
    await p.locator('.hand-card[data-card-id="VB2-228"]').first().tap()
    await tap('[data-slot="0:5"]')
    const eater=portrait('Поглотитель спор')
    await eater.locator('img').evaluate(img=>img.decode())
    assert.deepEqual(await eater.locator('b').allTextContents(),['5','6'])
    await spore.waitFor({state:"detached"}) // Allow the death animation to finish.
    assert.equal(await spore.count(),0)
    console.log('Spore and consumer rendered, 5/6')
   }
   await tap('[aria-label="Журнал боя"]')
   await tap('button:text-is("Сдаться")')
   await tap('button:text-is("Подтвердить сдачу")')
   assert.equal(await p.locator('#winner').textContent(),'Победитель — '+names[enemy])
   await tap('#repeat-deal')
   await p.locator('[data-revision="0"]').waitFor()
   assert.deepEqual(await hand(),first)
   if(player===4||enemy===4){
    await tap('[aria-label="Журнал боя"]')
    await tap('button:text-is("Сдаться")')
    await tap('button:text-is("Подтвердить сдачу")')
    await tap('#new-deal')
    await p.locator('[data-revision="0"]').waitFor()
    assert.equal((await hand()).length,4)
   }
   assert.deepEqual(await fighters(),[names[enemy],names[player]])
   await tap('.player-hud .end-turn')
   await tap('[aria-label="Покинуть бой"]')
   await tap('#confirm-action')
   await tap(start)
   await p.waitForTimeout(550)
   assert.equal(await p.locator('.combat-shell').getAttribute('data-revision'),'0')
   await tap('[aria-label="Покинуть бой"]')
   await tap('#confirm-action')
  }
  assert.deepEqual(await p.evaluate(()=>window.loadFailures),[])
  console.log('Arcanum, Growth and Legions on both sides OK',width,height)
  if(width>500)await p.close()
 }
 if(cultOnly||process.argv.includes('--mirage')){
  assert.deepEqual(external,[])
  assert.deepEqual(errors,[])
 }else{
 // Seed 15 makes the bot play a unit on its first turn.
 // Follow the OS in either direction without restarting the current match.
 for(const startReduced of [true,false]){
  await p.emulateMedia({reducedMotion:startReduced?'reduce':'no-preference'})
  await p.goto(url)
  await tap('#factions button[type=submit]')
  const shell=p.locator('.combat-shell')
  await shell.waitFor()
  const arena=await shell.elementHandle()
  const initial=await hand()
  assert.equal(await shell.evaluate(el=>el.classList.contains('reduced-fx')),startReduced)
  await p.emulateMedia({reducedMotion:startReduced?'no-preference':'reduce'})
  await p.locator(startReduced?'.combat-shell:not(.reduced-fx)':'.combat-shell.reduced-fx').waitFor()
  assert.equal(await arena.evaluate(el=>el.isConnected&&el.dataset.revision==='0'),true)
  assert.deepEqual(await hand(),initial)
  await tap('.player-hud .end-turn')
  await p.locator('[data-revision="2"] .battle-fx[data-running="'+startReduced+'"]').waitFor({state:'attached'})
  await p.locator('.player-active .player-hud .end-turn:enabled').waitFor()
  assert.deepEqual(await p.evaluate(()=>window.loadFailures),[])
  console.log('System change OK, initially reduced:',startReduced)
 }
 for(const reduced of [false,true]){
  await p.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'})
  await p.goto(url)
  await p.locator('#factions button[type=submit]').waitFor()
  assert.equal(await p.evaluate(()=>navigator.onLine),false)
  assert.equal(await p.locator('nav:visible,.combat-shell').count(),0)
  const selection=()=>p.locator('#effects input:checked').inputValue()
  assert.equal(await selection(),reduced?'reduced':'normal')
  const manual=reduced?'normal':'reduced'
  await tap('#effects input[value="'+manual+'"]')
  if(reduced)await checkDeck(0)
  const checkMode=async()=>{
   await p.locator('[data-revision="0"]').waitFor()
   assert.equal(await p.locator('.combat-shell.reduced-fx').count(),Number(!reduced))
   assert.equal(await p.locator('.battle-fx').isVisible(),reduced)
   assert.equal(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),reduced)
  }
  await tap('#factions button[type=submit]')
  await checkMode()
  const first=await hand()
  assert.equal(first.length,4)
  const askSurrender=async()=>{
   await tap('[aria-label="Журнал боя"]')
   await tap('button:text-is("Сдаться")')
   await p.locator('#leave-match[open]').waitFor()
   assert.equal(await p.locator('#stay:focus').count(),1)
   assert.equal(await p.locator('#winner').count(),0)
  }
  const surrender=async()=>{
   await askSurrender()
   await tap('button:text-is("Подтвердить сдачу")')
  }
  const exit='[aria-label="Покинуть бой"]'
  await tap('.hand-card:first-child')
  await askSurrender()
  if(reduced)await p.keyboard.press('Escape')
  else await tap('#stay')
  await p.locator('#leave-match').waitFor({state:'hidden'})
  assert.equal(await p.locator('.combat-shell').getAttribute('data-revision'),'0')
  assert.deepEqual(await hand(),first)
  assert.equal(await p.locator('.hand-card:first-child').getAttribute('aria-pressed'),'true')
  await tap('[aria-label="Отменить выбор"]')
  await tap(exit)
  assert.equal(await p.locator('#stay:focus').count(),1)
  await p.keyboard.press('Escape')
  await p.locator('#leave-match').waitFor({state:'hidden'})
  assert.deepEqual(await hand(),first)
  await tap('.player-hud .end-turn')
  await p.locator('[data-revision="1"][aria-busy="true"]').waitFor()
  await tap(exit)
  await p.locator('#leave-match').waitFor()
  await p.waitForTimeout(500) // Longer than the bot's 360 ms opening pause.
  assert.equal(await p.locator('.combat-shell').getAttribute('data-revision'),'1')
  await tap('#stay')
  await p.locator('[data-revision="2"] .battle-fx[data-running="'+reduced+'"]').waitFor({state:'attached'})
  await p.locator('.player-active:not([data-revision="1"]) .player-hud .end-turn:enabled').waitFor()
  for(const action of ['#repeat-deal','#new-deal']){
   await surrender()
   assert.equal(await p.locator('#winner').textContent(),'Победитель — Коллегия стихий')
   await tap(action)
   await checkMode()
   assert.equal((await hand()).length,4)
   if(action==='#repeat-deal')assert.deepEqual(await hand(),first)
  }
  if(reduced){
   await surrender()
   await tap('#change-faction')
   assert.equal(await selection(),manual)
   assert.equal(await p.locator('.combat-shell').count(),0)
   assert.equal(await p.locator('input[name=faction]:checked').inputValue(),'0')
   await tap('input[name=faction][value="1"]')
   await checkDeck(1)
   await tap('#factions button[type=submit]')
   await checkMode()
   assert.deepEqual(await p.locator('.fighter-info strong').allTextContents(),['Орден Солнца','Коллегия стихий'])
   await p.locator('.player-hud .end-turn:enabled').waitFor()
   assert.equal((await hand()).length,4)
   console.log('Faction change after result OK')
  }
  await tap('.player-hud .end-turn')
  await tap(exit)
  await tap('button:text-is("Выйти к выбору фракции")')
  await p.locator('#factions button[type=submit]').waitFor()
  await p.waitForTimeout(500)
  assert.equal(await p.locator('.combat-shell').count(),0)
  assert.equal(await selection(),manual)
  assert.deepEqual(await p.evaluate(()=>window.loadFailures),[])
  console.log('OS reduced:',reduced,'manual:',manual,'OK')
 }
 await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())))
 assert.deepEqual(await p.evaluate(()=>window.loadFailures),[])
 assert.equal(await p.evaluate(()=>'__base01Deal' in window||'arenaCommands' in window),false)
 assert.deepEqual(external,[])
 assert.deepEqual(errors,[])
 console.log('Offline file OK: faction picker, bot, surrender, repeat, new deal. No external requests or errors.')
 }
}finally{await browser.close()}
