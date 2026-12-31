// Run separately with installed Chromium. Update the review images only on request.
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import { fileURLToPath } from 'node:url'
import { checkPhones } from './phones.mjs'
import { checkPicker } from './picker.mjs'
import { checkUndo } from './undo.mjs'

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
let browser
try {
  await server.listen()
  const url = server.resolvedUrls.local[0] + 'tests/fixtures/wave01/astra2/'
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? '/usr/bin/chromium',
    args: ['--no-sandbox','--disable-dev-shm-usage'] })
  const pickerOnly = process.argv.includes('--picker')
  if (pickerOnly) await checkPicker(browser, url, process.argv.includes('--capture'))
  const undoOnly = process.argv.includes('--undo')
  if (undoOnly) await checkUndo(browser, url, process.argv.includes('--capture'))
  const phoneOnly = process.argv.includes('--phone')
  if (phoneOnly) await checkPhones(browser, url, process.argv.includes('--capture'))
  const screens = phoneOnly || undoOnly || pickerOnly ? [] : [[320,740],[390,844],[1280,860]]
  for (const [width,height] of screens) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: width < 780, hasTouch: width < 780 })
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', msg => { if (['error','warning'].includes(msg.type())) errors.push(msg.text()) })
    const button = name => page.getByRole('button', { name, exact: true })
    async function check(label, screenshot = false) {
      await page.waitForFunction(() => [...document.images].every(img =>
        img.getBoundingClientRect().top >= innerHeight || img.naturalWidth > 0))
      const actual = await page.evaluate(() => document.documentElement.scrollWidth)
      assert.equal(actual, width, label)
      assert.deepEqual(errors, [])
      if (screenshot && process.argv.includes('--capture')) {
        const path = fileURLToPath(new URL(`./${label}-${width}.jpg`, import.meta.url))
        await page.screenshot({ path, quality: 87, animations: 'disabled' })
      }
    }
    await page.goto(url)
    const tiles = page.getByRole('button', { name: /^Открыть/ })
    await tiles.first().waitFor()
    assert.equal(await tiles.count(), 15)
    await check('album', true)
    await button('Фильтры').click()
    await page.getByLabel('Тип', { exact: true }).selectOption('unit')
    await page.getByRole('checkbox').check()
    await page.getByLabel('Стоимость').selectOption('2')
    await check('filters')
    await page.getByRole('searchbox').fill('вербовщик')
    assert.equal(await tiles.count(), 1)
    await tiles.first().click()
    await page.getByRole('dialog').getByText('Вербовщик Гончих', { exact: true }).waitFor()
    await check('detail', width === 390)
    await page.keyboard.press('Escape')
    await button('Сбросить').click()
    assert.equal(await tiles.count(), 15)
    await page.getByLabel('Тип', { exact: true }).selectOption('token')
    assert.equal(await tiles.count(), 1)
    await tiles.first().click()
    await page.getByText('Токен нельзя включить в колоду').waitFor()
    await button('Закрыть').click()
    await page.goto(url + '?browse')
    await page.getByText('Обзор каталога').waitFor()
    await button('Фильтры').click()
    assert.equal(await page.getByRole('checkbox').count(), 0)
    await page.goto(url + '?editor')
    await page.getByText('19 / 20').waitFor()
    await check('deck', true)
    await button('Убрать «Кровавый след»').click()
    await page.getByText('18 / 20').waitFor()
    if (width < 780) await button('Подбор карт').click()
    await check('picker', width === 390)
    assert.equal(await button('Добавить «Пират Гончих»').count(), 0)
    assert.ok(await button('Добавить «Бронепехотинец»').isDisabled())
    await page.getByRole('searchbox').fill('кровавый')
    const add = button('Добавить «Кровавый след»')
    await add.click()
    assert.ok(await add.isDisabled())
    await page.getByRole('searchbox').fill('')
    if (width < 780) await button('Состав').click()
    await page.getByRole('region', { name: 'Состав' }).locator('button:enabled').filter({hasText:'+'}).first().click()
    await page.getByText('Состав допустим').waitFor()
    await check('full')
    await page.goto(url + '?editor&invalid')
    await page.getByText('Неизвестная карта «missing».').waitFor()
    await check('invalid')
    await button('Убрать «missing»').click()
    await button('Убрать «Пират Гончих»').click()
    await page.getByText('В колоде пока нет карт.').waitFor()
    await page.goto(url + '?editor&browse')
    await page.getByRole('status').getByText(/Только обзор/).waitFor()
    assert.ok(await button('Убрать «Кровавый след»').isDisabled())
    await check('read-only')
    await page.close()
    console.log(`${width}×${height} passed`)
  }
} finally {
  await browser?.close()
  await server.close()
}
