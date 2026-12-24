import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  for (const [id, width, height] of [
    ['NoGL', 360, 640],
    ['Landscape', 844, 390],
    ['Desktop', 1200, 675],
    ['Phone', 390, 844],
    ['iPad', 1024, 768],
  ]) {
    const touch = id !== 'Desktop'
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: Number(process.env.TEST_DPR ?? 1),
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    })
    page.setDefaultTimeout(Number(process.env.TEST_TIMEOUT_MS ?? 90000))
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    if (id === 'NoGL')
      await page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null
      })
    if (id === 'Desktop')
      await page.addInitScript(() => {
        const key = 'paradise-lodge.v2.save'
        if (!localStorage.getItem(key))
          localStorage.setItem(
            key,
            JSON.stringify({
              version: 1,
              current: 'scene2',
              completed: ['scene1'],
              evidence: [
                'frame',
                'note',
                'needle',
                'sling',
                'temple',
                'lighter',
                'sill',
                'hammer',
                'lane',
                'diary',
              ],
            }),
          )
      })
    const press = (s) => (touch ? page.tap(s) : page.click(s))
    const choose = (a) => press('#modal [data-action="' + a + '"]')
    const profile = process.env.PROFILE_CID && id !== 'NoGL'
    if (profile)
      await page.addInitScript(() => {
        window.measureWalk = () => {
          const canvas = document.querySelector('#walk')
          const times = []
          const observer = new MutationObserver(() =>
            times.push(performance.now()),
          )
          observer.observe(canvas, {
            attributes: true,
            attributeFilter: ['data-position'],
          })
          window.finishWalk = () => {
            observer.disconnect()
            const dt = times
              .slice(1)
              .map((t, i) => t - times[i])
              .sort((a, b) => a - b)
            return {
              size: [canvas.width, canvas.height],
              updates: times.length,
              median: Math.round(dt[Math.floor(dt.length * 0.5)]),
              p95: Math.round(dt[Math.floor(dt.length * 0.95)]),
            }
          }
        }
      })
    const next = async () => {
      if (profile) await page.evaluate(() => window.measureWalk())
      if (touch) await press('#touchwords')
      else await page.keyboard.press('e')
      if (id !== 'NoGL') await page.waitForSelector('#walk[data-moving=false]')
      if (profile)
        console.log(
          id,
          await page.locator('#focusname').textContent(),
          'camera updates (ms)',
          await page.evaluate(() => window.finishWalk()),
        )
      if (process.env.SHOTS)
        await shot(
          'arrival-' + (await page.locator('#focusname').textContent()),
        )
      if (touch) await press('#touchAct')
      else await page.keyboard.press('f')
      await page.waitForSelector('#modal')
    }
    const modal = () => page.locator('#modal').textContent()
    const shot = async (name) => {
      if (process.env.SHOTS)
        await page.screenshot({
          path: process.env.SHOTS + '/' + id + '-' + name + '.jpg',
          quality: 92,
        })
    }
    if (id === 'Desktop') {
      await page.goto(server.resolvedUrls.local[0])
      await press('#station')
      await page.waitForURL('**/?chapter=2')
    } else await page.goto(server.resolvedUrls.local[0] + '?chapter=2')
    await press('#enter')
    console.log(
      id,
      await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .reduce((n, r) => n + r.encodedBodySize, 0),
      ),
      'bytes',
    )
    await shot('office')
    await next()
    await choose('submit')
    assert.match(await modal(), /day or two/)
    await choose('dismiss')
    await next()
    await shot('terminal')
    assert(await page.isDisabled('[data-action=query-mark]'))
    assert(await page.isDisabled('[data-action=query-victor]'))
    if (touch) await choose('query-crystal')
    else {
      await page.fill('#lookup', 'Mark')
      await page.keyboard.press('Enter')
      assert.match(await modal(), /No matching/)
      await page.fill('#lookup', 'Beckham')
      await page.keyboard.press('Enter')
    }
    await choose('file-crystal')
    await next()
    await choose('pour')
    assert.match(await modal(), /Victor Rakov/)
    await shot('joey')
    if (id === 'NoGL' || id === 'Desktop') {
      await choose('dismiss')
      await page.reload()
      await press('#enter')
      await next()
    } else await choose('report')
    await choose('prints')
    await next()
    await choose('query-victor')
    await shot('victor')
    await choose('file-victor')
    await next()
    await choose('venues')
    await next()
    await choose('rosie')
    assert.doesNotMatch(await modal(), /Espy|bouncer|the door/i)
    await choose('identify')
    assert.doesNotMatch(await modal(), /Espy|bouncer|the door/i)
    await choose('dismiss')
    await next()
    await shot('mark')
    await choose('grief')
    await choose('lunch')
    assert.match(await modal(), /work the door at the Espy/i)
    assert.equal(await page.locator('[data-action=statement]').count(), 0)
    await choose('whereabouts')
    assert.match(await modal(), /accident/)
    await shot('question')
    await choose('accident')
    assert.match(await modal(), /Where was she going/)
    await choose('destination')
    assert.match(await modal(), /I don’t know. She wouldn’t tell me/)
    await shot('destination')
    await choose('statement')
    await next()
    await choose('query-mark')
    assert.match(await modal(), /no criminal record/i)
    await choose('file-mark')
    await press('[data-action=casefile]:visible')
    assert.match(await modal(), /3 of 3 terminal/)
    assert.match(await modal(), /Check with the bar staff/)
    assert.match(await modal(), /She never told him where/)
    await choose('dismiss')
    await next()
    await choose('finish')
    assert.match(await modal(), /End of Chapter Two/)
    const save = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('paradise-lodge.v2.save')),
    )
    if (id === 'Desktop') {
      assert.equal(save.current, 'scene3')
      assert(save.evidence.includes('hammer'))
    } else assert.equal(save, null)
    if (id === 'Phone' || id === 'NoGL') {
      await page.goto(
        server.resolvedUrls.local[0] + '?chapter=2&preview=interview',
      )
      await press('#enter')
      if (id !== 'NoGL') await page.waitForSelector('#walk[data-moving=false]')
      assert.equal(await page.locator('#focusname').textContent(), 'Mark')
      await shot('interview')
      await press('#touchAct')
      for (const choice of [
        'grief',
        'lunch',
        'whereabouts',
        'accident',
        'destination',
      ])
        await choose(choice)
      await choose('statement')
      assert.equal(
        await page.evaluate(() =>
          localStorage.getItem('paradise-lodge.v2.save'),
        ),
        null,
      )
    }
    await page.close()
    console.log(id, 'completed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
