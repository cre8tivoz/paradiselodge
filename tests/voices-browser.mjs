import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
})
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const requests = []
  p.on('request', (req) => {
    if (req.url().includes('/voices/'))
      requests.push(req.url().split('/').pop().slice(0, 2))
  })
  await p.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
    window.heard = []
    window.captions = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      this.playbackRate.value = 4
      const record = { duration: this.buffer.duration, ended: false }
      window.heard.push(record)
      window.captions.push(document.querySelector('#modal').innerText)
      this.addEventListener('ended', () => (record.ended = true))
      return start.apply(this, args)
    }
  })
  const enter = async () => {
    await p.tap('#enter')
    await p.tap('#advisory button')
    await p.tap('#enter')
    await p.waitForSelector('#dateline', { state: 'hidden' })
  }
  const opt = (action) => p.tap('#modal [data-action="' + action + '"]')
  const waitForEnd = async (n) =>
    p.waitForFunction(
      (n) => window.heard.length === n && window.heard.every((a) => a.ended),
      n,
    )
  const url = server.resolvedUrls.local[0]
  await p.goto(url)
  await p.tap('#title [data-audio-settings]')
  await p.fill('#music-volume', '0')
  await p.fill('#effects-volume', '0')
  await p.fill('#voice-volume', '83')
  assert.equal(await p.innerText('output[for=voice-volume]'), '83%')
  await p.tap('#audio-settings button')
  await p.reload()
  await p.waitForSelector('#enter')
  assert.equal(await p.inputValue('#voice-volume'), '83')
  await enter()
  assert.deepEqual(requests, [])
  await p.tap('#call')
  await waitForEnd(1)
  await opt('choose-desk')
  await waitForEnd(3)
  assert.deepEqual(requests, ['01', '02', '03'])
  const captions = await p.evaluate(() => window.captions)
  assert.match(captions[1], /Who’s inside/)
  assert.doesNotMatch(captions[1], /She manages/)
  assert.match(captions[2], /She manages/)
  assert.equal(await p.textContent('.spoken-status'), '')
  await opt('choose-back')
  for (let i = 0; i < 3; i++) await p.tap('#touchAct')
  await waitForEnd(7)
  assert.deepEqual(requests.slice(-4), ['07', '08', '09', '10'])
  const durations = await p.evaluate(() =>
    window.heard.slice(-4).map((a) => Math.round(a.duration * 10)),
  )
  assert.deepEqual(durations, [31, 50, 12, 36])
  const reception = await p.evaluate(() => window.captions.slice(-4))
  assert.doesNotMatch(reception[0], /I went up/)
  assert.match(reception[1], /I went up/)
  assert.doesNotMatch(reception[1], /Which floor/)
  assert.match(reception[2], /Which floor/)
  assert.match(reception[3], /First floor/)
  await p.keyboard.press('Escape')
  await p.tap('#touchAct')
  await p.waitForFunction(() => window.heard.length === 8)
  await p.keyboard.press('Escape')
  await waitForEnd(8)
  await p.waitForTimeout(350)
  assert.equal(await p.evaluate(() => window.heard.length), 8)
  // A missing first line must not block the rest of the exchange.
  await p.route('**/voices/one/07-*', (route) => route.abort())
  await p.tap('#touchAct')
  await waitForEnd(11)
  assert.equal(await p.locator('.reception p').count(), 4)
  await opt('go-12')
  for (let i = 0; i < 3; i++) await p.tap('#touchAct')
  await waitForEnd(12)
  await opt('bed-temple')
  await p.waitForFunction(() => window.heard.length === 13)
  await opt('file')
  await waitForEnd(14)
  assert.deepEqual(requests.slice(-3), ['13', '19', '20'])
  await opt('talk')
  await waitForEnd(15)
  assert.equal(requests.at(-1), '21')
  await opt('review')
  await p.waitForTimeout(250)
  assert.equal(await p.evaluate(() => window.heard.length), 15)
  await p.reload()
  await p.tap('#title [data-audio-settings]')
  await p.tap('#mute-all')
  await p.tap('#audio-settings button')
  requests.length = 0
  await enter()
  await p.tap('#call')
  await opt('choose-desk')
  await p.locator('#modal').getByText(/She manages the place/).waitFor()
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log(
    'Chapter One speech, saved levels, muted captions, questions and interrupted reception passed',
  )
} finally {
  await browser.close()
  await server.close()
}
