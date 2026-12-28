import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { lines, clip } from '../game/src/dialogue/stage1.ts'
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
})
const base = server.resolvedUrls.local[0]
try {
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1024, 768],
    [1200, 675],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width !== 1200,
      isMobile: width !== 1200,
      reducedMotion: 'reduce',
    })
    const requested = [],
      errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (r.url().includes('/voices/stage1/'))
        requested.push(r.url().split('/').pop().slice(0, -4))
    })
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null
      localStorage.setItem(
        'paradise-lodge.audio',
        JSON.stringify({ music: 0, effects: 0, voices: 100 }),
      )
      window.heard = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer) {
          window.heard.push(this.buffer.duration)
          this.playbackRate.value = 10
        }
        return start.apply(this, args)
      }
    })
    const click = async (s) => page.locator(s).first().click({ timeout: 10000 })
    const choose = (a) => click('[data-action="' + a + '"]:visible')
    await page.goto(base + '?chapter=2&preview=interview')
    await click('#enter')
    await choose('act')
    await page.waitForFunction(() => window.heard.length > 0)
    for (const key of [
      'grief',
      'lunch',
      'whereabouts',
      'accident',
      'destination',
    ])
      await choose(key)
    assert.deepEqual(requested.splice(0), [
      '2.17',
      '2.19',
      '2.21',
      '2.23',
      '2.25',
      '2.27',
    ])
    await page.goto(base + '?chapter=3&scene=interview')
    await choose('show-hammer')
    await choose('ask-hammer')
    await page.waitForFunction(() => window.heard.length > 0)
    assert.deepEqual(requested.splice(0), ['3.06'])
    await page.evaluate(() =>
      localStorage.setItem(
        'paradise-lodge.v2.save',
        JSON.stringify({
          version: 1,
          current: 'scene5',
          completed: ['scene1', 'scene2', 'scene3', 'scene4'],
          evidence:
            'introduce talk diary lighter rakov office fight catch challenge arrest custody steps'
              .split(' ')
              .map((k) => 'pub.' + k),
        }),
      ),
    )
    await page.goto(base + '?chapter=4')
    await click('#enter')
    for (const k of [
      'do-thanks',
      'listen',
      'do-room',
      'do-leave',
      'do-evening',
      'do-graham',
      'do-joe',
      'do-toast',
    ]) {
      if (k === 'do-leave' || k === 'do-toast') await page.waitForTimeout(900)
      await choose(k)
    }
    assert.deepEqual(
      requested.splice(0),
      Object.keys(lines).filter((k) => k.startsWith('E')),
    )
    assert.deepEqual(errors, [])
    console.log(width, height, 'Mark, interview and epilogue passed')
    if (width === 1200) {
      const decoded = await page.evaluate(async (urls) => {
        const ctx = new AudioContext()
        for (const u of urls) {
          const b = await ctx.decodeAudioData(
            await (await fetch(u)).arrayBuffer(),
          )
          if (!b.duration) throw Error(u)
        }
        await ctx.close()
        return urls.length
      }, Object.keys(lines).map(clip))
      assert.equal(decoded, 56)
    }
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
