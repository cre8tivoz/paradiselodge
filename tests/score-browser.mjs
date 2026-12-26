import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
})
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(Number(process.env.TEST_TIMEOUT_MS ?? 90000))
  const errors = []
  const files = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (request.url().includes('/score/'))
      files.push(request.url().split('/').pop())
  })
  // Keep actual Web Audio decoding and playback. Use illustrated navigation
  // to exercise all five cues without depending on a GPU or walking speed.
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
    window.cues = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args)
      if (this.buffer?.duration > 10) window.cues.push(this)
    }
  })
  const enter = async (query = '') => {
    files.length = 0
    await page.goto(server.resolvedUrls.local[0] + query)
    await page.waitForSelector('#enter')
    assert.deepEqual(files, [])
    await page.tap('#enter')
  }
  const expectMusic = async (...names) => {
    await page.waitForFunction(
      (n) =>
        window.cues.length === n &&
        window.cues.at(-1).context.state === 'running',
      names.length,
    )
    assert.deepEqual(
      files,
      names.map((id) => id + '.mp3'),
    )
  }
  const act = () => page.tap('#touchAct')
  const pause = () => page.keyboard.press('Escape')
  const waitPaused = () =>
    page.waitForFunction(() => window.cues[0].context.state === 'suspended')
  // Old audition links must still play the approved theme.
  await enter('?theme=grey-street')
  await expectMusic('last-orders-opening')
  await pause()
  await waitPaused()
  await page.tap('button.music')
  await pause()
  await waitPaused()
  await enter()
  assert.deepEqual(files, [])
  await pause()
  assert.equal(await page.getAttribute('button.music', 'aria-pressed'), 'false')
  await page.tap('button.music')
  await pause()
  await expectMusic('last-orders-opening')
  await act()
  await expectMusic('last-orders-opening', 'paradise-lodge')
  await enter('?chapter=2')
  await expectMusic('st-kilda-precinct')
  await enter('?chapter=3')
  await act()
  await expectMusic('prahran-laneway')
  await page.evaluate(() => {
    window.cues[0].addEventListener('ended', () => {
      window.faded = true
    })
  })
  for (let i = 0; i < 3; i++) await act()
  await page.waitForFunction(() => window.faded)
  files.length = 0
  await page.goto(server.resolvedUrls.local[0] + '?chapter=3&scene=interview')
  await page.tap('[data-action=show-hammer]')
  await expectMusic('interview-tape')
  const resume = async (beats) => {
    await page.evaluate(
      (done) =>
        localStorage.setItem(
          'paradise-lodge.v2.save',
          JSON.stringify({
            version: 1,
            current: 'scene5',
            completed: ['scene1', 'scene2', 'scene3', 'scene4'],
            evidence: done.split(' ').map((id) => 'pub.' + id),
          }),
        ),
      beats,
    )
    await enter('?chapter=4')
  }
  const bar = 'introduce talk diary lighter rakov office'
  await resume(bar)
  await expectMusic('mahoneys-end')
  await resume(
    bar +
      ' fight catch challenge arrest custody steps thanks room leave evening',
  )
  await expectMusic('last-orders')
  for (const action of ['do-graham', 'do-joe', 'do-toast', 'do-last', 'finish'])
    await page.tap('[data-action=' + action + ']')
  await page.waitForSelector('.final')
  await expectMusic('last-orders')
  await enter()
  await expectMusic('last-orders-opening')
  await page.route('**/score/**', (route) => route.abort())
  await act()
  await page.waitForSelector('#focusname:text("Front steps")')
  await act()
  await page.waitForSelector('#focusname:text("Rosie")')
  assert.deepEqual(errors, [])
  console.log(
    'Score playback, transitions, preference, replay and missing audio passed',
  )
} finally {
  await browser.close()
  await server.close()
}
