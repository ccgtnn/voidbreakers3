import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 0, open: false } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? '/usr/bin/chromium', args: ['--no-sandbox'] })
  for (const [width, height] of [[320, 568], [390, 844]]) {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion })
      try {
        await checkRoute(page, width, height, reducedMotion)
      } finally {
        await page.close()
      }
    }
  }
} finally {
  await browser?.close()
  await server.close()
}

async function checkRoute(page, width, height, motion) {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'warning') errors.push(m.text()) })
  page.setDefaultTimeout(5000)
  await page.goto(server.resolvedUrls.local[0] + 'tests/fixtures/wave01/astra4/')
  const entries = page.locator('li button')
  const action = page.locator('.action')
  const tap = name => page.getByRole('button', { name }).tap()
  const finish = winner => page.evaluate(w => window.finish(w), winner)
  const completed = () => page.evaluate(() => window.completed())
  async function check(name, capture = false) {
    await action.waitFor()
    await page.locator('.action:enabled').waitFor()
    assert.equal(await action.count(), 1)
    const metrics = await page.evaluate(async () => {
      await Promise.all([...document.images].map(img => img.decode()))
      const animated = document.querySelector('.ending, .entry[aria-pressed="true"] img')
      const animation = animated && getComputedStyle(animated).animationName
      await Promise.all(document.getAnimations().map(a => a.finished.catch(() => {})))
      const controls = [...document.querySelectorAll('button')].map(el => el.getBoundingClientRect())
      const clipped = [...document.querySelectorAll('h1,h2,p,button,strong,small,.session,.counter')]
        .filter(el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
        .map(el => el.textContent)
      return { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight,
        target: Math.min(...controls.map(r => Math.min(r.width, r.height))), clipped, animation }
    })
    assert.equal(metrics.width, width)
    assert.ok(metrics.target >= 44)
    assert.deepEqual(metrics.clipped, [])
    if (metrics.animation) assert.equal(metrics.animation === 'none', motion === 'reduce')
    console.log(width, motion, name, metrics.height, metrics.target)
    if (capture && motion === 'no-preference' && process.argv.includes('--capture')) {
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ fullPage: true, type: 'jpeg', quality: 88, animations: 'disabled',
        path: fileURLToPath(new URL('./' + name + '-' + width + '.jpg', import.meta.url)) })
    }
    assert.ok(metrics.height <= height, name + ' must fit the phone')
  }

  await entries.first().waitFor()
  assert.equal(await entries.count(), 3)
  for (const i of [1, 2]) {
    assert.ok(await entries.nth(i).isDisabled())
    assert.match(await entries.nth(i).innerText(), new RegExp('Пройди главу ' + i))
  }
  await check('library', true)
  async function doubleTap() {
    const box = await action.boundingBox()
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  }
  await doubleTap()
  await check('chapter', true)
  assert.deepEqual(await page.evaluate(() => window.requests), [])
  await doubleTap()
  assert.deepEqual(await page.evaluate(() => window.requests), ['pier-cordon'])
  assert.equal(await completed(), 0)
  await finish(1)
  await check('loss')
  assert.equal(await completed(), 0)
  assert.equal(await page.locator('.ending').count(), 0)
  await tap('Повторить бой')
  await page.evaluate(() => window.finish(0, 'test-1'))
  assert.equal(await completed(), 0, 'stale win during retry')
  assert.ok(await action.isDisabled())
  await finish(0)
  await check('victory', true)
  assert.equal(await completed(), 1)
  await tap('Все главы')
  await check('route', true)
  assert.match(await action.innerText(), /Продолжить · Глава 2/)
  assert.match(await entries.nth(0).innerText(), /Пройдена/)
  assert.equal(await entries.nth(1).getAttribute('aria-current'), 'step')
  assert.ok(await entries.nth(2).isDisabled())
  await entries.first().tap()
  await tap(/Повторить · Глава 1/)
  await tap('Повторить бой')
  await finish(0)
  assert.equal(await completed(), 1)
  await tap(/Продолжить · Глава 2/)
  await check('second')
  await tap('Начать бой')
  await finish(0)
  await tap(/Продолжить · Глава 3/)
  await check('third')
  await tap('Начать бой')
  await finish(0)
  await page.getByText('Конец истории').waitFor()
  await check('final', true)
  await tap('Повторить бой')
  await finish(1)
  assert.equal(await completed(), 3)
  await tap('Все главы')
  await page.getByText('Пройдено 3 / 3').waitFor()
  await check('complete')
  assert.match(await action.innerText(), /Повторить · Глава 3/)
  await entries.first().tap()
  await tap(/Повторить · Глава 1/)
  await tap('Повторить бой')
  await finish(1)
  assert.equal(await completed(), 3)
  await tap('Все главы')
  assert.equal(await page.locator('li button[aria-current]').count(), 0)
  await tap('Главное меню')
  assert.deepEqual(await page.evaluate(() => [window.left, ...window.requests]),
    [true, 'pier-cordon', 'pier-cordon', 'pier-cordon', 'pier-ledger', 'pier-tug', 'pier-tug', 'pier-cordon'])
  assert.deepEqual(errors, [])
}
