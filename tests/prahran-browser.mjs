import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
const base = server.resolvedUrls.local[0],
  errors = []
try {
  for (const [id, width, height] of [
    ['Phone', 390, 844],
    ['Desktop', 1200, 675],
    ['Landscape', 844, 390],
    ['iPad', 1024, 768],
    ['NoGL', 360, 640],
  ]) {
    const touch = id !== 'Desktop',
      fallback = id === 'NoGL'
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
      deviceScaleFactor: Number(process.env.TEST_DPR ?? 1),
    })
    page.setDefaultTimeout(Number(process.env.TEST_TIMEOUT_MS ?? 150000))
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await page.addInitScript(
      ({ id, fallback }) => {
        if (fallback) HTMLCanvasElement.prototype.getContext = () => null
        if (id === 'Desktop' && !localStorage.getItem('paradise-lodge.v2.save'))
          localStorage.setItem(
            'paradise-lodge.v2.save',
            JSON.stringify({
              version: 1,
              completed: ['scene1', 'scene2'],
              current: 'scene3',
              evidence: ['diary', 'hammer', 'cid.statement', 'cid.victor'],
            }),
          )
      },
      { id, fallback },
    )
    const save = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('paradise-lodge.v2.save')),
      )
    const press = (s) => (touch ? page.tap(s) : page.click(s))
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({
          path: process.env.SHOTS + '/' + id + '-' + name + '.jpg',
          quality: 91,
        })
    }
    const act = () => (touch ? press('#touchAct') : page.keyboard.press('f'))
    if (!touch) {
      await page.goto(base)
      await page.waitForSelector('#prahran')
      await page.focus('#prahran')
      await page.keyboard.press('Enter')
      await page.waitForURL('**/?chapter=3')
    } else await page.goto(base + '?chapter=3')
    await page.waitForSelector('#enter')
    assert.equal(await page.locator('#walk').count(), fallback ? 0 : 1)
    await shot('title')
    await press('#enter')
    if (!fallback) {
      console.log(
        id,
        await page.evaluate(() =>
          performance
            .getEntriesByType('resource')
            .reduce((n, r) => n + r.transferSize, 0),
        ),
        'bytes',
      )
      await shot('street')
      if (!touch) {
        await page.keyboard.press('w')
        await page.waitForFunction(
          () =>
            document.querySelector('#walk').dataset.position !== '0.550,7.100',
        )
        await page.keyboard.press('e')
      } else await act()
      await page.waitForSelector('#walk[data-moving=true]')
      await act()
      await page.waitForSelector('#walk[data-moving=false]')
    }
    await press('#tools [data-action=casefile]')
    assert.match(await page.textContent('.case'), /Mark confirms Tuesday/)
    await press('#modal [data-action=dismiss]')
    if (fallback) {
      for (let i = 0; i < 4; i++) await act()
    } else await act()
    await page.waitForSelector('.empty-lane')
    if (id === 'Phone') {
      await press('#pause')
      await page.waitForTimeout(2100)
      assert.match(await page.textContent('#modal'), /Paused/)
      await press('#modal [data-action=dismiss]')
    }
    await page.waitForSelector('#lane-radio:visible')
    assert.match(await page.textContent('#lane-radio'), /stop looking/)
    assert.equal(await page.isVisible('#modal'), false)
    await shot('radio')
    assert.match(await page.textContent('#focusname'), /down and right/)
    if (!touch) {
      await press('#pause')
      await press('#modal [data-action=dismiss]')
      await page.mouse.move(740, 430)
      await page.mouse.down()
      await page.mouse.move(312, 263, { steps: 6 })
      await page.mouse.up()
    } else {
      await act()
    }
    await page.waitForSelector('#modal.custody-call:visible')
    assert.match(await page.textContent('#modal'), /landed at my feet/)
    assert.match(
      await page.textContent('[data-action=praise]'),
      /Good work, Joey/,
    )
    assert.equal(await page.isVisible('#lane-radio'), false)
    if (fallback) await page.locator('#room').evaluate((el) => el.decode())
    await shot('custody')
    if (!touch) {
      // Click Joey himself above the card. Pause mid-zoom, then resume.
      await page.mouse.click(550, 192)
      await page.waitForSelector('body.push-in')
      await page.keyboard.press('Escape')
      assert.match(await page.textContent('#modal'), /Paused/)
      await press('#modal [data-action=dismiss]')
    } else if (id === 'Landscape') await page.keyboard.press('1')
    else await press('[data-action=praise]')
    await page.waitForSelector('body.joey-close:not(.push-in)')
    if (fallback) {
      await page.locator('#room').evaluate((el) => el.decode())
      assert.match(await page.getAttribute('#room', 'src'), /smile.webp/)
    }
    await shot('smile')
    await press('#tools [data-action=casefile]')
    assert.match(await page.textContent('.case'), /Moretti caught Rakov/)
    await press('#modal [data-action=dismiss]')
    if (!touch) assert.equal((await save()).current, 'scene3')
    if (touch) await press('#touchwords')
    else await act()
    await page.waitForURL('**/?chapter=3&scene=interview')
    const choose = (action) => press('#exchange [data-action="' + action + '"]')
    await page.waitForSelector('#exchange')
    assert.match(await page.textContent('#exchange'), /young bloke/)
    assert.equal(await page.getAttribute('#room', 'src'), '/cid/victor.webp')
    await shot('interview')
    if (!touch) assert.equal((await save()).current, 'scene4')
    else assert.equal(await save(), null)
    await choose('show-hammer')
    await page.waitForSelector(fallback ? '#still-photo' : '#evidence-table')
    if (process.env.SHOTS) await page.waitForTimeout(500)
    await shot('hammer')
    await choose('ask-hammer')
    await choose('show-temple')
    await choose('ask-temple')
    await shot('choice')
    assert.match(await page.textContent('#exchange'), /What do you mean/)
    await choose('ask-arrival')
    await choose('ask-search')
    assert.match(await page.textContent('#exchange'), /Her diary/)
    await choose('ask-who')
    assert.match(await page.textContent('#exchange'), /Prime Minister/)
    await shot('pressure')
    await choose('ask-pressure')
    await shot('pile')
    if (!touch) {
      await page.keyboard.press('4')
      await page.keyboard.press('f')
      await page.waitForSelector('[data-photo=frame]', { state: 'detached' })
      await page.reload()
      await page.waitForSelector('.pile')
      assert.equal(await page.locator('[data-pick]').count(), 4)
    } else {
      await press('[data-pick=frame]')
      const frame = '[data-photo=frame]:not([inert])'
      if (id === 'Phone' || id === 'Landscape') {
        const { x, y, width, height } = await page.locator(frame).boundingBox()
        const cd = await page.context().newCDPSession(page)
        async function swipe(fraction, cancel = false) {
          for (const [type, dx] of [
            ['touchStart', 0],
            ['touchMove', fraction * 0.4],
            ['touchMove', fraction * 0.85],
            ['touchMove', fraction],
            [cancel ? 'touchCancel' : 'touchEnd', null],
          ]) {
            // Release at rest. A one-frame fling can suppress the next tap
            // in Chromium even when the print has already turned.
            if (type === 'touchEnd') await page.waitForTimeout(160)
            await cd.send('Input.dispatchTouchEvent', {
              type,
              touchPoints:
                dx === null
                  ? []
                  : [{ x: x + width * (0.5 + dx), y: y + height * 0.5 }],
            })
          }
        }
        await swipe(0.3, true)
        await swipe(0.09)
        assert.equal(await page.locator('[data-pick]').count(), 5)
        const diary = page.locator('[data-pick=diary]')
        const before = await diary.boundingBox()
        await swipe(id === 'Phone' ? -0.32 : 0.32)
        await page.waitForSelector('[data-photo=frame]', { state: 'detached' })
        assert.equal(await page.locator('[data-pick]').count(), 4)
        assert.equal((await diary.boundingBox()).x, before.x)
        await cd.detach()
      } else await press(frame)
    }
    await press('#tools [data-action=casefile]')
    assert.doesNotMatch(await page.textContent('.case'), /Stewart/)
    await press('#modal [data-action=dismiss]')
    for (const key of ['sill', 'sling', 'needle', 'diary']) {
      await page.waitForSelector('[data-photo=' + key + ']:not([inert])')
      assert.doesNotMatch(
        await page.textContent('#exchange'),
        /Stewart|snitched/,
      )
      if (key === 'diary') await shot('diary')
      await press('[data-photo=' + key + ']')
    }
    await page.waitForSelector('[data-action=ask-name]')
    assert.match(await page.textContent('#exchange'), /snitched/)
    assert.equal(
      await page.getAttribute('#room', 'src'),
      '/cid/victor-admission.webp',
    )
    await choose('ask-name')
    assert.match(await page.textContent('#exchange'), /Ken Stewart/)
    await shot('stewart')
    await choose('ask-blackmail')
    assert.match(await page.textContent('#exchange'), /blackmailing/)
    await press('#tools [data-action=casefile]')
    assert.match(await page.textContent('.case'), /Kenneth Stewart/)
    await press('#modal [data-action=dismiss]')
    await choose('ask-filed')
    if (!touch) {
      await page.reload()
      await page.waitForSelector('[data-action=pub]')
      assert.equal((await save()).current, 'scene4')
    }
    assert.match(await page.textContent('#exchange'), /pull the car around/)
    await page.locator('#room').evaluate((el) => el.decode())
    await shot('joey')
    await choose('pub')
    await page.waitForSelector('#exchange p:visible')
    assert.match(await page.innerText('#exchange'), /nice day for the pub/)
    await page.getByText('End of Chapter Three').waitFor()
    assert.match(await page.textContent('#modal'), /Mahoney’s/)
    if (!touch) {
      const data = await save()
      assert.deepEqual(data.completed, ['scene1', 'scene2', 'scene3', 'scene4'])
      assert.equal(data.current, 'scene5')
      assert.deepEqual(data.evidence.slice(0, 5), [
        'diary',
        'hammer',
        'cid.statement',
        'cid.victor',
        'prahran.custody',
      ])
      assert(data.evidence.includes('interview.name'))
      await page.goto(base + '?chapter=3')
      await page.waitForSelector('#enter')
      assert.match(await page.textContent('#mode'), /Replay/)
      assert.deepEqual(await save(), data)
    } else assert.equal(await save(), null)
    console.log(id, 'completed')
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
