import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

export async function checkPicker(browser, url, capture) {
  for (const [width,height] of [[320,568],[390,844]]) {
    const page = await browser.newPage({ viewport: { width,height }, isMobile: true, hasTouch: true })
    page.setDefaultTimeout(4000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const button = name => page.getByRole('button', { name, exact: true })
    const search = page.getByRole('searchbox')
    const undo = button('Отменить последнюю правку')
    const add = button('Добавить «Кровавый след»')
    const remove = button('Убрать из подбора «Кровавый след»')
    const available = button('Можно добавить')
    const owned = button('В наличии')
    async function open(mode) {
      await page.goto(url + '?editor&' + mode)
      await button('Подбор карт').tap()
    }
    async function measure(frame) {
      const layout = await page.evaluate(() => {
        const controls = [...document.querySelectorAll('.editor button,.editor input,.total')].filter(el => el.offsetWidth)
        const boxes = controls.map(el => el.getBoundingClientRect())
        return {
          width: document.documentElement.scrollWidth,
          clipped: controls.some(el => el.scrollWidth > el.clientWidth + 1),
          tooSmall: controls.some(el => el.matches('button,input') && (el.offsetWidth < 44 || el.offsetHeight < 44)),
          overlaps: boxes.some((a,i) => boxes.slice(i+1).some(b =>
            a.x < b.right && b.x < a.right && a.top < b.bottom && b.top < a.bottom)),
        }
      })
      assert.deepEqual(layout, { width, clipped: false, tooSmall: false, overlaps: false })
      assert.deepEqual(errors, [])
      if (capture && frame) {
        await page.waitForFunction(() => [...document.images].every(img => !img.offsetWidth ||
          img.getBoundingClientRect().top >= innerHeight || img.naturalWidth))
        const path = fileURLToPath(new URL('./picker-' + frame + '-' + width + '.jpg', import.meta.url))
        await page.screenshot({ path, quality: 87, animations: 'disabled' })
      }
    }
    await open('empty')
    await search.fill('Бронепехотинец')
    await page.getByText('В наличии 0 · В колоде 0').waitFor()
    await owned.tap()
    await page.getByText(/По вашему запросу/).waitFor()
    await search.fill('кровавый')
    await available.tap()
    await button('Посмотреть эффект «Кровавый след»').tap()
    await button('Закрыть просмотр').tap()
    await add.tap()
    await page.getByText('В наличии 2 · В колоде 1').waitFor()
    await measure('available')
    await add.tap()
    assert.equal(await add.count(), 0)
    await undo.tap()
    assert.equal(await search.inputValue(), 'кровавый')
    await page.getByText('В наличии 2 · В колоде 1').waitFor()
    await add.tap()
    await owned.tap()
    assert.ok(await add.isDisabled())
    await page.getByText(/Лимит копий исчерпан/).waitFor()
    await remove.tap()
    assert.ok(await add.isEnabled())

    await open('full')
    await available.tap()
    await page.getByText(/Колода заполнена/).waitFor()
    await measure(width === 320 ? 'full' : '')
    await button('К составу').tap()
    await button('Убрать «Кровавый след»').tap()
    await button('Подбор карт').tap()
    assert.ok(await add.isEnabled())
    await undo.tap()
    await button('К составу').waitFor()

    await open('empty&inventory')
    const inventory = page.getByLabel('Тестовая выдача')
    await owned.tap()
    await inventory.selectOption({ label: 'Пусто' })
    await page.getByText('Нет карт в наличии.').waitFor()
    await inventory.selectOption({ label: 'Одна копия' })
    await add.tap()
    await page.getByText('В наличии 1 · В колоде 1').waitFor()
    await available.tap()
    await page.getByText(/Сейчас нет карт/).waitFor()
    await inventory.selectOption({ label: 'Обзор' })
    assert.equal(await available.count(), 0)
    assert.equal(await owned.count(), 0)
    assert.equal(await page.locator('.stock').count(), 0)
    assert.ok(await add.isDisabled() && await remove.isDisabled())
    await inventory.selectOption({ label: 'Одна копия' })
    assert.equal(await button('Все').getAttribute('aria-pressed'), 'true')
    assert.ok(await undo.isDisabled())
    assert.deepEqual(errors, [])
    console.log(width + '×' + height + ' picker OK, controls ≥44 px, no overlap or overflow')
    await page.close()
  }
}
