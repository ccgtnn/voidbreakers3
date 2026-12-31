import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 0, open: false } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? '/usr/bin/chromium', args: ['--no-sandbox'] })
  for (const [width, height] of [[320, 568], [390, 844], [720, 900], [1280, 800]]) {
    const mobile = width < 720
    const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile,
      reducedMotion: width === 320 ? 'reduce' : 'no-preference' })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'warning') errors.push(m.text()) })
    page.setDefaultTimeout(5000)
    await page.goto(server.resolvedUrls.local[0] + 'tests/fixtures/wave01/astra4/')
    const entries = page.locator('li button')
    await entries.first().waitFor()
    async function check(name) {
      const metrics = await page.evaluate(async () => {
        await Promise.all([...document.images].map(img => img.decode()))
        const controls = [...document.querySelectorAll('button')].map(el => el.getBoundingClientRect())
        return [document.documentElement.scrollWidth, Math.min(...controls.map(r => r.height)),
          document.documentElement.scrollHeight]
      })
      assert.equal(metrics[0], width)
      assert.ok(metrics[1] >= 44)
      console.log(name, ...metrics)
      if (process.argv.includes('--capture') && width !== 720 && ['library', 'chapter'].includes(name)) {
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.screenshot({ fullPage: true, type: 'jpeg', quality: 88, animations: 'disabled',
          path: fileURLToPath(new URL('./' + name + '-' + width + '.jpg', import.meta.url)) })
      }
    }
    async function click(name) {
      const button = page.getByRole('button', { name })
      if (mobile) await button.tap()
      else await button.click()
    }
    await check('library')
    assert.equal(await entries.count(), 3)
    assert.ok(await entries.nth(1).isDisabled())
    assert.ok(await entries.nth(2).isDisabled())
    await click(/Стоп, курьер/)
    await check('chapter')
    await click('Начать бой')
    await page.evaluate(() => window.finish(1))
    await click('Все главы')
    assert.ok(await entries.nth(1).isDisabled())
    await click(/Стоп, курьер/)
    for (let i = 0; i < 3; i++) {
      await click('Начать бой')
      await page.evaluate(() => { window.finish(0); window.finish(0) })
      await page.getByText('Повторить бой').waitFor()
      await check('victory-' + i)
      if (i < 2) await click('Следующая глава')
    }
    await page.getByText('Конец истории').waitFor()
    await click('Повторить бой')
    await page.evaluate(() => window.finish(1))
    await click('Все главы')
    await page.getByText('Пройдено 3 / 3').waitFor()
    await click('Главное меню')
    assert.deepEqual(await page.evaluate(() => [window.left, ...window.requests]),
      [true, 'pier-cordon', 'pier-cordon', 'pier-ledger', 'pier-tug', 'pier-tug'])
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser?.close()
  await server.close()
}
