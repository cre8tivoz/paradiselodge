import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { monitor } from './audio-monitor.mjs'
import { lines } from '../game/src/dialogue/stage1.ts'
import { replies } from '../game/src/dialogue/stage2.ts'
import { order } from '../game/src/cid/progress.ts'
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({
  viewport: { width: 1200, height: 675 },
  deviceScaleFactor: Number(process.env.TEST_DPR ?? 1),
})
page.setDefaultTimeout(300000)
const events = []
const errors = []
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url())
})
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e)
})
page.on('console', (m) => {
  if (m.type() === 'error') console.error(m.location().url, m.text())
  if (!m.text().startsWith('trace ')) return
  const event = JSON.parse(m.text().slice(6))
  events.push(event)
  console.log(JSON.stringify(event))
})
await page.addInitScript(monitor)
const wait = (s) => page.waitForSelector(s)
const key = (k) => page.keyboard.press(k)
const act = (a) => page.click('[data-action="' + a + '"]:visible')
const heard = (id) =>
  page.waitForFunction((id) => window.finished.includes(id), id)
const save = () =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem('paradise-lodge.v2.save')),
  )
const enter = async () => {
  await wait('#enter')
  assert.equal(await page.locator('#walk').count(), 1)
  await page.click('#enter')
}
const base = server.resolvedUrls.local[0]
const script = { ...lines, ...replies }
const ids = Object.keys(script)
  .filter((id) => /^[34E]\./.test(id))
  .sort()
try {
  console.log(browser.version())
  for (let pass = 0; pass < Number(process.env.PASSES ?? 2); pass++) {
    events.length = 0
    await page.goto(base + '?chapter=2')
    // One fixture before the run, at the CID exit. Continue via the
    // production save only, including the in-page cut to the interview.
    await page.evaluate(
      (order) =>
        localStorage.setItem(
          'paradise-lodge.v2.save',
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
              ...order.map((t) => 'cid.' + t),
            ],
          }),
        ),
      order,
    )
    await page.reload()
    await enter()
    await key('e')
    await wait('#walk[data-moving=false]')
    await key('f')
    await heard('2.30')
    await act('finish')
    await act('prahran')
    await page.waitForURL('**/?chapter=3')
    await enter()
    await key('e')
    await heard('3.01')
    await key('f')
    await heard('3.02')
    await act('praise')
    await heard('3.03')
    await wait('body.joey-close:not(.push-in)')
    await key('f')
    await heard('3.05')
    assert.equal((await save()).current, 'scene4')
    for (const [topic, id] of Object.entries({
      hammer: '07',
      temple: '09',
      arrival: '11',
      search: '13',
      who: '15',
      pressure: '16',
      name: '19',
      blackmail: '21',
      filed: '22',
    })) {
      if (['hammer', 'temple'].includes(topic)) await act('show-' + topic)
      await act('ask-' + topic)
      await heard('3.' + id)
      if (topic === 'pressure') {
        for (let n = 5; n; n--) {
          await page.click('.print:not([inert])')
          await page.waitForFunction(
            (n) => document.querySelectorAll('.print').length === n,
            n - 1,
          )
        }
        await heard('3.17')
      }
    }
    await act('pub')
    await heard('3.23')
    await act('mahoneys')
    await page.waitForURL('**/?chapter=4')
    assert.equal((await save()).current, 'scene5')
    await enter()
    await key('f')
    await wait('#walk[data-moving=false]')
    await key('f')
    await heard('4.02')
    for (const [topic, id] of Object.entries({
      talk: '03',
      diary: '05',
      lighter: '07',
      rakov: '09',
      office: '10',
    })) {
      await act('do-' + topic)
      await heard('4.' + id)
    }
    await wait('#walk[data-take=help]')
    await key('f')
    await heard('4.11')
    await wait('#walk[data-take=chase]')
    await key('f')
    await heard('4.12')
    for (const [action, id] of Object.entries({
      'do-challenge': '4.14',
      'do-arrest': '4.15',
      'do-custody': 'E.01',
      'do-thanks': 'E.02',
      listen: 'E.03',
      'do-room': 'E.05',
      'do-leave': 'E.06',
      'do-evening': null,
      'do-graham': 'E.07',
      'do-joe': 'E.09',
      'do-toast': 'E.10',
    })) {
      await act(action)
      if (id) await heard(id)
    }
    await act('do-last')
    await page.waitForFunction(
      () => document.querySelector('.closing video')?.currentTime > 0.1,
    )
    await wait('.final')
    assert((await save()).completed.includes('scene5'))
    assert.deepEqual(errors, [])
    for (const type of ['start', 'end', 'signal']) {
      const seen = events.filter((e) => e.event === type && ids.includes(e.id))
      assert.deepEqual(
        seen.map((e) => e.id),
        ids,
      )
      for (const e of seen) {
        if (type === 'start') {
          assert(e.announcement?.includes(script[e.id]), e.id)
          assert.equal(e.rate, 1)
          assert.equal(e.state, 'running')
          assert(!e.overlap)
          assert(e.caption.includes(script[e.id]), e.id + ' ' + e.caption)
        }
        if (type === 'end') assert(e.progress >= e.duration - 0.03)
      }
    }
    assert(!events.some((e) => e.event === 'stop' && ids.includes(e.id)))
    console.log('PASS', pass + 1, ids.length)
  }
} finally {
  await browser.close()
  await server.close()
}
