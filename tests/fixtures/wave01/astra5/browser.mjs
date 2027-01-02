// Run from repo root. The test document exists only in a Playwright intercept.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { checkPhone } from './phone.mjs'

const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
await server.listen()
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/chromium', headless: true })
  const phones = [[320, 568], [390, 844]]
  const sizes = phones.flatMap(([w, h]) => [[w, h, 'reduce'], [w, h, 'no-preference']])
  if (!process.argv.includes('--phone')) sizes.push([1280, 800, 'no-preference'])
  for (const [width, height, reducedMotion] of sizes) {
    const mobile = width < 760
    const page = await browser.newPage({
      viewport: { width, height }, hasTouch: mobile, isMobile: mobile,
      deviceScaleFactor: mobile ? 2 : 1, reducedMotion,
    })
    page.setDefaultTimeout(6000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
    await page.route('**/village-test', route => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ru"><meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<div id="app" class="app-shell"></div><script type="module" src="/tests/fixtures/wave01/astra5/mount.mjs"></script></html>',
    }))
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Performance.enable')
    const metrics = async () => {
      const { metrics } = await cdp.send('Performance.getMetrics')
      return Object.fromEntries(metrics.map(({ name, value }) => [name, value]))
    }
    await page.goto(server.resolvedUrls.local[0] + 'village-test')
    const sites = page.locator('article')
    await sites.last().waitFor()
    await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())))
    assert.equal(await sites.count(), 2)
    assert.equal(await page.locator('img').count(), 3)
    const press = button => mobile ? button.tap() : button.click()
    const action = name => press(page.getByRole('button', { name, exact: true }).first())
    const advance = ticks => page.evaluate(t => window.fixture.advance(t), ticks)
    let maxHeight = 0
    const audit = async () => {
      const size = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight,
        button: Math.min(...[...document.querySelectorAll('button')].map(b => Math.min(b.offsetHeight, b.offsetWidth))),
        clipped: [...document.querySelectorAll('article,button,header,.order,.controls,dl,.details,.details div,.stock,.places,.held')].filter(
          el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).map(el => el.className || el.tagName),
      }))
      maxHeight = Math.max(maxHeight, size.height)
      assert.equal(size.width, width)
      assert.ok(size.button >= 44)
      assert.deepEqual(size.clipped, [])
      return size
    }
    const idle = await audit()
    assert.ok(await page.getByText('Мало сырья').isDisabled())
    await action('Запустить')
    await advance(23)
    await page.waitForTimeout(350)
    const before = await metrics()
    await page.waitForTimeout(500)
    const after = await metrics()
    assert.equal(await page.locator('progress').evaluate(p => p.value), 23)
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
    assert.equal(after.LayoutCount, before.LayoutCount)
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await advance(10000)
    assert.equal(await page.locator('progress').evaluate(p => p.value), 23)
    await audit()
    await action('Продолжить')
    await action('Отменить')
    assert.match(await page.getByRole('status').innerText(), /возвращено/)
    await action('Запустить')
    // Drive the real component explicitly for 1 second at 10 updates/s.
    const p95 = await page.evaluate(async () => {
      const frames = []
      let last = await new Promise(requestAnimationFrame)
      const t0 = last
      let steps = 0
      while (steps < 10) {
        const now = await new Promise(requestAnimationFrame)
        frames.push(now - last)
        last = now
        const target = Math.min(10, Math.floor((now - t0) / 100))
        if (target > steps) window.fixture.advance(target - steps)
        steps = target
      }
      return frames.sort((a, b) => a - b)[Math.ceil(frames.length * .95) - 1]
    })
    await advance(50)
    assert.match(await page.getByRole('status').innerText(), /Слиток/)
    await press(sites.last().getByRole('button'))
    await advance(46)
    const running = await audit()
    await action('Пауза')
    await advance(99)
    assert.equal(await page.locator('progress').evaluate(p => p.value), 46)
    if (width !== 320) await action('Продолжить')
    await page.waitForTimeout(350)
    if (process.env.CAPTURE && !mobile) await page.screenshot({
      path: 'tests/fixtures/wave01/astra5/' + width + '.jpg', type: 'jpeg', quality: 87, fullPage: true, scale: 'css',
    })
    if (width === 320) await action('Продолжить')
    await advance(34)
    await advance(1234)
    assert.match(await page.getByRole('status').innerText(), /Обшивка/)
    assert.equal(await page.evaluate(() => window.fixture.state().stock.panel), 1)
    const result = await audit()
    if (mobile) await checkPhone({ page, sites, advance, action, audit, width, reducedMotion })
    await cdp.send('HeapProfiler.collectGarbage')
    const heap = (await metrics()).JSHeapUsedSize
    await action('Меню')
    assert.equal(await page.locator('main').count(), 0)
    await cdp.send('HeapProfiler.collectGarbage')
    const exit = (await metrics()).JSHeapUsedSize
    assert.deepEqual(errors, [])
    console.log({ reducedMotion, idle, running, result, maxHeight, p95, idleLayouts: after.LayoutCount - before.LayoutCount, heap, exit })
    await page.close()
  }
} finally {
  await browser?.close()
  await server.close()
}
