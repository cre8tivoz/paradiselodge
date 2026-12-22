import { PerspectiveCamera, WebGLRenderer } from 'three'
import {
  open,
  route,
  spawn,
  bar,
  door,
  distance,
  type Point,
} from './layout.ts'
import {
  bearing,
  ease,
  escape,
  mix,
  seat,
  splitAt,
  escapeAt,
} from './blocking.ts'
import { buildPub } from './set.ts'
const limit = (v: number, n: number) => Math.max(-n, Math.min(v, n))
export async function walk(
  chase: boolean,
  atBar: boolean,
  focus: (moving: boolean, near: boolean) => void,
  act: () => void,
  lost: () => void,
) {
  const pad = document.getElementById('pad')!
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
  if (!context) return
  const renderer = new WebGLRenderer({ canvas, context })
  const world = await buildPub().catch((error) => {
    renderer.dispose()
    throw error
  })
  canvas.id = 'walk'
  canvas.setAttribute(
    'aria-label',
    'Mahoney’s. WASD moves, arrows look, F approaches Stewart.',
  )
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById('stage')!.prepend(canvas)
  const cam = new PerspectiveCamera(53, 1, 0.035, 40)
  const p = { ...spawn }
  if (chase || atBar) Object.assign(p, seat, { yaw: 1.21 })
  else if (innerWidth < innerHeight) p.yaw = 0.18
  let fight = chase ? splitAt : -1,
    flight = chase ? escapeAt : -1,
    help = chase ? 2 : -1
  let view: 'play' | 'split' | 'help' | 'turn' = 'play'
  let ready: (() => void) | undefined
  if (chase) p.yaw = 0.12
  let tracking = chase,
    guide: Point[] | undefined,
    stride = 0,
    clock = 0,
    settle = 0
  function near() {
    return chase
      ? flight >= escapeAt && distance(p, door) < 1.85
      : distance(p, bar) < 2.7
  }
  function draw() {
    const staged = view !== 'play'
    const rise = help < 0 ? 0 : ease(help / 0.48)
    const pan = ease(fight / 0.83)
    let yaw = p.yaw,
      pitch = p.pitch,
      height = 1.585
    if (staged) {
      height = mix(1.305, 1.585, rise)
      yaw = mix(1.21, bearing, pan)
      pitch = mix(0.053, -0.089 - 0.065 * rise, pan)
      if (view === 'turn') {
        yaw = mix(bearing, 1.21, ease(flight / 0.79))
        pitch = mix(-0.154, -0.05, ease(flight / 0.78))
      }
    }
    cam.position.set(
      p.x,
      height + (reduced || staged ? 0 : Math.sin(stride * 5) * 0.019),
      p.z,
    )
    cam.rotation.set(pitch, yaw, 0, 'YXZ')
    world.pose(p, clock, fight, flight, help)
    canvas.dataset.take = view
    canvas.dataset.flight = flight.toFixed(2)
    renderer.render(world.scene, cam)
    canvas.dataset.position = [p.x, p.z].map((v) => v.toFixed(3)).join(',')
    canvas.dataset.moving = String(!!guide)
    canvas.dataset.draws = String(renderer.info.render.calls)
    focus(!!guide, near())
  }
  let paused = true,
    request = 0,
    last = 0,
    stick = -1,
    sx = 0,
    sy = 0
  let drag: { id: number; x: number; y: number; total: number } | undefined
  const keys = new Set<string>(),
    taps = new Set<string>()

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
    if (paused && view === 'play') return
    const dt = Math.min(0.1, Math.max(0.009, (time - last) / 1000))
    last = time
    if (fight >= 0 && !reduced) fight += dt
    if (help >= 0 && !reduced) help += dt
    if (flight >= 0 && !reduced) flight += dt
    if (view !== 'play') {
      draw()
      const done =
        view === 'split'
          ? fight >= splitAt
          : view === 'help'
            ? help >= 0.55
            : flight >= 0.8
      if (done && ready) {
        const doneFn = ready
        ready = undefined
        doneFn()
      }
      if (
        paused &&
        !reduced &&
        ((view === 'split' && fight < 4.45) ||
          (view === 'help' && help < 1.23) ||
          view === 'turn')
      )
        request = requestAnimationFrame(tick)
      return
    }
    const before = { ...p }
    const steering = keys.size || taps.size || sx || sy
    if (steering || drag) tracking = false
    if (
      tracking &&
      chase &&
      flight < escapeAt &&
      !steering &&
      !drag &&
      !guide
    ) {
      const k = escape(flight)
      p.yaw = Math.atan2(p.x - k.x, p.z - k.z)
      p.pitch = -0.063
    }
    if (keys.size || taps.size || sx || sy) {
      guide = undefined
      const held = (k: string) => Number(keys.has(k) || taps.has(k))
      const side = sx + held('KeyD') - held('KeyA'),
        f = sy + held('KeyW') - held('KeyS')
      const d = (dt * 2.35) / Math.max(1, Math.hypot(side, f))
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
      const goal = guide[0]
      if (goal) {
        const d = distance(goal, p),
          step = dt * 1.86
        if (d <= step) {
          p.x = goal.x
          p.z = goal.z
          guide.shift()
        } else {
          p.x += ((goal.x - p.x) * step) / d
          p.z += ((goal.z - p.z) * step) / d
        }
      }
    }
    stride += distance(before, p)

    if (guide) {
      const target = chase ? escape(flight) : bar
      const blend = chase ? 1 : Math.min(1, Math.max(0, (3.7 - p.z) / 3.3))
      const angle =
        Math.atan2(p.x - target.x, p.z - target.z) * blend +
        (1 - blend) * (cam.aspect < 0.95 ? 0.18 : 0)
      const d = angle - p.yaw
      const k = reduced ? 1 : 1 - Math.exp(-dt * 6)
      p.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * k
      p.pitch += ((chase ? 0.004 : -0.055) - p.pitch) * k
      if (
        !guide.length &&
        (!chase || flight >= escapeAt) &&
        Math.abs(Math.sin(d / 2)) < 0.012
      )
        guide = undefined
    }
    clock += dt
    settle = Math.max(0, settle - dt)
    draw()
    if (
      guide ||
      keys.size ||
      sx ||
      sy ||
      settle > 0 ||
      (chase && !reduced && flight < 4.45)
    )
      request = requestAnimationFrame(tick)
  }
  function wake() {
    if (!request && (!paused || view !== 'play')) {
      last = performance.now()
      request = requestAnimationFrame(tick)
    }
  }
  const abort = new AbortController(),
    opts = { signal: abort.signal }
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
      if (!paused || view !== 'play') {
        draw()
        wake()
      }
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

    guide = undefined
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
    act()
  }

  function dispose() {
    abort.abort()
    release()
    paused = true
    pad.onpointerdown =
      pad.onpointermove =
      pad.onpointercancel =
      pad.onpointerup =
      pad.onlostpointercapture =
        null
    world.dispose()
    renderer.dispose()
    canvas.remove()
  }
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      dispose()
      lost()
    },
    { signal: abort.signal },
  )
  resize()
  return {
    dispose,
    near,
    moving: () => !!guide,
    follow() {
      const stop = !!guide
      release()
      if (!stop) guide = route(p, chase)
      draw()
      wake()
    },
    stage(take: 'split' | 'help' | 'turn', done: () => void) {
      release()
      Object.assign(p, seat)
      paused = true
      view = take
      ready = done
      if (take === 'split') fight = reduced ? splitAt : 0
      if (take === 'help') help = reduced ? 0.95 : 0
      if (take === 'turn') flight = reduced ? escapeAt : 0
      draw()
      wake()
    },
    pause(on: boolean, pursuit: boolean) {
      view = 'play'
      ready = undefined
      if (chase !== pursuit) {
        chase = pursuit
        tracking = true
        p.yaw = reduced ? 0.12 : 1.21
        p.pitch = -0.06
      }
      paused = on
      if (on) release()
      else {
        settle = reduced ? 0 : 1.1
        draw()
        wake()
      }
    },
  }
}
