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
    window.links = new WeakMap()
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (to, ...args) {
      window.links.set(this, to)
      return connect.call(this, to, ...args)
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args)
      if (this.buffer?.duration > 10) window.cues.push(this)
      else window.effect = this
    }
  })
  const enter = async (query = '') => {
    files.length = 0
    await page.goto(server.resolvedUrls.local[0] + query)
    await page.waitForSelector('#enter')
    assert.deepEqual(files, [])
    await page.tap('#enter')
    if (await page.isVisible('#prologue')) await page.tap('#enter')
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
  const gain = (value) =>
    page.waitForFunction((target) => {
      const cue = window.links.get(window.cues.at(-1))
      return Math.abs(window.links.get(cue).gain.value - target) < 0.002
    }, value)
  const cueGain = (value) =>
    page.waitForFunction((target) => {
      const cue = window.links.get(window.cues.at(-1))
      return Math.abs(cue.gain.value - target) < 0.0001
    }, value)
  const streetGain = 0.26 * 10 ** (-30 / 20)
  const openMix = () => page.tap('#modal [data-audio-settings]')
  const done = () => page.tap('#audio-settings button')
  const setVolume = (channel, value) =>
    page.fill('#' + channel + '-volume', String(value))
  // Enter must open settings without beginning a chapter or fetching audio.
  await page.goto(server.resolvedUrls.local[0] + '?theme=grey-street')
  await page.focus('#title [data-audio-settings]')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#audio-settings[open]')
  assert.equal(await page.inputValue('#music-volume'), '60')
  assert.equal(await page.inputValue('#effects-volume'), '75')
  await setVolume('effects', 40)
  await done()
  assert.deepEqual(files, [])
  // Old audition links must still play the approved theme.
  await page.tap('#enter')
  await expectMusic('last-orders')
  await gain(0.6)
  assert(await page.isVisible('#prologue'))
  await cueGain(0.26)
  assert(await page.evaluate(() => window.cues[0].loop))
  await page.keyboard.press('Enter')
  assert(await page.isHidden('#title'))
  assert(!(await page.evaluate(() => window.cues[0].loop)))
  // Sample the fade, then verify the same source settles 30 dB lower.
  await page.waitForFunction(() => {
    const value = window.links.get(window.cues[0]).gain.value
    return value > 0.012 && value < 0.22
  })
  await cueGain(streetGain)
  await expectMusic('last-orders')
  await pause()
  await waitPaused()
  await openMix()
  await page.tap('#mute-all')
  await pause()
  await page.waitForSelector('#audio-settings', { state: 'hidden' })
  assert.ok(await page.isVisible('#modal'))
  await pause()
  await waitPaused()
  await enter()
  assert.deepEqual(files, [])
  await pause()
  await openMix()
  assert.ok(await page.isChecked('#mute-all'))
  assert.equal(await page.inputValue('#effects-volume'), '40')
  await page.tap('#mute-all')
  await done()
  await pause()
  await expectMusic('last-orders')
  await gain(0.6)
  await cueGain(streetGain)
  // Hold the incoming cue longer than the old fade to catch a silent gap.
  const lodge = '**/score/paradise-lodge.mp3'
  const pending = new Promise((resolve) => {
    page.route(lodge, (route) => resolve(route), { times: 1 })
  })
  await act()
  const request = await pending
  await page.waitForTimeout(1800)
  await cueGain(streetGain)
  await request.continue()
  await expectMusic('last-orders', 'paradise-lodge')
  await cueGain(0.135)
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
  await page.tap('[data-action=noise]')
  // A pool-ball impact passes through its filter and envelope before the effects mix.
  assert.equal(
    await page.evaluate(() => {
      const filter = window.links.get(window.effect)
      const envelope = window.links.get(filter)
      return window.links.get(envelope).gain.value.toFixed(2)
    }),
    '0.40',
  )
  await resume(
    bar +
      ' fight catch challenge arrest custody steps thanks room leave evening',
  )
  await expectMusic('last-orders')
  await gain(0.6)
  await page.tap('[data-action=do-graham]')
  await gain(0.6 * 0.22)
  await openMix()
  await setVolume('music', 35)
  await page.focus('#music-volume')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.textContent('output[for=music-volume]'), '36%')
  await gain(0.36 * 0.22)
  await setVolume('effects', 15)
  await done()
  await page.tap('[data-action=do-joe]')
  await gain(0.36 * 0.22)
  await page.tap('[data-action=do-toast]')
  await gain(0.36 * 0.12)
  await page.tap('[data-action=do-last]')
  await gain(0.36 * 0.06)
  await page.tap('[data-action=finish]')
  await page.waitForSelector('.final')
  await gain(0.36)
  await expectMusic('last-orders')
  await enter()
  await expectMusic('last-orders')
  await gain(0.36)
  await cueGain(streetGain)
  await page.route('**/score/**', (route) => route.abort())
  await act()
  await page.waitForSelector('#focusname:text("Front steps")')
  await act()
  await page.waitForSelector('#focusname:text("Rosie")')
  await page.evaluate(() => {
    localStorage.removeItem('paradise-lodge.audio')
    localStorage.setItem('paradise-lodge.music', 'off')
  })
  await enter()
  await pause()
  await openMix()
  assert.equal(await page.inputValue('#music-volume'), '0')
  assert.equal(await page.inputValue('#effects-volume'), '75')
  assert.deepEqual(files, [])
  assert.deepEqual(errors, [])
  console.log(
    'Score playback, transitions, preference, replay and missing audio passed',
  )
} finally {
  await browser.close()
  await server.close()
}
