import { trackMovement } from '../movement.ts'
import { portraitFrames } from '../dialogue/performance.ts'
import { PerspectiveCamera, WebGLRenderer, Vector3, PCFShadowMap } from 'three'
import { stationSet } from './set.ts'
import {
  points,
  distance,
  path,
  open,
  spawn,
  visible,
  type Point,
} from './layout.ts'
import type { Site, Task } from './progress.ts'

const limit = (v: number, n: number) => Math.max(-n, Math.min(v, n))
export async function walkCID(
  done: Set<Task>,
  suggest: () => Site,
  focus: (
    site: Site,
    x: number,
    y: number,
    near: boolean,
    moving: boolean,
    interview: boolean,
  ) => void,
  select: () => void,
  lost: () => void,
) {
  const pad = document.getElementById('pad')!
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
  if (!context) return
  const renderer = new WebGLRenderer({ canvas, context, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const world = await stationSet(done)
  canvas.id = 'walk'
  canvas.setAttribute(
    'aria-label',
    'St Kilda CID. Walk with WASD, look with arrows, E for the next lead.',
  )
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById('stage')!.prepend(canvas)
  const cam = new PerspectiveCamera(53, 1, 0.035, 35),
    p = { ...spawn }
  let preferred: Site | undefined,
    guide: { site: Site; route: Point[] } | undefined
  let paused = true,
    request = 0,
    last = 0,
    stick = -1,
    sx = 0,
    sy = 0
  let drag: { id: number; x: number; y: number; total: number } | undefined
  const keys = new Set<string>(),
    taps = new Set<string>()
  const hits: {
    site: Site
    x: number
    y: number
    near: boolean
    score: number
  }[] = []
  const interview = () => p.x > 2.2 && p.z > -0.27
  function draw(moving = false) {
    cam.position.set(p.x, 1.57, p.z)
    cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
    world.update(p.x, p.z, moving && !reduced)
    renderer.render(world.scene, cam)
    canvas.dataset.draws = String(renderer.info.render.calls)
    canvas.dataset.moving = String(!!guide)
    canvas.dataset.position = [p.x, p.z].map((v) => v.toFixed(3)).join(',')
    trackMovement(canvas.dataset.position)
    hits.length = 0
    if (guide) return focus(guide.site, -1, -1, false, true, interview())
    for (const site of Object.keys(points) as Site[]) {
      if ((site === 'guest' && !done.has('identified')) || !visible(p, site))
        continue
      const [x, y, z] = points[site].target
      const v = new Vector3(x, y, z).project(cam)
      if (Math.abs(v.x) > 0.94 || Math.abs(v.y) > 0.78 || Math.abs(v.z) > 1)
        continue
      const near =
        Math.hypot(x - p.x, z - p.z) <
        (site === 'guest' ? 2.37 : site === 'board' ? 1.94 : 1.6)
      hits.push({
        site,
        x: ((1 + v.x) * innerWidth) / 2,
        y: ((1 - v.y) * innerHeight) / 2,
        near,
        score: Math.hypot(v.x * cam.aspect, v.y),
      })
    }
    const best =
      hits.find((h) => h.site === preferred) ??
      hits.sort((a, b) => a.score - b.score)[0]
    if (best) focus(best.site, best.x, best.y, best.near, false, interview())
    else focus(suggest(), -1, -1, false, false, interview())
  }
  function resize() {
    cam.aspect = innerWidth / innerHeight
    cam.fov = cam.aspect < 0.8 ? 67 : cam.aspect > 2 ? 52 : 58
    cam.updateProjectionMatrix()
    renderer.setDrawingBufferSize(
      innerWidth,
      innerHeight,
      Math.min(
        devicePixelRatio,
        1.75,
        Math.sqrt(
          (matchMedia('(pointer:coarse)').matches ? 1050000 : 2100000) /
            (innerWidth * innerHeight),
        ),
      ),
    )
    draw()
  }
  function release() {
    guide = drag = undefined
    keys.clear()
    taps.clear()
    stick = -1
    sx = sy = 0
    pad.style.removeProperty('--dx')
    pad.style.removeProperty('--dy')
    cancelAnimationFrame(request)
    request = 0
  }
  function tick(time: number) {
    request = 0
    if (paused) return
    const dt = Math.min(0.085, Math.max(0.009, (time - last) / 1000))
    last = time
    if (keys.size || taps.size || sx || sy) {
      guide = preferred = undefined
      const held = (k: string) => Number(keys.has(k) || taps.has(k))
      const side = sx + held('KeyD') - held('KeyA'),
        f = sy + held('KeyW') - held('KeyS')
      const d = (dt * 1.9) / Math.max(1, Math.hypot(side, f))
      const x = p.x + d * (Math.cos(p.yaw) * side - Math.sin(p.yaw) * f)
      const z = p.z - d * (Math.sin(p.yaw) * side + Math.cos(p.yaw) * f)
      if (open({ x, z: p.z })) p.x = x
      if (open({ x: p.x, z })) p.z = z
      p.yaw += dt * 1.85 * (held('ArrowLeft') - held('ArrowRight'))
      p.pitch = limit(
        p.pitch + dt * 1.26 * (held('ArrowUp') - held('ArrowDown')),
        1.3,
      )
      taps.clear()
    }
    if (guide) {
      const { site, route } = guide
      const [x, y, z] = points[site].target
      const goal = route[0]
      const yaw = goal
        ? Math.atan2(p.x - goal.x, p.z - goal.z)
        : Math.atan2(p.x - x, p.z - z)
      const pitch = goal
        ? -0.12
        : Math.atan2(y - 1.57, Math.hypot(x - p.x, z - p.z))
      const turn = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw))
      const speed = dt * (reduced ? 2.7 : 3.45)
      p.yaw += limit(turn, speed)
      p.pitch += limit(pitch - p.pitch, dt * 1.6)
      if (goal && Math.abs(turn) < 1.04) {
        const d = distance(goal, p),
          step = dt * 2.45
        if (d < step) {
          p.x = goal.x
          p.z = goal.z
          route.shift()
        } else {
          p.x += ((goal.x - p.x) * step) / d
          p.z += ((goal.z - p.z) * step) / d
        }
      } else if (
        !goal &&
        Math.abs(turn) <= speed &&
        Math.abs(p.pitch - pitch) < 0.001
      ) {
        preferred = site
        guide = undefined
      }
    }
    const moving = !!(guide || keys.size || sx || sy)
    draw(moving)
    if (moving) request = requestAnimationFrame(tick)
  }
  function wake() {
    if (!request && !paused) {
      last = performance.now()
      request = requestAnimationFrame(tick)
    }
  }
  const abort = new AbortController(),
    opts = { signal: abort.signal }
  if (!reduced)
    portraitFrames(abort.signal, () => {
      if (!paused) return
      world.update(p.x, p.z, false)
      renderer.render(world.scene, cam)
    })
  window.addEventListener(
    'keydown',
    (e) => {
      if (paused || e.altKey || e.ctrlKey || e.metaKey) return
      if (
        [
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ArrowUp',
          'ArrowDown',
          'ArrowRight',
          'ArrowLeft',
        ].includes(e.code)
      ) {
        e.preventDefault()
        keys.add(e.code)
        if (!e.repeat) taps.add(e.code)
        wake()
      } else if (e.key === 'Home') {
        release()
        p.pitch = 0
        draw()
      }
    },
    opts,
  )
  window.addEventListener('keyup', (e) => keys.delete(e.code), opts)
  window.addEventListener(
    'blur',
    () => {
      release()
      if (!paused) draw()
    },
    opts,
  )
  window.addEventListener('resize', resize, opts)
  function steer(e: PointerEvent) {
    const b = pad.getBoundingClientRect(),
      r = b.width * 0.36
    const x = (e.clientX - b.left - b.width / 2) / r,
      y = (e.clientY - b.top - b.height / 2) / r
    const l = Math.max(1, Math.hypot(x, y))
    sx = x / l
    sy = -y / l
    pad.style.setProperty('--dx', sx * r + 'px')
    pad.style.setProperty('--dy', -sy * r + 'px')
    wake()
  }
  pad.onpointerdown = (e) => {
    if (paused || stick !== -1) return
    e.preventDefault()
    stick = e.pointerId
    pad.setPointerCapture(stick)
    steer(e)
  }
  pad.onpointermove = (e) => {
    if (stick === e.pointerId) steer(e)
  }
  pad.onpointercancel =
    pad.onpointerup =
    pad.onlostpointercapture =
      (e: PointerEvent) => {
        if (stick === e.pointerId) {
          stick = -1
          sx = sy = 0
          pad.style.removeProperty('--dx')
          pad.style.removeProperty('--dy')
        }
      }
  canvas.onpointerdown = (e) => {
    if (paused || drag || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, total: 0 }
  }
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
    drag.total += Math.hypot(dx, dy)
    if (drag.total < 5) return
    guide = preferred = undefined
    const rate =
      (e.pointerType === 'touch' ? -1.9 : 1.9) /
      Math.max(390, Math.min(innerWidth, innerHeight))
    p.yaw += dx * rate
    p.pitch = limit(p.pitch + dy * rate, 1.3)
    wake()
  }
  canvas.onpointercancel = canvas.onlostpointercapture = () => {
    drag = undefined
  }
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    const tap = drag.total < 5
    drag = undefined
    if (!tap) return
    if (guide) {
      release()
      draw()
      return
    }
    const hit = hits
      .map((h) => ({ ...h, d: Math.hypot(h.x - e.clientX, h.y - e.clientY) }))
      .sort((a, b) => a.d - b.d)[0]
    if (!hit || hit.d > Math.max(44, innerHeight * 0.1)) return
    preferred = hit.site
    draw()
    select()
  }
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      abort.abort()
      release()
      paused = true
      pad.onpointerdown =
        pad.onpointermove =
        pad.onpointercancel =
        pad.onpointerup =
        pad.onlostpointercapture =
          null
      renderer.dispose()
      canvas.remove()
      lost()
    },
    { once: true },
  )
  resize()
  return {
    pause(on: boolean) {
      paused = on
      if (on) release()
      else draw()
    },
    go(site: Site) {
      release()
      const goal = points[site].at
      const route = path(p, goal)
      if (!route.length) return
      if (distance(goal, p) < 0.02) route.length = 0
      guide = { site, route }
      draw()
      wake()
    },
    stop() {
      release()
      draw()
    },
  }
}
