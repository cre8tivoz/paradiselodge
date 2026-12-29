import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { monitor } from './audio-monitor.mjs'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  console.log(browser.version())
  const page = await browser.newPage({
    viewport: { width: 1024, height: 640 },
    deviceScaleFactor: Number(process.env.TEST_DPR ?? 1),
  })
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(monitor)
  const open = (q) => page.goto(server.resolvedUrls.local[0] + '?chapter=' + q)
  for (const chapter of [2, 3, 4]) {
    await open(chapter)
    await page.click('#enter')
    await page.waitForFunction(() => window.signalAt)
    const ms = await page.evaluate(() => window.signalAt - window.entered)
    console.log(chapter, ms, 'ms to signal')
    assert(ms >= 0 && ms < 250)
  }
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  const act = (a) => page.click('[data-action="' + a + '"]:visible')
  // Moretti's answer must wait for its audio, even if Miller has already
  // finished and the player is using the keyboard to select another topic.
  let releaseAnswer
  const joeyReady = new Promise((resolve) => {
    releaseAnswer = resolve
  })
  await page.route(
    '**/03-joey-manager.mp3',
    async (route) => {
      await joeyReady
      await route.continue()
    },
    { times: 1 },
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.click('#enter')
  await page.click('#advisory button')
  await page.click('#enter')
  await page.waitForSelector('#dateline', { state: 'hidden' })
  await page.keyboard.press('q')
  await act('choose-desk')
  await page.waitForFunction(() => finished.includes('02-graham-who-inside'))
  await page.keyboard.press('2')
  assert.match(await page.innerText('#modal'), /Who’s inside/)
  assert.doesNotMatch(await page.innerText('#modal'), /She manages/)
  assert(await page.isDisabled('[data-action=choose-again]'))
  releaseAnswer()
  await page.waitForFunction(() => output['03-joey-manager'] !== undefined)
  assert.match(await page.innerText('#modal'), /She manages/)
  assert(await page.isEnabled('[data-action=choose-again]'))
  await act('choose-again')
  await act('choose-rosie')
  await page.click('.skip-question')
  await page.waitForFunction(() => finished.includes('05-joey-found-crystal'))
  assert.equal(
    await page.evaluate(
      () => starts.filter((id) => id === '05-joey-found-crystal').length,
    ),
    1,
  )
  await act('choose-again')
  await act('choose-leave')
  await page.waitForFunction(() => output['06-graham-minute'] !== undefined)
  assert.match(await page.innerText('.parting-line'), /Give me a minute/)
  assert.equal(await page.locator('#game').evaluate((game) => game.inert), false)
  await page.waitForFunction(() => finished.includes('06-graham-minute'))
  await page.waitForSelector('.parting-line', { state: 'detached' })
  console.log('Moretti delayed reply, keyboard guard, skip and departure passed')

  const hammer = async () => {
    await open('3&scene=interview')
    await act('show-hammer')
    await act('ask-hammer')
  }
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  await page.route(
    '**/3.07.mp3',
    async (r) => {
      await gate
      await r.continue()
    },
    { times: 1 },
  )
  await hammer()
  await page.waitForFunction(() => finished.includes('3.06'))
  await page.waitForTimeout(900)
  assert(await page.isHidden('#exchange [data-reply]'))
  assert(await page.isDisabled('[data-action=show-temple]'))
  release()
  await page.waitForFunction(() => output['3.07'] !== undefined)
  assert(await page.isVisible('#exchange [data-reply]'))
  assert(await page.isVisible('#exchange .asked'))
  let late
  const stall = new Promise((resolve) => {
    late = resolve
  })
  await page.route(
    '**/3.06.mp3',
    async (r) => {
      await stall
      await r.continue()
    },
    { times: 1 },
  )
  await hammer()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(9000)
  assert(await page.isHidden('#exchange [data-reply]'))
  await act('dismiss')
  await page.waitForSelector('#exchange [data-reply]')
  late()
  await page.waitForFunction(() => finished.includes('3.07'))
  assert(!(await page.evaluate(() => starts.includes('3.06'))))
  await page.route('**/3.07.mp3', (r) => r.abort(), { times: 1 })
  await hammer()
  await page.click('.skip-question')
  await page.waitForSelector('#exchange [data-reply]')
  assert(await page.isEnabled('[data-action=show-temple]'))
  let attempts = 0
  await page.route('**/prahran-laneway.mp3', (r) =>
    ++attempts <= 2 ? r.abort() : r.continue(),
  )
  await open('3')
  await page.click('#enter')
  await page.waitForFunction(() => output['prahran-laneway'] !== undefined)
  assert.equal(attempts, 3)
  assert.deepEqual(errors, [])
  console.log(
    'Delayed reply, paused deadline, timeout, missing clip and music recovery passed',
  )
  await page.unroute('**/prahran-laneway.mp3')
  let fail = 0
  await page.route('**/prahran-laneway.mp3', (r) =>
    ++fail === 1 ? r.abort() : r.continue(),
  )
  await open('3')
  await page.waitForSelector('#enter')
  assert.equal(fail, 2)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => output['prahran-laneway'] !== undefined)
  await page.unroute('**/prahran-laneway.mp3')
  let resume
  const slow = new Promise((resolve) => {
    resume = resolve
  })
  await page.route('**/prahran-laneway.mp3', async (r) => {
    await slow
    await r.continue()
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open('3')
  await page.click('#enter')
  for (let i = 0; i < 4; i++) await page.keyboard.press('f')
  await page.waitForSelector('#lane-radio')
  await page.keyboard.press('f')
  await page.keyboard.press('f')
  assert(await page.isHidden('.custody-call'))
  await act('praise')
  await page.keyboard.press('f')
  resume()
  await page.waitForFunction(() => output['interview-tape'] !== undefined)
  assert(!(await page.evaluate(() => starts.includes('prahran-laneway'))))
  console.log('Transient score failure, Enter, rapid turn and late cut passed')

  const blocked = await browser.newPage()
  await blocked.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
    window.contexts = []
    document.addEventListener(
      'click',
      () => {
        window.gesture = true
      },
      true,
    )
    window.AudioContext = class extends AudioContext {
      constructor() {
        super()
        window.contexts.push(this)
        void this.suspend()
      }
      resume() {
        return window.gesture ? super.resume() : Promise.resolve()
      }
    }
  })
  await blocked.goto(
    server.resolvedUrls.local[0] + '?chapter=3&scene=interview',
  )
  await blocked.waitForSelector('#resume-audio')
  assert(await blocked.isHidden('[data-speaking]'))
  await blocked.click('#resume-audio')
  await blocked.waitForFunction(
    () => contexts.length === 2 && contexts.every((c) => c.state === 'running'),
  )
  await blocked.waitForSelector('[data-speaking]')
  await blocked.keyboard.press('n')
  await blocked.waitForFunction(() =>
    contexts.every((c) => c.state === 'suspended'),
  )
  await blocked.keyboard.press('n')
  await blocked.waitForFunction(() =>
    contexts.every((c) => c.state === 'running'),
  )
  await blocked.close()
  console.log('Blocked interview and case file recovery passed')

  await page.evaluate(() =>
    localStorage.setItem(
      'paradise-lodge.audio',
      JSON.stringify({ muted: true }),
    ),
  )
  for (const order of ['dlr', 'drl', 'ldr', 'lrd', 'rdl', 'rld']) {
    await open('4')
    await page.click('#enter')
    await page.keyboard.press('f')
    await act('do-talk')
    for (const letter of order) {
      const key = { d: 'diary', l: 'lighter', r: 'rakov' }[letter]
      await act('show-' + key)
      await act('do-' + key)
      assert(await page.isVisible('[data-reply]'))
    }
    assert(await page.isVisible('[data-action=do-office]'))
  }
  for (const action of ['do-office', 'noise', 'turn', 'help', 'pursue'])
    await act(action)
  await page.keyboard.press('f')
  for (const action of [
    'do-challenge',
    'do-arrest',
    'do-custody',
    'do-steps',
    'do-thanks',
    'listen',
    'do-room',
    'do-leave',
    'do-evening',
    'do-graham',
    'do-joe',
    'do-toast',
    'do-last',
    'finish',
  ])
    await act(action)
  assert(await page.isVisible('.final'))
  assert.deepEqual(await page.evaluate(() => starts), [])
  assert.deepEqual(errors, [])
  console.log('All six question orders and silent illustrated credits passed')
} finally {
  await browser.close()
  await server.close()
}
