import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: Number(process.env.TEST_DPR ?? 1),
  })
  page.setDefaultTimeout(90000)
  await page.goto(server.resolvedUrls.local[0] + '?chapter=2')
  await page.tap('#enter')
  await page.waitForSelector('#walk')
  const shot = async (id) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + '/' + id + '.jpg' })
  }
  const hidden = async () => {
    await page.waitForSelector('#loc', { state: 'hidden' })
    assert(await page.isHidden('#tools [data-action=casefile]'))
    assert(await page.isVisible('#pause'))
    assert(await page.isVisible('#pad'))
    assert(await page.isVisible('#touchAct'))
  }
  const restored = async () => {
    await page.waitForSelector('#loc:visible')
    await page.waitForSelector('#tools [data-action=casefile]:visible')
    await page.waitForSelector('#touchwords:visible')
  }
  await restored()
  await shot('station-rest')
  await page.tap('#touchwords')
  await page.waitForSelector('#walk[data-moving=true]')
  // Read and activate Stop in the same frame, even on a software renderer.
  await page.waitForFunction(() => {
    if (
      getComputedStyle(document.querySelector('#loc')).visibility !== 'hidden'
    )
      return false
    const stop = document.querySelector('#touchAct')
    if (
      document.querySelector('#touchverb').innerText !== 'Stop' ||
      !stop.offsetWidth
    )
      return false
    stop.click()
    return true
  })
  await page.waitForSelector('#walk[data-moving=false]')
  await restored()
  await page.reload()
  await page.tap('#enter')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const cd = await page.context().newCDPSession(page)
  const pad = await page.locator('#pad').boundingBox()
  const x = pad.x + pad.width / 2,
    y = pad.y + pad.height / 2
  await cd.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y }],
  })
  await cd.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x, y: y - 35 }],
  })
  await page.waitForSelector('body.in-motion')
  await hidden()
  await shot('station-steer')
  await cd.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  })
  await restored()
  await cd.detach()
  console.log(
    'Portrait guided movement, Stop, landscape stick and HUD restoration passed',
  )
} finally {
  await browser.close()
  await server.close()
}
