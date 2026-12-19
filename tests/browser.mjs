import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = server.resolvedUrls.local[0]
const errors = []
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  for (const [id, width, height] of [
    ['Desktop', 1440, 810],
    ['Phone', 390, 844],
    ['Landscape', 844, 390],
    ['iPad', 1024, 768],
    ['NoGL', 360, 640],
  ]) {
    const mobile = id !== 'Desktop'
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
    })
    const requests = []
    p.setDefaultTimeout(10000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error' && id !== 'NoGL') {
        errors.push(m.text())
        console.error(m.text().slice(0, 400))
      }
    })
    p.on('response', (r) => {
      if (!r.ok() && r.status() !== 304) errors.push(r.url())
      requests.push(r.url())
    })
    if (id === 'NoGL')
      await p.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null
      })
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({
          path: process.env.SHOTS + '/' + name + '-' + id + '.jpg',
          quality: 94,
        })
    }
    const click = async (selector) =>
      mobile ? p.tap(selector) : p.click(selector)
    await p.goto(url)
    await p.waitForSelector('#enter')
    assert(!requests.some((r) => r.includes('inspect-')))
    await click('#enter')
    await shot('room')
    if (mobile) await click('#touchAct')
    else await p.keyboard.press('f')
    const canvas = p.locator('#viewport canvas')
    if (id === 'NoGL') {
      await p.waitForFunction(() =>
        performance
          .getEntriesByType('resource')
          .some((e) => e.name.includes('inspect-')),
      )
      await p.waitForSelector('#viewport[data-fallback] img:visible')
    } else {
      await p.waitForSelector('canvas[data-draws]')
      const draws = Number(await canvas.getAttribute('data-draws'))
      console.log(
        id,
        draws,
        'draws',
        await canvas.getAttribute('data-triangles'),
        'triangles',
      )
      assert(draws > 0 && draws < 12)
      await shot('inspect')
      const start = await canvas.screenshot()
      if (mobile) {
        const { x, y, width: w, height: h } = await canvas.boundingBox()
        const c = await p.context().newCDPSession(p)
        for (const [type, pos] of [
          ['touchStart', 0.23],
          ['touchMove', 0.48],
          ['touchMove', 0.75],
          ['touchEnd', 0],
        ]) {
          await c.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: pos ? [{ x: x + w * pos, y: y + h * 0.5 }] : [],
          })
        }
      } else {
        await p.keyboard.press('ArrowRight')
        assert(!start.equals(await canvas.screenshot()))
        const { x, y, width: w, height: h } = await canvas.boundingBox()
        await p.mouse.move(x + w * 0.15, y + h * 0.5)
        await p.mouse.down()
        await p.mouse.move(x + w * 0.15 + 250, y + h * 0.5, { steps: 5 })
        await p.mouse.up()
      }
      assert(!start.equals(await canvas.screenshot()))
      await shot('back')
    }
    await click('.option')
    await p.waitForSelector('.interview')
    await click('.option')
    await p.getByText(/from here, I can see/i).waitFor()
    await click('.option')
    if (mobile) {
      await click('[aria-label="Look right"]')
      await click('#touchAct')
    } else {
      await p.keyboard.press('ArrowRight')
      await p.keyboard.press('f')
    }
    await click('[data-action="casefile"].option')
    await p.getByText('Crystal Beckham').waitFor()
    assert.equal(await p.locator('.case article').count(), 3)
    await p.reload()
    await click('#enter')
    await click('#tools [data-action="casefile"]')
    assert.equal(await p.locator('.case article').count(), 3)
    await p.keyboard.press('Escape')
    assert(!requests.some((r) => r.includes('/archive/') || !r.startsWith(url)))
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
