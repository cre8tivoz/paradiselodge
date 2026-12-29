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
      reducedMotion:
        touch && id !== 'Phone' && id !== 'NoGL' ? 'reduce' : 'no-preference',
      deviceScaleFactor: Number(process.env.TEST_DPR ?? 1),
    })
    page.setDefaultTimeout(Number(process.env.TEST_TIMEOUT_MS ?? 150000))
    page.on('console', (m) => {
      if (!fallback && m.type() === 'error') errors.push(m.text().slice(0, 160))
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const press = (s) => (touch ? page.tap(s) : page.click(s))
    const choose = (action) => press('[data-action=' + action + ']:visible')
    const shot = async (name) => {
      if (process.env.SHOTS) {
        await page.evaluate(() =>
          Promise.all(
            [...document.querySelectorAll('#modal img.backdrop')].map((i) =>
              i.decode(),
            ),
          ),
        )
        await page.screenshot({
          path: process.env.SHOTS + '/' + id + '-' + name + '.jpg',
          quality: 88,
        })
      }
    }
    const act = () => (touch ? press('#touchAct') : page.keyboard.press('f'))
    const save = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('paradise-lodge.v2.save')),
      )
    if (fallback)
      await page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null
      })
    if (!touch) {
      await page.addInitScript(() => {
        if (!localStorage.getItem('paradise-lodge.v2.save'))
          localStorage.setItem(
            'paradise-lodge.v2.save',
            JSON.stringify({
              version: 1,
              current: 'scene4',
              completed: ['scene1', 'scene2', 'scene3'],
              evidence: [
                'diary',
                'hammer',
                'cid.statement',
                ...[
                  'hammer',
                  'temple',
                  'arrival',
                  'search',
                  'who',
                  'pressure',
                  'sill',
                  'sling',
                  'needle',
                  'frame',
                  'diary',
                  'name',
                  'blackmail',
                  'filed',
                ].map((x) => 'interview.' + x),
              ],
            }),
          )
      })
      await page.goto(base + '?chapter=3&scene=interview')
      await choose('pub')
      await choose('mahoneys')
      await page.waitForURL('**/?chapter=4')
      assert.equal((await save()).current, 'scene5')
    } else
      await page.goto(
        base + (id === 'iPad' ? '?chapter=4&scene=fight' : '?chapter=4'),
      )
    await page.waitForSelector('#enter')
    assert.equal(await page.locator('#walk').count(), fallback ? 0 : 1)
    assert(await page.isHidden('#prologue'))
    await shot('title')
    await press('#enter')
    console.log(
      id,
      await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .reduce((n, r) => n + r.transferSize, 0),
      ),
      'bytes',
    )
    const move = async (key, until) => {
      // Exercise actual pointer capture on the stick, not the approach button.
      if (touch) {
        const r = await page.locator('#pad').boundingBox()
        const x = r.x + r.width / 2,
          y = r.y + r.height / 2
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y }],
        })
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [
            { x: x + (key === 'd' ? 34 : 0), y: y - (key === 'w' ? 34 : 0) },
          ],
        })
        try {
          await until()
        } finally {
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
          })
          await cdp.detach()
        }
      } else {
        await page.keyboard.down(key)
        try {
          await until()
        } finally {
          await page.keyboard.up(key)
        }
      }
    }
    if (!fallback) {
      assert.equal(
        await page.getAttribute('#walk', 'data-position'),
        '-0.250,5.920',
      )
      assert.equal(
        await page.innerText('#verb').then((t) => t.toLowerCase()),
        'approach',
      )
      assert(await page.locator('#exchange').isHidden())
    }
    await shot('door')
    if (id === 'Phone') {
      await move('w', () =>
        page.waitForFunction(
          () =>
            Number(
              document.querySelector('#walk').dataset.position.split(',')[1],
            ) < 2.9,
          null,
          { timeout: Number(process.env.TEST_TIMEOUT_MS ?? 30000) },
        ),
      )
      await shot('inside')
    }
    const walk = async () => {
      if (!fallback) {
        await act()
        await page.waitForSelector('#walk[data-moving=false]')
        assert(+(await page.getAttribute('#walk', 'data-draws')) < 48)
      }
    }
    if (!touch) {
      await page.keyboard.press('w')
      await page.waitForFunction(
        () =>
          document.querySelector('#walk').dataset.position !== '-0.250,5.920',
      )
      await act()
      await page.waitForSelector('#walk[data-moving=true]')
      await page.keyboard.press('Escape')
      await choose('dismiss')
      await page.waitForSelector('#walk[data-moving=false]')
    }
    await walk()
    await shot('ken')
    await act()
    await page.waitForSelector(fallback ? '.ken' : '#exchange:visible')
    const dialogue = fallback ? '.ken .dialogue' : '#exchange'
    const current = () => page.innerText(dialogue)
    await page.waitForFunction(
      (selector) =>
        document.querySelector(selector).innerText.includes('I’m here about'),
      dialogue,
    )
    assert.match(await current(), /I’m here about Crystal Beckham’s death/)
    await page.waitForSelector(dialogue + ' [data-reply]:visible')
    assert.match(await current(), /I knew Crystal.*in here that night/)
    assert.equal(await page.locator(dialogue + ' button').count(), 1)
    await shot('introduction')
    await choose('do-talk')
    assert.equal(await page.locator(dialogue + ' button').count(), 3)
    await shot('talk')
    if (fallback) {
      await choose('show-lighter')
      await choose('back')
    }
    for (const key of ['rakov', 'diary', 'lighter']) {
      const button = page.locator(
        '[data-action="' + (fallback ? 'show-' : 'do-') + key + '"]:visible',
      )
      const question = (await button.textContent())
        .replace(/^0[123]/, '')
        .trim()
      assert.match(question, /\?$/)
      if (fallback) await choose('show-' + key)
      await choose('do-' + key)
      const exchange = await page.textContent(dialogue)
      assert(exchange.includes(question))
      assert.match(
        exchange,
        {
          rakov: /sell his own mother/,
          diary: /another drink/,
          lighter: /out by the box/,
        }[key],
      )
      await shot(key)
      if (!touch && key === 'rakov') {
        await page.reload()
        await press('#enter')
        await page.waitForSelector('#exchange:visible')
        assert.equal(await page.locator('[data-action=do-rakov]').count(), 0)
      }
    }
    if (!fallback)
      await page.evaluate(() => {
        const canvas = document.querySelector('#walk')
        window.beats = {}
        // Record the HUD on the frame it appears, even when several frames
        // elapse between two Playwright calls on software-rendered Chromium.
        const observer = new MutationObserver(() => {
          const { take, position, flight } = canvas.dataset
          const beat = (window.beats[take] ??= {
            text: document.querySelector('#pub-cue').textContent,
            free:
              !document.querySelector('#game').inert &&
              document.querySelector('#modal').hidden &&
              !document.querySelector('video'),
            start: position,
          })
          if (beat.start !== position && +flight < 3.1) beat.moved = true
        })
        observer.observe(canvas, {
          attributes: true,
          attributeFilter: ['data-take'],
        })
      })
    await page.waitForSelector('[data-action=do-office]:visible')
    assert.match(
      await current(),
      /blackmailing you for selling gear across the bar/,
    )
    await choose('do-office')
    assert.match(
      await page.textContent(fallback ? dialogue : '#pub-cue'),
      /Let’s see your office/,
    )
    if (fallback) {
      await choose('noise')
      await choose('turn')
      await page.waitForSelector('video')
      await choose('help')
      await choose('pursue')
      await page.waitForSelector('#modal', { state: 'hidden' })
      await act()
    } else {
      const phase = async (name) => {
        const beat = await page.waitForFunction(
          (name) => window.beats[name],
          name,
        )
        const snapshot = await beat.jsonValue()
        assert(snapshot.free)
        return snapshot.text
      }
      const position = () => page.getAttribute('#walk', 'data-position')
      assert.match(await phase('noise'), /fight has broken out/)
      if (touch && id !== 'Phone') await act()
      await phase('separate')
      const start = await position()
      if (!touch || id === 'Phone') {
        await move('d', () =>
          page.waitForFunction(
            (start) =>
              document.querySelector('#walk').dataset.position !== start,
            start,
          ),
        )
        assert.notEqual(await position(), start)
        await press('#tools [data-action=casefile]')
        assert.match(await page.textContent('.case'), /Stewart confirms/)
        await choose('dismiss')
      }
      await phase('help')
      await shot('fight')
      if (touch && id !== 'Phone') await act()
      else await move('w', () => phase('warning'))
      assert.match(await phase('warning'), /Stewart’s off/)
      await shot('warning')
      if (touch && id !== 'Phone') await act()
      await phase('chase')
      const before = await position()
      if (!touch || id === 'Phone') {
        await move('w', async () => {
          await page.waitForFunction(
            (before) =>
              document.querySelector('#walk').dataset.position !== before,
            before,
          )
          assert(await page.evaluate(() => window.beats.chase.moved))
          await shot('chase')
          await page.waitForSelector('.arrest')
        })
      } else {
        await act()
        await page.waitForSelector('.arrest')
      }
      assert.notEqual(await position(), before)
    }
    await page.waitForSelector('.arrest')
    assert.match(
      await page.textContent('.arrest p'),
      /Get your fuckin’ hands off me, copper. I didn’t do shit/,
    )
    assert.match(
      await page.textContent('.arrest button'),
      /I’ll ruin you now or ruin you later/,
    )
    await shot('protest')
    await choose('do-challenge')
    assert.match(
      await page.textContent('.arrest .context'),
      /I’ll ruin you now or ruin you later/,
    )
    assert.match(
      await page.textContent('.arrest p'),
      /That bitch was fleecing me for a grand a month. She had to go./,
    )
    await shot('confession')
    await choose('do-arrest')
    assert.match(
      await page.textContent('.arrest p'),
      /under arrest for the murder of Crystal Beckham/,
    )
    await shot('arrest')
    assert(await page.isDisabled('[data-action=do-custody]'))
    await choose('do-custody')
    const view = page.locator('.custody .cell-view')
    await view.waitFor()
    assert.equal(await page.locator('.custody video').count(), 0)
    const bounds = await view.boundingBox()
    if (width < height) assert(bounds.height >= height * 0.66)
    if (touch && id !== 'Phone' && !fallback) {
      assert.equal(await view.locator('img').count(), 1)
      await choose('do-steps')
    } else {
      await page.waitForSelector('.cell-view.playing', { timeout: 6500 })
      await page.waitForFunction(
        () => {
          const gate = document.querySelector('.cell-view img + img')
          return (
            gate?.naturalWidth &&
            gate.getAnimations().some((a) => a.playState === 'finished')
          )
        },
        null,
        { timeout: 6500 },
      )
      await shot('cell')
    }
    await page.waitForSelector('.grey', { timeout: 9000 })
    await shot('rosie')
    for (const a of [
      'do-thanks',
      'listen',
      'do-room',
      'do-leave',
      'do-evening',
      'do-graham',
    ])
      await choose(a)
    await shot('graham')
    const clip = '**/pub/to-crystal.mp4'
    const requested = () =>
      page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .some((r) => r.name.endsWith('/pub/to-crystal.mp4')),
      )
    assert.equal(await requested(), false)
    if (fallback) await page.route(clip, (route) => route.abort())
    for (const a of ['do-joe', 'do-toast']) await choose(a)
    assert.doesNotMatch(
      await page.innerText('[data-action=do-last]'),
      /To Crystal/i,
    )
    await choose('do-last')
    if (!touch || id === 'Phone') {
      const video = page.locator('.closing video')
      await page.waitForFunction(
        () => {
          const v = document.querySelector('.closing video')
          return v?.currentTime > 0.1 && v.videoWidth > 0
        },
        null,
        { timeout: 12000 },
      )
      assert(
        await video.evaluate(
          (v) => v.playsInline && !v.muted && v.duration === 6,
        ),
      )
      assert.equal(await video.evaluate((v) => v.volume), 0.75)
      assert.equal(await page.locator('.final').count(), 0)
      if (!touch) assert((await save()).completed.includes('scene5'))
      await shot('clink')
    } else {
      await page.waitForSelector('.toast [data-action=finish]', {
        timeout: 11000,
      })
      if (!fallback) assert.equal(await requested(), false)
      await choose('finish')
    }
    await page.waitForSelector('.final', { timeout: 12000 })
    assert.match(await page.textContent('.final'), /For Crystal Beckham/)
    assert.deepEqual(await page.locator('.final dl > *').allInnerTexts(), [
      'DESIGNED BY',
      'Slopicelli Andronis & Claudia\nat Rude Llama Co',
      'STORY BY',
      'Billy Haddad',
      'IMAGE & 3D BY',
      'GPTImage, Meshy, Blender & Three.js',
      'VOICES',
      'ElevenLabs',
      'ORIGINAL SOUNDTRACK BY',
      'Rude Llama Co',
    ])
    assert(
      await page
        .locator('.final [data-action=title]')
        .evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight),
    )
    await shot('credits')
    assert.equal(await page.locator('video').count(), 0)
    if (!touch) {
      await page.waitForSelector('.final [data-action=title]:enabled')
      const data = await save()
      assert(data.completed.includes('scene5'))
      assert(data.evidence.includes('pub.last'))
      assert(data.evidence.includes('interview.name'))
      await choose('title')
      await page.waitForSelector('#mahoneys')
      assert(await page.isHidden('#prologue'))
      await shot('replay')
      await page.focus('#mahoneys')
      await page.keyboard.press('Enter')
      await page.waitForURL('**/?chapter=4')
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
