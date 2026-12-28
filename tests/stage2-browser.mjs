import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { replies, recording } from '../game/src/dialogue/stage2.ts'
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
    const requests = [],
      errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (r.url().includes('/voices/stage2/'))
        requests.push(r.url().split('/').pop().slice(0, -4))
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
          this.playbackRate.value = 12
        }
        return start.apply(this, args)
      }
    })
    const click = async (s) => page.locator(s).first().click()
    const choose = (a) => click('[data-action="' + a + '"]:visible')
    const verify = async (ch) => {
      const expected = Object.keys(replies).filter((k) => k.startsWith(ch))
      assert.deepEqual(requests.splice(0), expected)
    }
    await page.goto(base + '?chapter=2&preview=interview')
    await click('#enter')
    await choose('act')
    await page.waitForFunction(() => window.heard.length === 2)
    for (const key of [
      'grief',
      'lunch',
      'whereabouts',
      'accident',
      'destination',
    ])
      await choose(key)
    await verify('2')
    if (width === 390) {
      // A slow portrait can take longer than Miller's line at the fence.
      await page.route('**/cid/victor.webp', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 800))
        await route.continue()
      })
      await page.goto(base + '?chapter=3')
      await click('#enter')
      for (let i = 0; i < 4; i++) await choose('act')
      await page.waitForSelector('#lane-radio:visible')
      await choose('act')
      await choose('praise')
      await click('#touchwords')
      await page.waitForSelector('#exchange')
      await page.waitForFunction(() =>
        performance
          .getEntriesByType('resource')
          .some((r) => r.name.endsWith('3.05.mp3')),
      )
    } else await page.goto(base + '?chapter=3&scene=interview')
    for (const a of [
      'show-hammer',
      'ask-hammer',
      'show-temple',
      'ask-temple',
      'ask-arrival',
      'ask-search',
      'ask-who',
      'ask-pressure',
    ])
      await choose(a)
    for (let i = 0; i < 5; i++) {
      assert(!requests.includes('3.17'))
      await click('.print:not([inert])')
    }
    await choose('ask-name')
    await choose('ask-blackmail')
    await verify('3')
    await page.goto(base + '?chapter=4')
    await click('#enter')
    await choose('act')
    await choose('do-talk')
    for (const k of ['diary', 'lighter', 'rakov']) {
      await choose('show-' + k)
      assert.equal(
        requests.length,
        2 + ['diary', 'lighter', 'rakov'].indexOf(k),
      )
      await choose('do-' + k)
    }
    await page.evaluate(() =>
      localStorage.setItem(
        'paradise-lodge.v2.save',
        JSON.stringify({
          version: 1,
          current: 'scene5',
          completed: ['scene1', 'scene2', 'scene3', 'scene4'],
          evidence: 'introduce talk diary lighter rakov office fight catch'
            .split(' ')
            .map((k) => 'pub.' + k),
        }),
      ),
    )
    await page.reload()
    await click('#enter')
    await choose('do-challenge')
    await page.waitForFunction(() => window.heard.length >= 2)
    assert.deepEqual(
      requests,
      Object.keys(replies).filter((k) => k.startsWith('4')),
    )
    assert.deepEqual(errors, [])
    if (width === 1200)
      await page.evaluate(async (urls) => {
        const ctx = new AudioContext()
        for (const u of urls) {
          const b = await ctx.decodeAudioData(
            await (await fetch(u)).arrayBuffer(),
          )
          if (!b.duration) throw Error(u)
        }
        await ctx.close()
      }, Object.keys(replies).map(recording))
    console.log(width, height, 'Stage 2 passed')
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
