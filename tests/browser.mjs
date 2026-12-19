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
    assert.equal(
      await p.locator('#mode').textContent(),
      id === 'NoGL' ? 'Illustrated mode · 3D unavailable' : 'Walkable 3D',
    )
    await shot('title')
    await click('#enter')
    if (id !== 'NoGL') {
      assert(requests.some((path) => path.endsWith('/room/grey-street.webp')))
      const draws = Number(await p.locator('#walk').getAttribute('data-draws'))
      assert(draws > 0 && draws < 45)
      const size = await p.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .reduce((a, b) => a + b.encodedBodySize, 0),
      )
      console.log(id, 'Room', draws, 'calls', size, 'bytes')
      assert(size < 10000000)
    }
    const label = p.locator('#focusname')
    assert.equal(await label.textContent(), 'Crystal Beckham')
    await shot('arrival')
    // Select the dress, away from the marker on the arm.
    if (id === 'Desktop' || id === 'Phone') {
      if (mobile) await p.touchscreen.tap(143, 433)
      else await p.mouse.click(660, 419)
      await p.getByRole('heading', { name: 'Crystal Beckham' }).waitFor()
      await p.keyboard.press('Escape')
    }
    const choose = async (action, n) =>
      mobile
        ? click('.option[data-action="' + action + '"]')
        : p.keyboard.press(String(n))
    if (mobile) await click('#touchAct')
    else await p.keyboard.press('f')
    await p.getByRole('heading', { name: 'Crystal Beckham' }).waitFor()
    await shot('bedside')
    for (const [n, id] of [
      [1, 'needle'],
      [2, 'sling'],
      [3, 'temple'],
      [1, 'needle'],
    ]) {
      await choose('bed-' + id, n)
      await p.locator('.bed-shot').evaluate((img) => img.decode())
      if (id === 'temple') await shot('temple')
      await choose('bed', 1)
    }
    await p.getByText(/3 of 3 recorded/).waitFor()
    await choose('dresser', 4)
    assert.equal(await label.textContent(), 'Framed photograph')
    await shot('room')
    async function swipe(delta) {
      const cd = await p.context().newCDPSession(p)
      const x = width * 0.24,
        y = height * 0.43
      for (const [type, dx] of [
        ['touchStart', 0],
        ['touchMove', delta * 0.5],
        ['touchMove', delta],
        ['touchEnd', 0],
      ]) {
        await cd.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y }],
        })
      }
      await cd.detach()
    }
    if (id === 'NoGL') {
      await swipe(75)
      await p.getByText('Handwritten note', { exact: true }).waitFor()
      await swipe(-75)
      await p.getByText('Framed photograph', { exact: true }).waitFor()
    }
    if (id !== 'NoGL') {
      const aim = p.locator('#aim')
      const original = await aim.getAttribute('style')
      if (mobile) {
        const rect = await p.locator('#pad').boundingBox()
        const cd = await p.context().newCDPSession(p)
        await cd.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [
            { x: rect.x + rect.width * 0.5, y: rect.y + rect.height * 0.16 },
          ],
        })
        await p.waitForFunction(
          (o) => document.getElementById('aim').getAttribute('style') !== o,
          original,
        )
        await cd.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        })
        await p.keyboard.press('Home')
        // When looking right a fixed object must travel left on the screen.
        const marker = () => aim.evaluate((el) => parseFloat(el.style.left))
        const centre = await marker()
        await swipe(16)
        await p.waitForFunction(
          (x) => parseFloat(document.getElementById('aim').style.left) < x - 4,
          centre,
        )
        assert.equal(
          await p.locator('#focusname').textContent(),
          'Framed photograph',
        )
        await swipe(-16)
        await p.waitForFunction(
          (x) =>
            Math.abs(
              parseFloat(document.getElementById('aim').style.left) - x,
            ) < 2,
          centre,
        )
        await swipe((width > height ? 0.57 : 0.435) * Math.min(width, height))
        await p.getByText('Shared verandah', { exact: true }).first().waitFor()
        await shot('verandah')
      } else {
        await p.keyboard.down('w')
        await p.waitForFunction(
          (o) => document.getElementById('aim').getAttribute('style') !== o,
          original,
        )
        await p.keyboard.up('w')
        const moved = await aim.getAttribute('style')
        await p.mouse.move(380, 320)
        await p.mouse.down()
        await p.mouse.move(420, 318)
        await p.mouse.up()
        await p.waitForFunction(
          (o) => document.getElementById('aim').getAttribute('style') !== o,
          moved,
        )
      }
      await p.keyboard.press('Home')
      assert.equal(await aim.getAttribute('style'), original)
      if (id === 'Landscape') {
        // Simulate a slow GPU independently of the runner's frame rate.
        const widths = await p.evaluate(async () => {
          const scene = document.getElementById('walk')
          const original = window.requestAnimationFrame
          let now = performance.now()
          window.requestAnimationFrame = (fn) => original(() => fn((now += 80)))
          const tick = () => new Promise((resolve) => original(resolve))
          try {
            const width = scene.width
            window.dispatchEvent(
              new KeyboardEvent('keydown', { code: 'ArrowLeft' }),
            )
            for (let i = 0; i < 5; i++) await tick()
            const reduced = scene.width
            window.dispatchEvent(
              new KeyboardEvent('keyup', { code: 'ArrowLeft' }),
            )
            await tick()
            return [width, reduced, scene.width]
          } finally {
            window.requestAnimationFrame = original
          }
        })
        assert.deepEqual(widths, [width, width / 2, width])
        await p.keyboard.press('Home')
      }
    }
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
      await p.waitForSelector('#viewport canvas[data-draws]')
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
      await click(id === 'NoGL' ? '[aria-label="Look right"]' : '#touchwords')
      await click('#touchAct')
    } else {
      await p.keyboard.press('e')
      await p.keyboard.press('f')
    }
    await click('[data-action="casefile"].option')
    await p.getByRole('heading', { name: 'Crystal Beckham' }).waitFor()
    assert.equal(await p.locator('.case article').count(), 6)
    await p.reload()
    await click('#enter')
    await click('#tools [data-action="casefile"]')
    assert.equal(await p.locator('.case article').count(), 6)
    await p.keyboard.press('Escape')
    await click(mobile ? '#touchAct' : '#aim')
    await choose('bed-temple', 3)
    await choose('talk', 2)
    await p.getByText('Has anyone moved Crystal?', { exact: false }).waitFor()
    await choose('choose-bed', 3)
    await p.getByText(/photographer/).waitFor()
    await p.keyboard.press('Escape')
    if (id !== 'NoGL') {
      await click(
        mobile ? '#touchwords' : '[aria-label="Next point of interest"]',
      )
      assert.equal(await label.textContent(), 'Framed photograph')
    }
    const next = async () =>
      mobile
        ? click(id === 'NoGL' ? '[aria-label="Look right"]' : '#touchwords')
        : p.keyboard.press('e')
    const use = async () =>
      mobile ? click('#touchAct') : p.keyboard.press('f')
    if (id === 'NoGL') await next()
    await next()
    await next()
    for (const [name, shotName] of [
      ['Shared verandah', 'doors'],
      ['Verandah corner', 'front'],
      ['Back stairs', 'side'],
      ['Lane gate', 'stairs'],
    ]) {
      assert.equal(await label.textContent(), name)
      if (id === 'NoGL')
        await p.locator('#room').evaluate((img) => img.decode())
      await shot(shotName)
      await use()
    }
    await p.getByRole('heading', { name: 'The back stairs' }).waitFor()
    await p.locator('.exhibit').evaluate((img) => img.decode())
    await shot('discovery')
    await choose('talk', 1)
    await choose('choose-lane', 4)
    await p.getByText(/round to the lane/).waitFor()
    await p.keyboard.press('Escape')
    await next()
    assert.equal(await label.textContent(), 'Room 1A')
    await use()
    assert.equal(await label.textContent(), 'Framed photograph')
    await p.reload()
    await click('#enter')
    await click('#tools [data-action="casefile"]')
    assert.equal(await p.locator('.case article').count(), 7)
    await p.keyboard.press('Escape')
    await next()
    assert(!requests.some((r) => r.includes('/archive/') || !r.startsWith(url)))
    await click('#pause')
    await choose('verandah', 4)
    assert.equal(await label.textContent(), 'Verandah corner')
    await click('#pause')
    await choose('dresser', 4)
    assert.equal(await label.textContent(), 'Framed photograph')
    if (id === 'Phone') {
      await p.setViewportSize({ width: height, height: width })
      await p.waitForFunction(
        () =>
          document.getElementById('walk').width >
          document.getElementById('walk').height,
      )
      await p
        .locator('#walk')
        .evaluate((canvas) =>
          canvas
            .getContext('webgl2')
            .getExtension('WEBGL_lose_context')
            .loseContext(),
        )
      await p.waitForSelector('#room:visible')
      await click('[aria-label="Look right"]')
      await click('#touchAct')
      await p.getByRole('heading', { name: 'Handwritten note' }).waitFor()
      console.log('Phone rotation and loss of WebGL passed')
    }
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
