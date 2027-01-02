import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

export async function checkPhones(browser, url, capture) {
  for (const [width, height] of [[320,568], [390,844]]) {
    for (const reducedMotion of ['no-preference','reduce']) {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion })
      page.setDefaultTimeout(5000)
      const errors = []
      page.on('pageerror', err => errors.push(err.message))
      page.on('console', msg => { if (['warning','error'].includes(msg.type())) errors.push(msg.text()) })
      const button = name => page.getByRole('button', { name, exact: true })
      const figure = page.getByRole('figure', { name: 'Кривая маны' })
      const search = page.getByRole('searchbox')
      const scrollY = () => page.evaluate(() => window.scrollY)
      let minWidth = Infinity, minHeight = Infinity

      async function measure(label, save = false) {
        await page.waitForFunction(() => [...document.images].every(img => !img.offsetWidth ||
          img.getBoundingClientRect().top >= innerHeight || img.naturalWidth))
        const size = await page.evaluate(() => {
          const visible = selector => [...document.querySelectorAll(selector)].filter(el => el.offsetWidth)
          const controls = visible('button,input')
          return {
            width: document.documentElement.scrollWidth,
            minWidth: Math.min(...controls.map(el => el.getBoundingClientRect().width)),
            minHeight: Math.min(...controls.map(el => el.getBoundingClientRect().height)),
            clipped: visible('button, strong, li, h1, h3, figure, figcaption, dialog, article, p, .details span')
              .filter(el => el.scrollWidth > el.clientWidth + 1 || (el.matches('strong, h1, h3, p, .details span') &&
                el.scrollHeight > el.clientHeight + 1)).map(el => el.outerHTML.slice(0,100)),
            motion: getComputedStyle(document.querySelector('.track div')).transitionDuration,
          }
        })
        assert.equal(size.width, width, label)
        assert.deepEqual(size.clipped, [], label)
        assert.ok(size.minWidth >= 44 && size.minHeight >= 44, JSON.stringify(size))
        minWidth = Math.min(minWidth, size.minWidth)
        minHeight = Math.min(minHeight, size.minHeight)
        assert.equal(size.motion === '0s', reducedMotion === 'reduce')
        assert.deepEqual(errors, [])
        if (capture && save) {
          const path = fileURLToPath(new URL(`./phone-${label}-${width}.jpg`, import.meta.url))
          await page.screenshot({ path, quality: 87, animations: 'disabled' })
        }
      }

      async function open(mode) {
        await page.goto(url + '?editor&' + mode)
        await figure.waitFor()
      }
      async function counts(expected, total) {
        await figure.getByText('Всего карт — ' + total, { exact: true }).waitFor()
        assert.deepEqual((await figure.locator('li b').allTextContents()).map(Number), expected)
      }

      const reduced = reducedMotion === 'reduce'
      await open('full')
      await counts([0,4,6,8,0,2,0,0], 20)
      await measure('full', !reduced)
      await button('Убрать «Кровавый след»').tap()
      await counts([0,3,6,8,0,2,0,0], 19)
      await button('Ещё «Кровавый след»').tap()
      await counts([0,4,6,8,0,2,0,0], 20)

      await open('invalid')
      await counts([0,1,0,0,0,0,0,0], 2)
      await figure.getByText('Неизвестные ID — 1 из 2').waitFor()
      await measure('invalid', reduced && width === 320)
      await button('Убрать «missing»').tap()
      await counts([0,1,0,0,0,0,0,0], 1)
      assert.equal(await figure.getByText(/Неизвестные/).count(), 0)
      await button('Убрать «Пират Гончих»').tap()
      await counts([0,0,0,0,0,0,0,0], 0)

      await open('empty')
      await counts([0,0,0,0,0,0,0,0], 0)
      await measure('empty', reduced && width === 390)
      await button('Подбор карт').tap()
      await search.tap()
      await search.fill('о')
      const name = 'Мобильный бастион'
      const inspect = button('Посмотреть эффект «' + name + '»')
      await inspect.evaluate(el => el.scrollIntoView({ block: 'center' }))
      const before = await scrollY()
      assert.ok(before > 0)
      await measure('picker', !reduced && width === 390)
      await inspect.tap()
      const dialog = page.getByRole('dialog', { name })
      await dialog.getByText('Провокация. В конце вашего хода даёт 3 брони.').waitFor()
      await measure('effect', reduced)
      // Drag down inside the modal while the underlying list is scrolled.
      const session = await page.context().newCDPSession(page)
      for (const delta of [0, 30, 60, 90, 120]) {
        await session.send('Input.dispatchTouchEvent', {
          type: delta ? 'touchMove' : 'touchStart', touchPoints: [{ x: width / 2, y: height / 2 + delta }],
        })
      }
      // Hold before release so the next tap closes the dialog instead of braking a fling.
      await page.waitForTimeout(200)
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await session.detach()
      assert.equal(await scrollY(), before, 'dialog scroll must not move the list')
      await button('Закрыть просмотр').tap()
      await dialog.waitFor({ state: 'hidden' })
      assert.equal(await search.inputValue(), 'о')
      const after = await scrollY()
      assert.equal(after, before)
      await page.getByText('0 / 20').waitFor()
      const add = button('Добавить «' + name + '»')
      const remove = button('Убрать из подбора «' + name + '»')
      const counter = page.locator('.tabs .total')
      const copies = page.locator('.candidate').filter({ has: inspect }).locator('.copies b')
      assert.ok(await remove.isDisabled())
      for (const [control, n] of [[add, 1], [add, 2], [remove, 1]]) {
        await control.tap()
        await page.getByText(n + ' / 20', { exact: true }).waitFor()
        assert.equal(await copies.innerText(), String(n))
        assert.equal(await add.isDisabled(), n === 2)
        assert.equal(await scrollY(), before)
        const box = await counter.boundingBox()
        assert.ok(box.y >= 0 && box.y + box.height <= height)
      }
      await button('Состав').tap()
      await counts([0,0,0,0,0,0,0,1], 1)
      await open('browse')
      await button('Подбор карт').tap()
      await button('Посмотреть эффект «Кровавый след»').tap()
      await page.getByRole('dialog').getByText(/Если цель уже была ранена/).waitFor()
      await button('Закрыть просмотр').tap()
      assert.ok(await button('Добавить «Кровавый след»').isDisabled())
      assert.ok(await button('Убрать из подбора «Кровавый след»').isDisabled())
      await measure('browse')
      console.log(`${width}×${height} ${reducedMotion} passed, min ${minWidth}×${minHeight}, scroll ${before}→${after}`)
      await page.close()
    }
  }
}
