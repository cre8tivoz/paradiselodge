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
  const viewports = [
    ['Desktop', 1200, 675],
    ['Phone', 390, 844],
    ['Landscape', 844, 390],
    ['iPad', 1024, 768],
    ['NoGL', 360, 640],
  ]
  const only = process.env.TEST_VIEWPORT
  if (only)
    assert(
      viewports.some(([id]) => id === only),
      'Unknown viewport: ' + only,
    )
  for (const [id, width, height] of viewports) {
    if (only && only !== id) continue
    const mobile = id !== 'Desktop'
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
      deviceScaleFactor: Number(process.env.TEST_DPR ?? 1),
      reducedMotion: mobile ? 'reduce' : 'no-preference',
    })
    const requests = []
    p.setDefaultTimeout(Number(process.env.TEST_TIMEOUT_MS ?? 150000))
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
        // Exercise an entire pass of the chapter score during this walkthrough.
        const start = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function (...args) {
          if (this.buffer?.duration > 80) {
            this.playbackRate.value = 16
            window.chapter = this
            window.chapterStart = this.context.currentTime
            this.addEventListener('ended', () => {
              window.chapterEnded = true
            })
          }
          start.apply(this, args)
        }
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
      id === 'NoGL' ? 'Illustrated mode · 3D unavailable' : '',
    )
    assert(await p.isHidden('#prologue'))
    if (mobile) await click('#enter')
    else await p.keyboard.press('Enter')
    await p.waitForSelector('#advisory')
    await click('#advisory button')
    await p.waitForSelector('#prologue')
    assert.equal(await p.innerText('#enter'), 'Enter Grey Street')
    assert.match(
      await p.innerText('#prologue'),
      /Detective Graham Miller & his protégé, Constable Joey Moretti/,
    )
    assert(
      await p
        .locator('#enter')
        .evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight),
    )
    await shot('title')
    await click('#enter')
    await p.waitForSelector('#dateline time')
    await shot('Date')
    await p.waitForSelector('#dateline', { state: 'hidden' })
    if (id !== 'NoGL') {
      assert(requests.some((path) => path.endsWith('/room/grey-street.webp')))
      for (const asset of [
        '/cast/crystal.bin',
        '/chapter/constables.webp',
        '/chapter/hedge.webp',
        '/chapter/interiors.webp',
        '/chapter/verandah-print.webp',
        '/chapter/weathering.webp',
        '/chapter/domestic.webp',
        '/chapter/weave.webp',
      ])
        assert(requests.some((path) => path.endsWith(asset)))
      assert(!requests.some((path) => path.endsWith('/chapter/officers.webp')))
      assert(!requests.some((path) => path.endsWith('/room/crystal-light.bin')))
      assert(!requests.some((path) => path.endsWith('/room/bedspread-rose.jpg')))
      const draws = Number(await p.locator('#walk').getAttribute('data-draws'))
      assert(draws > 0 && draws < 45)
      const size = await p.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .reduce((a, b) => a + b.encodedBodySize, 0),
      )
      console.log(id, 'Street', draws, 'calls', size, 'bytes')
      assert(size < 10000000)
    }
    const label = p.locator('#focusname')
    const settle = async (name) => {
      if (id !== 'NoGL') await p.waitForSelector('#walk[data-moving=false]')
      else await p.locator('#room').evaluate((img) => img.decode())
      const text = await label.textContent()
      console.log(id, text, await p.locator('#verb').textContent())
      assert.equal(text, name)
    }
    const use = async () =>
      mobile ? click('#touchAct') : p.keyboard.press('f')
    const next = async () =>
      mobile
        ? click(id === 'NoGL' ? '[aria-label="Look right"]' : '#touchwords')
        : p.keyboard.press('e')
    const option = async (name) => click('.option[data-action="' + name + '"]')
    const close = async () => p.keyboard.press('Escape')
    const position = () => p.locator('#walk').getAttribute('data-position')
    await settle('Police tape')
    await shot('Grey-Street')
    if (id === 'Phone' || id === 'Landscape') {
      const cd = await p.context().newCDPSession(p)
      const marker = () =>
        p.locator('#aim').evaluate((el) => parseFloat(el.style.left))
      const left = await marker()
      for (const dx of [13, -13]) {
        const x = width * 0.32,
          y = height * 0.43
        await cd.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y }],
        })
        await cd.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: x + dx, y }],
        })
        await cd.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        })
        await p.waitForFunction(
          ([left, dx]) => {
            const x = parseFloat(document.querySelector('#aim').style.left)
            return dx > 0 ? x < left - 3 : Math.abs(x - left) < 2
          },
          [left, dx],
        )
      }
      await cd.detach()
    }
    if (id === 'Desktop') {
      const w = await p.locator('#walk').evaluate((c) => c.width)
      await p.keyboard.press('ArrowRight')
      await p.keyboard.press('ArrowLeft')
      assert.equal(await p.locator('#walk').evaluate((c) => c.width), w)
    }
    if (id !== 'NoGL') {
      const start = await position()
      await click('#aim')
      assert.equal(await position(), start)
      if (id === 'Desktop') {
        await use()
        await p.waitForFunction(
          (pos) => document.querySelector('#walk').dataset.position !== pos,
          start,
        )
        await use()
        await settle('Police tape')
        assert.notEqual(await position(), start)
      }
    }
    await use()
    await settle('Front steps')
    await shot('Marble-Steps')
    await use()
    await settle('Rosie at reception')
    const rosieCard = async (name) => {
      const card = p.locator('#modal.rosie')
      await card.waitFor()
      const bg = await card.evaluate(
        (el) => getComputedStyle(el).backgroundImage,
      )
      assert(bg.includes('/art/rosie.webp') && !bg.includes('moretti'))
      const imageWidth = await card.evaluate(async () => {
        const portrait = new Image()
        portrait.src = '/art/rosie.webp'
        await portrait.decode()
        return portrait.naturalWidth
      })
      assert(imageWidth >= 1600)
      await shot(name)
    }
    await shot('Reception')
    if (id === 'Desktop') await p.mouse.click(width * 0.5, height * 0.38)
    else if (id === 'Phone') await p.touchscreen.tap(width * 0.5, height * 0.41)
    else await use()
    await rosieCard('Rosie-Reception')
    await option('go-12')
    await settle('Main stairs')
    if (id === 'Landscape' || id === 'iPad') {
      await click('#pause')
      await option('dismiss')
      await p.close()
      continue
    }
    await use()
    await settle('Room 1A')
    await shot('Landing')
    await use()
    await settle('Crystal Beckham')
    if (id !== 'NoGL')
      assert(requests.some((path) => path.endsWith('/room/bedspread-rose.jpg')))
    await shot('Crystal')
    await use()
    const replies = new Set()
    for (const detail of ['needle', 'sling', 'temple', 'needle']) {
      await option('bed-' + detail)
      await p.locator('.bed-shot').evaluate((img) => img.decode())
      await option('talk')
      replies.add(await p.locator('.consult p').textContent())
      await option('review')
      if (replies.size < 3 || detail === 'temple') await option('file')
      await option('bed')
    }
    assert.equal(replies.size, 3)
    await p.getByText(/3 of 3 recorded/).waitFor()
    await option('dresser')
    await settle('Framed photograph')
    await shot('Dresser')
    await use()
    if (id === 'NoGL')
      await p.waitForSelector('#viewport[data-fallback] img:visible')
    else {
      await p.waitForSelector('#viewport canvas[data-draws]')
      const canvas = p.locator('#viewport canvas')
      const start = await canvas.screenshot()
      await p.keyboard.press('ArrowRight')
      assert(!start.equals(await canvas.screenshot()))
    }
    await option('talk')

    await p.getByText(/from here, I can see/i).waitFor()
    await option('review')
    await option('file')
    await close()
    for (const name of ['Handwritten note', 'Lighter', 'Partial print']) {
      await next()
      await settle(name)
      await use()
      await p.getByRole('heading', { name }).waitFor()
      if (name !== 'Partial print') await option('file')
      await close()
    }
    await next()
    await settle('Shared verandah')
    await shot('Doors')
    if (id === 'Desktop') {
      // Try to steer through the threshold without using a marker.
      await p.keyboard.down('w')
      await p.locator('#modal.conversation').waitFor()
      await p.keyboard.up('w')
      assert.equal(
        await p.locator('#walk').getAttribute('data-zone'),
        'Room 1A',
      )
    } else await use()
    await p.getByText(/You finished in here, sir/).waitFor()
    await p.getByText(/6 of 7 filed/).waitFor()
    await shot('Missing')
    await option('go-22')
    await settle('Partial print')
    await use()
    await option('file')
    const sillPosition = id !== 'NoGL' && (await position())
    await option('go-4')
    await settle('Shared verandah')
    if (sillPosition) assert.equal(await position(), sillPosition)
    await use()
    await p.getByText(/After you, sir. Mind the sill/).waitFor()
    await p.getByText(/7 of 7 filed/).waitFor()
    const profileYard = id !== 'NoGL' && process.env.PROFILE_YARD
    if (profileYard)
      await p.locator('#walk').evaluate((canvas) => {
        window.profileWalk = () => {
          const times = []
          const observer = new MutationObserver(() => {
            if (canvas.dataset.moving === 'true') times.push(performance.now())
          })
          observer.observe(canvas, {
            attributes: true,
            attributeFilter: ['data-position'],
          })
          window.yardTimes = () => {
            observer.disconnect()
            const dt = times
              .slice(1)
              .map((t, i) => t - times[i])
              .sort((a, b) => a - b)
            return {
              size: [canvas.width, canvas.height],
              frames: times.length,
              median: Math.round(dt[Math.floor(dt.length * 0.5)]),
              p95: Math.round(dt[Math.floor(dt.length * 0.95)]),
            }
          }
        }
        window.profileWalk()
      })
    await option('clearRoom')
    for (const [name, scene] of [
      ['Verandah corner', 'Verandah'],
      ['Back stairs', 'Side'],
      ['Back stairs', 'Descent'],
    ]) {
      if (scene !== 'Verandah') await use()
      await settle(name)
      await shot(scene)
      if (scene === 'Descent' && id !== 'NoGL') {
        const aim = await p.locator('#aim').boundingBox()
        const caption = await label.boundingBox()
        assert(
          aim && caption && aim.y + aim.height < caption.y,
          'stair marker covers the action label',
        )
      }
      if (id !== 'NoGL') {
        const start = await position()
        await click('#aim')
        assert.equal(await position(), start)
      }
    }
    await use()
    await settle('Shed and chook run')
    if (profileYard)
      console.log(
        id,
        'Guided walk to yard (ms)',
        await p.evaluate(() => window.yardTimes()),
      )
    await shot('Chook-Run')
    await use()
    await settle('Hammer')
    await shot('Hammer')
    await click('#aim')
    await p.getByRole('heading', { name: 'Hammer' }).waitFor()
    await option('talk')
    await shot('Hammer-Advice')
    assert.equal(
      await p.evaluate(() =>
        JSON.parse(
          localStorage.getItem('paradise-lodge.v2.save'),
        ).evidence.includes('hammer'),
      ),
      false,
    )
    await p.getByText(/bag it separately/).waitFor()
    await option('review')
    await option('file')
    await close()
    await next()
    await settle('Lane gate')
    await shot('Lane-Gate')
    await use()
    await option('talk')

    await p.getByText(/round to the lane/).waitFor()
    await option('review')
    await option('file')
    await close()
    await next()
    await settle('Back door')
    if (profileYard) await p.evaluate(() => window.profileWalk())
    await shot('Back-Door')
    await use()
    await settle('Kitchen')
    await shot('Kitchen')
    await use()
    await settle('Parlour')
    await shot('Parlour-Entrance')
    await shot('Parlour')
    await use()
    await settle('Rosie Lodge')
    await use()
    await rosieCard('Rosie-Parlour')
    await option('go-20')
    await settle('Diary page')
    if (profileYard)
      console.log(
        id,
        'Guided return to diary (ms)',
        await p.evaluate(() => window.yardTimes()),
      )
    await use()
    await p.getByText(/meeting M for lunch/).waitFor()
    await option('file')
    await p.getByText(/She definitely didn’t OD/).waitFor()
    await rosieCard('Rosie-Farewell')
    await option('casefile')
    assert.equal(await p.locator('.case article').count(), 11)
    const fileView = p.locator('.case-scroll')
    const checkTop = async () => {
      const top = await p
        .locator('.case header')
        .evaluate((el) => el.getBoundingClientRect().top)
      assert(
        top >= 0 && top < height / 2,
        'Case heading must be reachable at scrollTop 0',
      )
    }
    await checkTop()
    await shot('Case-file')
    await fileView.evaluate((el) => (el.scrollTop = el.scrollHeight))
    await p.locator('.case .option').waitFor()
    assert(
      await p
        .locator('.case .option')
        .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
    )
    assert(
      await p
        .locator('#modal .close')
        .evaluate((el) => el.getBoundingClientRect().top >= 0),
    )
    if (id === 'Phone') {
      const cd = await p.context().newCDPSession(p)
      const before = await fileView.evaluate((el) => el.scrollTop)
      for (const [type, y] of [
        ['touchStart', 190],
        ['touchMove', 320],
        ['touchMove', 610],
        ['touchEnd', 0],
      ]) {
        await cd.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: y ? [{ x: width / 2, y }] : [],
        })
      }
      await p.waitForFunction(
        (top) => document.querySelector('.case-scroll').scrollTop < top - 40,
        before,
      )
      await cd.detach()
    }
    await fileView.evaluate((el) => (el.scrollTop = 0))
    await checkTop()
    await click('#modal .close')
    await click('#tools [data-action="casefile"]')
    await checkTop()
    await close()
    await next()
    if (id === 'NoGL') {
      await settle('Front steps')
      await shot('Leaving')
      await use()
    }
    await settle('Miller’s car')
    await shot('Car')
    await click('#aim')
    await p.getByText(/Get in the car to go back to the station/).waitFor()
    if (id === 'NoGL') {
      await p.waitForFunction(() => {
        const cue = window.chapter
        return (
          cue &&
          (cue.context.currentTime - window.chapterStart) * 16 >
            cue.buffer.duration
        )
      })
      assert(
        await p.evaluate(() => window.chapter.loop && !window.chapterEnded),
      )
      assert.equal(
        requests.filter((r) => r.endsWith('/score/paradise-lodge.mp3')).length,
        1,
      )
    }
    await option('finish')
    await p.getByText('End of Chapter One').waitFor()
    if (id === 'NoGL') await p.waitForFunction(() => window.chapterEnded)
    const saved = await p.evaluate(() =>
      JSON.parse(localStorage.getItem('paradise-lodge.v2.save')),
    )
    assert.deepEqual(saved.completed, ['scene1'])
    assert.equal(saved.current, 'scene2')
    assert.equal(saved.evidence.length, 10)
    await p.keyboard.press('Escape')
    await p.locator('.ending').waitFor()
    await option('title')
    assert(
      !requests.some(
        (r) =>
          r.includes('/archive/') ||
          (!r.startsWith(url) && !r.startsWith('blob:' + url)),
      ),
    )
    if (id === 'Phone') {
      await p.setViewportSize({ width: height, height: width })
      await p.waitForFunction(
        () =>
          document.querySelector('#walk').width >
          document.querySelector('#walk').height,
      )
      await p
        .locator('#walk')
        .evaluate((c) =>
          c
            .getContext('webgl2')
            .getExtension('WEBGL_lose_context')
            .loseContext(),
        )
      await p.waitForSelector('#room:visible')
      assert.equal(await label.textContent(), 'Miller’s car')
    }
    await p.reload()
    await click('#enter')
    await p.waitForSelector('#dateline', { state: 'hidden' })
    await click('#tools [data-action="casefile"]')
    assert.equal(await p.locator('.case article').count(), 1)
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
