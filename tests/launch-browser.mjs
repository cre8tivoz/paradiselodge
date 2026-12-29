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
    isMobile: true,
    hasTouch: true,
  })
  page.setDefaultTimeout(25000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
    // Observe the real output and speech clocks. Do not change playback rates.
    const next = new WeakMap()
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (out, ...args) {
      next.set(this, out)
      return connect.call(this, out, ...args)
    }
    const start = AudioBufferSourceNode.prototype.start
    window.lines = []
    window.captions = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      const bus = next.get(next.get(this))
      if (bus instanceof GainNode) window.music = bus
      else if (this.buffer) {
        window.lines.push(this)
        // Capture the caption at voice onset, even if the score loads later.
        const reply = document.querySelector('.interview [data-reply]')
        if (reply) window.captions.push(!!reply.getClientRects().length)
      }
      return start.apply(this, args)
    }
  })
  const open = (query) => page.goto(server.resolvedUrls.local[0] + query)
  const act = (action) => page.tap('[data-action="' + action + '"]:visible')
  const mix = (target) =>
    page.waitForFunction(
      (t) =>
        window.music?.context.state === 'running' &&
        Math.abs(window.music.gain.value - t) < 0.003,
      target,
    )
  const low = 0.6 * 10 ** (-15 / 20)
  await open('')
  await page.tap('#enter')
  await page.waitForSelector('#advisory')
  assert(await page.isHidden('#prologue'))
  const duration = await page
    .locator('#advisory')
    .evaluate((el) => el.getAnimations()[0].effect.getTiming().duration)
  assert(duration >= 5500 && duration <= 6500)
  await page.waitForSelector('#advisory', { state: 'hidden' })
  assert(await page.isVisible('#prologue'))
  await mix(0.6)
  await page.tap('#enter')
  await page.waitForSelector('#dateline', { state: 'hidden' })
  for (let n = 0; n < 3; n++) await page.tap('#touchAct')
  await mix(low)
  await page.keyboard.press('Escape')
  await mix(0.6)

  await open('?chapter=2&preview=interview')
  await page.tap('#enter')
  await page.tap('#touchAct')
  await mix(low)
  await page.waitForSelector('.interview [data-reply]')
  await mix(low)
  await mix(0.6)
  assert(await page.isVisible('#modal'))
  assert.deepEqual(await page.evaluate(() => window.captions), [false, true])

  await open('?chapter=3&scene=interview')
  await page.waitForSelector('#exchange')
  await mix(low)
  await page.tap('#pause')
  await page.waitForFunction(
    () => window.lines[0].context.state === 'suspended',
  )
  const clock = () => page.evaluate(() => window.lines[0].context.currentTime)
  const stopped = await clock()
  await page.waitForTimeout(400)
  assert.equal(await clock(), stopped)
  await act('dismiss')
  await mix(low)
  await page.waitForFunction(
    (t) => window.lines[0].context.currentTime > t + 0.2,
    stopped,
  )
  assert.equal(await page.evaluate(() => window.lines.length), 1)
  await act('show-hammer')
  await act('ask-hammer')
  await page.waitForFunction(() => window.lines.length === 2)
  await mix(low)
  const text = () => page.innerText('#exchange')
  assert.match(await text(), /prints are on the handle/)
  assert.doesNotMatch(await text(), /my hammer/)
  await page.tap('#pause')
  await page.tap('[data-replay]')
  await page.waitForFunction(() => window.lines.length === 3)
  assert.match(await text(), /prints are on the handle/)
  await page.waitForSelector('#exchange [data-reply]')
  assert.match(await text(), /my hammer/)
  assert.match(await text(), /prints are on the handle/)
  await mix(low)
  await mix(0.6)
  assert.equal(await page.evaluate(() => window.lines.length), 4)
  await act('show-temple')
  await act('ask-temple')
  await page.tap('.skip-question')
  await page.waitForSelector('#exchange [data-reply]')
  assert.match(await text(), /already dead/)
  await open('?chapter=4')
  await page.tap('#enter')
  await page.tap('#touchAct')
  await mix(low)
  assert(await page.isDisabled('[data-action=do-talk]'))
  await page.waitForSelector('.ken [data-reply]')
  await mix(low)
  await mix(0.6)
  assert(await page.isVisible('.ken'))
  assert.deepEqual(errors, [])
  console.log(
    'Advisory, four chapter mixes, dialogue timing, skip, pause and replay passed',
  )
} finally {
  await browser.close()
  await server.close()
}
