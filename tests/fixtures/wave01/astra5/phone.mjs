import assert from 'node:assert/strict'

export async function checkPhone({ page, sites, advance, action, audit, width, reducedMotion }) {
  const kiln = sites.first(), dock = sites.last()
  const reset = patch => page.evaluate(data => window.fixture.reset(data), patch)
  const inspect = async (stored, reserved, free, stock) => {
    await audit()
    assert.deepEqual(await page.locator('.places span').allInnerTexts(),
      ['Занято ' + stored, 'Резерв ' + reserved, 'Свободно ' + free])
    assert.deepEqual(await page.locator('.stock dd').allInnerTexts(), stock.map(String))
    const parts = await page.locator('.scale i').evaluateAll(bars =>
      bars.map(bar => bar.getBoundingClientRect().width / bar.parentElement.getBoundingClientRect().width))
    const capacity = stored + reserved + free
    assert.ok(Math.abs(parts[0] - stored / capacity) < .001)
    assert.ok(Math.abs(parts[1] - reserved / capacity) < .001)
  }
  const capture = async (name, motion) => {
    if (!process.env.CAPTURE || reducedMotion !== motion) return
    await page.waitForTimeout(350)
    await page.screenshot({ path: 'tests/fixtures/wave01/astra5/' + name + '.jpg',
      type: 'jpeg', quality: 90, fullPage: true, scale: 'css' })
  }
  await reset({})
  const transition = await kiln.getByRole('button').evaluate(el => getComputedStyle(el).transitionDuration)
  assert.equal(transition === '0s', reducedMotion === 'reduce')
  await inspect(6, 0, 2, [6, 0, 0])
  assert.match(await kiln.innerText(), /Есть 6 · нужно 2/)
  assert.match(await dock.innerText(), /Есть 0 · нужно 1/)
  assert.equal(await dock.locator('.short b').innerText(), 'Слиток ×1')
  if (width === 320) await capture('320-shortage', 'no-preference')

  // Repeat the physical tap, without following the button after the state change.
  const tapTwice = async button => {
    await button.scrollIntoViewIfNeeded()
    const box = await button.boundingBox()
    const tap = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await tap()
    await tap()
    return box
  }
  await reset({ stock: { scrap: 4, ingot: 1 } })
  for (const site of [kiln, dock]) {
    const start = await tapTwice(site.getByRole('button', { name: 'Запустить' }))
    if (site === kiln) await inspect(3, 2, 3, [2, 1, 0])
    else await inspect(4, 2, 2, [4, 0, 0])
    const cancel = await tapTwice(site.getByRole('button', { name: 'Отменить' }))
    assert.ok(cancel.x + cancel.width < start.x, 'start and cancel targets must not overlap')
    await inspect(5, 0, 3, [4, 1, 0])
    assert.equal(await page.locator('progress').count(), 0)
  }

  await reset({ capacity: 3, stock: { scrap: 2, ingot: 1 } })
  await inspect(3, 0, 0, [2, 1, 0])
  assert.ok(await dock.getByRole('button', { name: 'Нет места' }).isDisabled())
  assert.equal(await dock.locator('.short').innerText(), 'Нет места для результата')
  await kiln.getByRole('button').tap()
  await inspect(1, 2, 0, [0, 1, 0])
  if (width === 390) await capture('390-full', 'reduce')
  await advance(60)
  await inspect(2, 0, 1, [0, 2, 0])
  assert.ok(await dock.getByRole('button', { name: 'Запустить' }).isEnabled())

  await reset({ stock: { scrap: 4, ingot: 1 } })
  await dock.getByRole('button').tap()
  await kiln.getByRole('button').tap()
  await advance(32)
  await inspect(2, 4, 2, [2, 0, 0])
  assert.deepEqual(await page.locator('.held').allInnerTexts(), ['Резерв 2', 'Резерв 2'])
  assert.deepEqual(await page.locator('.refund b').allInnerTexts(), ['Лом ×2', 'Слиток ×1'])
  assert.deepEqual(await page.locator('.output b').allInnerTexts(), ['Слиток ×1', 'Обшивка ×1'])
  assert.equal(await page.locator('.short').count(), 0)
  if (width === 390) await capture('390', 'no-preference')
  await action('Пауза')
  await advance(1000)
  assert.deepEqual(await page.locator('progress').evaluateAll(ps => ps.map(p => p.value)), [32, 32])
  await inspect(2, 4, 2, [2, 0, 0])
  if (width === 320) await capture('320', 'reduce')
  await kiln.getByRole('button', { name: 'Отменить' }).tap()
  await inspect(4, 2, 2, [4, 0, 0])
  assert.match(await page.getByRole('status').innerText(), /Плавильня · Сырьё возвращено/)
  assert.ok(await kiln.getByRole('button').isDisabled())
  await action('Продолжить')
  await advance(48)
  await advance(1000)
  await inspect(6, 0, 2, [4, 0, 1])
  assert.match(await page.getByRole('status').innerText(), /Обшивка/)
  assert.equal(await dock.locator('.short b').innerText(), 'Слиток ×1')
}
