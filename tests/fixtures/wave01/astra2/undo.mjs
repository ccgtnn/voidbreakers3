import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

export async function checkUndo(browser, url, capture) {
  for (const [width,height] of [[320,568],[390,844]]) {
    const page = await browser.newPage({ viewport: { width,height }, isMobile: true, hasTouch: true })
    page.setDefaultTimeout(4000)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    const button = name => page.getByRole('button', { name, exact: true })
    const undo = button('Отменить последнюю правку')
    const state = () => page.evaluate(() => ({
      names: [...document.querySelectorAll('.row strong')].map(el => el.textContent),
      copies: [...document.querySelectorAll('.row b')].map(el => el.textContent),
      total: document.querySelector('.total').textContent,
      curve: document.querySelector('figure').textContent,
      validity: document.querySelector('[role=status]').textContent,
    }))
    async function measure(save = false) {
      const sizes = await page.evaluate(() => {
        const controls = [...document.querySelectorAll('button,input')].filter(el => el.offsetWidth)
        const rects = controls.map(el => el.getBoundingClientRect())
        return {
          width: document.documentElement.scrollWidth,
          min: [Math.min(...rects.map(r => r.width)), Math.min(...rects.map(r => r.height))],
          overlaps: rects.some((a,i) => rects.slice(i+1).some(b =>
            a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom)),
          clipped: controls.some(el => el.scrollWidth > el.clientWidth + 1),
          tabHeight: document.querySelector('.tabs').offsetHeight,
        }
      })
      assert.equal(sizes.width, width)
      assert.ok(sizes.min.every(n => n >= 44))
      assert.ok(!sizes.overlaps && !sizes.clipped && sizes.tabHeight <= 60, JSON.stringify(sizes))
      assert.deepEqual(errors, [])
      if (save && capture) {
        await page.waitForFunction(() => [...document.images].every(img => !img.offsetWidth ||
          img.getBoundingClientRect().top >= innerHeight || img.naturalWidth))
        const path = fileURLToPath(new URL('./undo-' + width + '.jpg', import.meta.url))
        await page.screenshot({ path, quality: 87, animations: 'disabled' })
      }
    }
    await page.goto(url + '?editor&full')
    await undo.waitFor()
    assert.ok(await undo.isDisabled())
    const original = await state()
    const remove = button('Убрать «Кровавый след»')
    await remove.tap()
    await remove.tap()
    await page.getByText('18 / 20').waitFor()
    const removed = await state()
    assert.ok(!removed.names.includes('Кровавый след'))
    assert.notEqual(removed.curve, original.curve)
    await measure(width === 320)
    await undo.tap()
    await page.getByText('19 / 20').waitFor()
    const restored = await state()
    assert.deepEqual(restored.names, original.names)
    assert.equal(restored.copies[0], '1')
    assert.ok(await undo.isDisabled())
    await button('Подбор карт').tap()
    await page.getByRole('searchbox').fill('кровавый')
    const add = button('Добавить «Кровавый след»')
    await add.tap()
    await page.getByText('20 / 20').waitFor()
    assert.deepEqual(await state(), original)
    await add.tap({ force: true }) // blocked, last successful edit must survive
    await measure(width === 390)
    await undo.tap()
    assert.deepEqual(await state(), restored)
    assert.equal(await page.getByRole('searchbox').inputValue(), 'кровавый')
    assert.ok(await undo.isDisabled())
    await page.goto(url + '?editor&browse')
    await page.getByText(/Только обзор/).first().waitFor()
    assert.equal(await undo.count(), 0)
    console.log(width + '×' + height + ' undo OK, targets ≥44 px, no overlap or overflow')
    await page.close()
  }
}
