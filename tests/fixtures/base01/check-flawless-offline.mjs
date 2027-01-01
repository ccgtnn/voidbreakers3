import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
const file=pathToFileURL('preview/VB3-Base01-8F-PvE.html').href
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox']})
const start='#factions button[type=submit]', card=id=>'.hand-card[data-card-id="VB2-'+id+'"]',slot=(side,i)=>'[data-slot="'+side+':'+i+'"]'
try{
 const requested=Number(process.argv.find(a=>a.startsWith('--width='))?.split('=')[1])
 for(const [width,height] of [[320,590],[1280,800],[390,844]].filter(([w])=>!requested||requested===w)){
  const touch=width<500
  const p=await browser.newPage({offline:true,viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'})
  p.setDefaultTimeout(25000)
  const errors=[],external=[]
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',r=>{if(!r.url().startsWith(file+'?seed=')&&!r.url().startsWith('data:'))external.push(r.url())})
  p.on('requestfailed',r=>errors.push(r.url()))
  const tap=async selector=>{const el=p.locator(selector).first();if(touch)await el.tap();else await el.click()}
  const hand=()=>p.locator('.hand-card').evaluateAll(els=>els.map(el=>el.dataset.cardId))
  const revision=()=>p.locator('.combat-shell').getAttribute('data-revision')
  const decoded=()=>p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
  async function open(seed){await p.goto(file+'?seed='+seed);await p.locator(start).waitFor()}
  async function pick(player,enemy,preview=false){
   assert.equal(await p.locator('input[name=faction]').count(),8)
   await tap('input[name=faction][value="'+player+'"]')
   assert.equal(await p.locator('#opponent option[value="'+player+'"]').count(),0)
   assert.equal(await p.locator('#opponent option').count(),7)
   await p.selectOption('#opponent',String(enemy))
   if(player===7){
    assert.match(await p.locator('#tactic-7').textContent(),/удар по ней наносит на 1/i)
    if(preview){
     await tap('#view-deck');const dialog=p.locator('#deck-preview[open]')
     assert.equal(await dialog.locator('h2').textContent(),'Безупречные')
     assert.match(await dialog.locator('header p').textContent(),/Охотники за трофеями.*Карт 20/)
     assert.match(await dialog.locator('ul').textContent(),/Вейлор, Первый охотник/)
     await tap('#deck-preview button');await dialog.waitFor({state:'hidden'})
    }
   }
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   if(width===320){const box=await p.locator(start).boundingBox();assert.ok(box.y>=0&&box.y+box.height<=height,JSON.stringify(box))}
   await tap(start);await p.locator('[data-revision="0"]').waitFor();await decoded()
  }
  async function pass(){
   const rev=await revision()
   await tap('.player-hud .end-turn')
   await p.locator('.player-active:not([data-revision="'+rev+'"]) .end-turn:enabled').waitFor()
  }
  async function play(id,target,placement){
   const rev=await revision()
   await tap(card(id))
   if(placement!==undefined)await tap(slot(0,placement))
   if(target!==undefined)await tap(slot(1,target))
   await p.locator('.combat-shell:not([data-revision="'+rev+'"])').waitFor()
  }
  async function surrender(winner){
   await tap('[aria-label="Журнал боя"]');await tap('button:text-is("Сдаться")')
   await tap('button:text-is("Подтвердить сдачу")');assert.equal(await p.locator('#winner').textContent(),'Победитель — '+winner)
  }
  await open(46);await pick(7,4,width!==320)
  if(width!==320){
   const first=await hand()
   for(let i=0;i<3;i++)await pass()
   assert.equal(await p.locator(slot(1,0)+' .unit-hp').textContent(),'6')
   await play('189',0)
   const badge=p.locator(slot(1,0)+' .unit-mark');await badge.waitFor()
   assert.match(await badge.getAttribute('title'),/Каждое попадание наносит существу на 1 урон больше/)
   await tap(slot(1,0))
   assert.match(await p.locator('.hand-preview span').textContent(),/Метки не складываются/)
   await tap('[aria-label="Отменить выбор"]')
   await play('220',0)
   await p.locator(slot(1,0)+' .unit-portrait').waitFor({state:'detached'})
   assert.equal(await p.locator('.player-mana b').textContent(),'0/4')
   await surrender('Арканум');await tap('#repeat-deal')
   await p.locator('[data-revision="0"]').waitFor();assert.deepEqual(await hand(),first)
   await surrender('Арканум');await tap('#change-faction')
   assert.equal(await p.locator('input[name=faction]:checked').inputValue(),'7')
   assert.equal(await p.locator('#opponent').inputValue(),'4')
   await open(1);await pick(7,0)
   for(let i=0;i<4;i++)await pass()
   await play('189',0);await pass()
   await tap(card('196'));await tap(slot(0,0))
   assert.equal(await p.locator('.foe-row [data-slot].targetable').count(),1)
   assert.equal(await p.locator(slot(1,0)+'.targetable').count(),1)
   const victim=await p.locator(slot(1,0)).getAttribute('data-unit-uid')
   const hp=Number(await p.locator('[data-hero="1"] .hero-health').textContent())
   await tap(slot(1,0))
   // The victim (Образцовый призывник) summons a fresh imperial soldier when killed.
   await p.locator(slot(1,0)+'[data-unit-uid]:not([data-unit-uid="'+victim+'"])').waitFor()
   assert.equal(await p.locator(slot(1,0)+' .unit-portrait').getAttribute('title'),'Солдат Империи')
   assert.equal(await p.locator(slot(1,0)+' .unit-mark').count(),0)
   assert.equal(Number(await p.locator('[data-hero="1"] .hero-health').textContent()),hp-1)
   assert.equal(await p.locator(slot(0,0)+' .unit-portrait').getAttribute('title'),'Вейлор, Первый охотник')
   await decoded();await surrender('Орден Солнца');await tap('#change-faction')
   await open(3);await pick(0,7)
   await play('067',undefined,0);await pass();await pass()
   await p.locator(slot(0,0)+' .unit-mark').waitFor()
   await tap(slot(0,0));assert.match(await p.locator('.hand-preview span').textContent(),/Метки не складываются/)
   await tap('[aria-label="Отменить выбор"]')
   await pass();await p.locator(slot(0,0)+' .unit-portrait').waitFor({state:'detached'})
   await decoded();await surrender('Безупречные')
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[])
  console.log(width+'×'+height+' offline: '+(width===320?'eighth faction and launch':'both sides, combo, mark hint, marked-only Veylor, repeat, change opponent')+' OK')
  await p.close()
 }
}finally{await browser.close()}
