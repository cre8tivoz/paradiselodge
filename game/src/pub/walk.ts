import { trackMovement } from '../movement.ts'
import type { Exhibit } from './case.ts'
import type { Subject } from './stewart.ts'
import { PerspectiveCamera, WebGLRenderer, Vector3 } from 'three'
import { open, route, spawn, bar, distance, type Point } from './layout.ts'
import { seat, intervention, escapeAt, escape, stepLength } from './blocking.ts'
import { Encounter, turnTo, type Phase } from './encounter.ts'
import { buildPub } from './set.ts'

const limit = (v: number, n: number) => Math.max(-n, Math.min(v, n))
export async function walk(
  chase: boolean,
  atBar: false | 'seated' | 'standing',
  focus: (moving: boolean, near: boolean, phase: Phase, arrow: string) => void,
  changed: (phase: Phase) => void,
  catchKen: () => void,
  lost: () => void,
  stepSound: (pan: number, volume: number) => void,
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
    'Mahoney’s. Walk with WASD or the stick, drag or use arrows to look. F assists.',
  )
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById('stage')!.prepend(canvas)
  const cam = new PerspectiveCamera(53, 1, 0.035, 40)
  const p = { ...spawn }
  if (chase || atBar) Object.assign(p, seat, { yaw: chase ? 0.12 : 1.19 })
  let autoTurn = !reduced
  const event = new Encounter(chase)
  if (atBar === 'seated' && !chase) event.standing = false
  const keys = new Set<string>(),
    taps = new Set<string>()
  let paused = true,
    request = 0,
    last = 0,
    stick = -1,
    sx = 0,
    sy = 0
  let drag: { id: number; x: number; y: number; total: number } | undefined
  let guide: Point[] | undefined,
    assist = false,
    stride = 0,
    clock = 0,
    height = event.standing ? 1.585 : 1.32,
    bob = 0
  let lastLook = -10,
    lastStep = -10
  let caught = false,
    talking = false,
    spoken = -10
  let subject: Subject | undefined
  let close = 0
  function frameBar(dt: number) {
    // Keep the player's position and heading. Back off the lens as soon as
    // they move or look away, before Joey crosses the aisle.
    const active =
      talking &&
      near() &&
      Math.abs(turnTo(p, bar)) < 0.32 &&
      (event.phase === 'bar' || event.phase === 'accusation')
    if (!active && !close && dt) return
    const amount = active ? 1 : 0
    close += (amount - close) * (reduced ? 1 : 1 - Math.exp(-dt * 6))
    if (Math.abs(amount - close) < 0.001) close = amount
    const compact =
      innerWidth > innerHeight &&
      (innerHeight <= 500 || matchMedia('(pointer:coarse)').matches)
    const range = Math.min(1, distance(p, bar) / 2.3)
    const seated = (1.585 - height) / 0.265
    const zoom = Math.max(1, (1.72 + 0.19 * seated) * range)
    cam.zoom = 1 + (zoom - 1) * close
    // Ease the framing with Miller's eye height as he sits. Keep Ken
    // clear of the title and beside the choices on a landscape phone.
    const side = compact ? 0.246 : 0
    const top = compact ? -0.016 : 0.128
    const bottom = compact ? -0.302 : cam.aspect < 0.8 ? -0.061 : -0.129
    const up = top + (bottom - top) * seated
    cam.setViewOffset(
      innerWidth,
      innerHeight,
      innerWidth * side * close,
      innerHeight * up * close,
      innerWidth,
      innerHeight,
    )
  }
  let lastBoot = 0,
    lastJoe = 0,
    lastKen = chase ? 6 : 0
  function footsteps() {
    const boot = Math.floor(stride / 0.69)
    if (boot > lastBoot) stepSound(boot % 2 ? 0.08 : -0.08, 0.62)
    lastBoot = boot
    const joe = intervention(event.fight),
      ken = escape(event.flight)
    const j = Math.floor(joe.metres / stepLength),
      k = Math.floor(ken.metres / stepLength)
    if (j > lastJoe) stepSound(-0.7 * Math.sin(turnTo(p, joe)), 0.9)
    if (k > lastKen) stepSound(-0.7 * Math.sin(turnTo(p, ken)), 0.84)
    lastJoe = j
    lastKen = k
  }
  const near = () =>
    event.phase === 'chase' ? event.canCatch(p) : distance(p, bar) < 2.7
  function draw() {
    cam.position.set(
      p.x,
      height + (reduced ? 0 : Math.sin(stride * 5) * 0.018 * bob),
      p.z,
    )
    cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
    world.pose(
      p,
      clock,
      event.fight,
      event.flight,
      event.help,
      event.phase === 'noise' ? event.elapsed : -1,
      clock - spoken,
      subject,
      height,
    )
    renderer.render(world.scene, cam)
    canvas.dataset.position = [p.x, p.z].map((v) => v.toFixed(3)).join(',')
    trackMovement(canvas.dataset.position)
    canvas.dataset.yaw = p.yaw.toFixed(3)
    canvas.dataset.take = event.phase
    canvas.dataset.flight = event.flight.toFixed(2)
    canvas.dataset.moving = String(!!guide)
    canvas.dataset.draws = String(renderer.info.render.calls)
    const d = turnTo(p, event.target)
    focus(
      !!guide,
      near(),
      event.phase,
      Math.abs(d) < 0.48 ? '' : d > 0 ? '←' : '→',
    )
  }
  function resize() {
    cam.aspect = innerWidth / innerHeight
    cam.fov = cam.aspect < 0.8 ? 73 : cam.aspect > 2 ? 52 : 58
    frameBar(0)
    renderer.setDrawingBufferSize(
      innerWidth,
      innerHeight,
      Math.min(
        devicePixelRatio,
        1.65,
        Math.sqrt(
          (matchMedia('(pointer:coarse)').matches ? 850000 : 1850000) /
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
  function takeOver() {
    assist = false
    guide = undefined
    lastLook = clock
  }
  function move(dx: number, dz: number) {
    const allowed = (x: number, z: number) => {
      if (!open({ x, z })) return false
      const joe = intervention(event.fight)
      return (
        distance({ x, z }, joe) > 0.46 ||
        distance({ x, z }, joe) > distance(p, joe)
      )
    }
    if (allowed(p.x + dx, p.z)) p.x += dx
    if (allowed(p.x, p.z + dz)) p.z += dz
  }
  function tick(time: number) {
    request = 0
    if (paused || document.hidden) return
    const ms = time - last
    // Let an idle room breathe without running the phone at 120 frames/s.
    const busy =
      guide ||
      assist ||
      keys.size ||
      taps.size ||
      sx ||
      sy ||
      drag ||
      (event.phase !== 'bar' && event.elapsed < 5) ||
      clock - spoken < 1.5
    if (ms < (busy ? 12 : 38)) {
      request = requestAnimationFrame(tick)
      return
    }
    const dt = Math.min(0.1, ms / 1000)
    last = time
    clock += dt
    const held = (k: string) => Number(keys.has(k) || taps.has(k))
    const side = sx + held('KeyD') - held('KeyA'),
      f = sy + held('KeyW') - held('KeyS')
    const yaw = held('ArrowLeft') - held('ArrowRight'),
      pitch = held('ArrowUp') - held('ArrowDown')
    const walking = !!(side || f)
    const before = { ...p }
    if (yaw || pitch) {
      takeOver()
      p.yaw += dt * 2.38 * yaw
      p.pitch = limit(p.pitch + dt * 1.36 * pitch, 1.25)
    }
    if (walking) {
      guide = undefined
      if (event.phase !== 'chase' || Math.abs(side) > 0.1 || f < 0)
        assist = false
      const speed = event.phase === 'chase' ? 3.75 : 2.32
      const d = (dt * speed) / Math.max(1, Math.hypot(side, f))
      // While tracking a runner behind the bar, forward follows the aisle.
      // Any look or strafe immediately restores fully manual movement.
      const heading =
        assist && event.phase === 'chase'
          ? Math.atan2(p.x + 0.25, Math.max(0.1, p.z + 3.29))
          : p.yaw
      move(
        d * (Math.cos(heading) * side - Math.sin(heading) * f),
        -d * (Math.sin(heading) * side + Math.cos(heading) * f),
      )
    }
    taps.clear()
    const goal = guide?.[0]
    if (goal) {
      const d = distance(goal, p),
        step = dt * (event.phase === 'chase' ? 3.42 : 1.9)
      const k = Math.min(1, step / Math.max(0.001, d))
      move((goal.x - p.x) * k, (goal.z - p.z) * k)
      if (distance(goal, p) < 0.015) guide!.shift()
      else if (distance(p, before) < 0.001) guide = undefined
    }
    const delta = distance(before, p)
    if (delta > 0.001) {
      talking = false
      event.standing = true
      lastStep = clock
      stride += delta
    }
    bob += (Math.min(1, delta / (dt * 1.65)) - bob) * Math.min(1, dt * 10)
    const phase = event.phase
    event.step(
      dt,
      p,
      walking || !!goal,
      Math.min(
        0.76,
        Math.atan(cam.aspect * Math.tan((cam.fov * Math.PI) / 360)) * 0.86,
      ),
    )
    if (phase !== event.phase) {
      if (event.phase !== 'separate') assist = false
      if (event.phase === 'chase') {
        assist =
          autoTurn && !drag && !yaw && !walking && clock - lastLook > 0.25
        if (guide) guide = route(p, true)
      }
      changed(event.phase)
    }
    // A hands-off turn is just an assist. Looking, walking or dragging always wins.
    if (
      (event.phase === 'noise' || event.phase === 'warning') &&
      autoTurn &&
      !drag &&
      !walking &&
      !guide &&
      event.elapsed > 0.84 &&
      clock - lastLook > event.elapsed &&
      clock - lastStep > 0.52
    )
      assist = true
    if (assist) {
      const face = turnTo(p, event.target)
      const d =
        guide && event.phase === 'bar'
          ? face * Math.min(1, Math.max(0, (3.7 - p.z) / 3.3))
          : face
      const steering = event.phase === 'chase'
      const slow = steering ? 9 : 6
      const delta = limit(
        d * (1 - Math.exp(-dt * slow)),
        dt * (steering ? 4.5 : 3.5),
      )
      p.yaw += reduced ? d : delta
      const angle =
        event.phase === 'bar'
          ? -0.048
          : event.phase === 'chase'
            ? -0.105
            : event.phase === 'warning'
              ? -0.055
              : -0.13
      p.pitch += (angle - p.pitch) * (reduced ? 1 : 1 - Math.exp(-dt * 6))
      if (Math.abs(d) < 0.015 && !steering && !guide) assist = false
      if (steering && event.flight > escapeAt && !guide && clock - lastStep > 2)
        assist = false
    }
    if (
      guide &&
      !guide.length &&
      (!assist || Math.abs(turnTo(p, event.target)) < 0.045)
    )
      guide = undefined
    if (talking && !near()) talking = false
    const targetHeight = event.standing ? 1.585 : 1.32
    height += (targetHeight - height) * (reduced ? 1 : 1 - Math.exp(-dt * 7))
    frameBar(dt)
    footsteps()
    if (event.canCatch(p) && !caught) {
      caught = true
      draw()
      catchKen()
    } else draw()
    if (!paused) request = requestAnimationFrame(tick)
  }
  function wake() {
    if (!request && !paused && !document.hidden) {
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
        takeOver()
        p.pitch = 0
        assist = true
        wake()
      }
    },
    opts,
  )
  window.addEventListener('keyup', (e) => keys.delete(e.code), opts)
  window.addEventListener(
    'blur',
    () => {
      release()
      wake()
    },
    opts,
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      release()
      wake()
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

    takeOver()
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
    // Only the floor is a destination. Clicking scenery never advances the story.
    const rect = canvas.getBoundingClientRect()
    const ray = new Vector3(
      ((e.clientX - rect.left) * 2) / rect.width - 1,
      1 - ((e.clientY - rect.top) * 2) / rect.height,
      0.5,
    )
      .unproject(cam)
      .sub(cam.position)
      .normalize()
    if (ray.y >= -0.05) return
    const point = cam.position
      .clone()
      .addScaledVector(ray, -cam.position.y / ray.y)
    if (!open(point)) return
    for (let i = 1; i <= 24; i++)
      if (
        !open({
          x: p.x + ((point.x - p.x) * i) / 24,
          z: p.z + ((point.z - p.z) * i) / 24,
        })
      )
        return
    takeOver()
    guide = [point]
    wake()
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
    phase: () => event.phase,
    get autoTurn() {
      return autoTurn
    },
    set autoTurn(on: boolean) {
      autoTurn = on
      if (!on) takeOver()
    },
    follow() {
      if (guide) takeOver()
      else {
        guide = route(p, event.phase === 'chase')
        assist = true
      }
      draw()
      wake()
    },
    talk(standing: boolean, topic?: Exhibit) {
      subject = topic
      if (!talking || event.standing !== standing) {
        assist = autoTurn
        event.standing = standing
        guide = undefined
      }
      talking = true
      if (reduced) {
        height = standing ? 1.585 : 1.32
        frameBar(0)
      }
      spoken = clock
    },
    holdSpeech(phase: Phase, done: Promise<boolean>) {
      event.speech = 'pending'
      void done.then((heard) => {
        if (event.phase === phase) event.speech = heard ? 'finished' : 'silent'
      })
    },
    accusation() {
      if (event.phase === 'bar') {
        talking = true
        event.change('accusation')
        spoken = clock
        subject = 'office'
        changed('accusation')
      }
    },
    intervene() {
      if (event.phase === 'separate' || event.phase === 'help') event.respond()
      if (event.phase === 'noise' || event.phase === 'warning') assist = true
    },
    pause(on: boolean) {
      paused = on
      if (on) release()
      else {
        draw()
        wake()
      }
    },
  }
}
