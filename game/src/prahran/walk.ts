import { trackMovement } from '../movement.ts'
import { portraitFrames } from '../dialogue/performance.ts'
import { smooth } from '../cid/moretti.ts'
import { PerspectiveCamera, Vector3, WebGLRenderer, PCFShadowMap } from 'three'
import { buildStreet } from './set.ts'
import {
  distance,
  spawn,
  gate,
  route,
  open,
  phase,
  laneView,
  custodyView,
  inSight,
  lead,
  type Point,
} from './layout.ts'
const limit = (v: number, n: number) => Math.max(-n, Math.min(v, n))
export async function chaseView(
  focus: (where: string, moving: boolean) => void,
  arrived: () => void,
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
  const world = await buildStreet()
  canvas.id = 'walk'
  canvas.setAttribute(
    'aria-label',
    'Prahran. WASD moves, arrows look, E follows Rakov.',
  )
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById('stage')!.prepend(canvas)
  const cam = new PerspectiveCamera(53, 1, 0.035, 50),
    p = { ...spawn }

  let guide: Point[] | undefined
  let metres = 0,
    target = 0,
    settling = 0,
    stride = 0,
    ready = false,
    searching = false,
    turning = false,
    noticed = false,
    reaction = 0,
    closeUp = false,
    elapsed = 0,
    baseFov = 58,
    lean = 0
  const spotted = () => inSight(p.yaw, p.pitch, cam.aspect)
  world.victor(0, 0, 0)
  let entry = reduced ? 1 : 0
  let paused = true,
    request = 0,
    last = 0,
    stick = -1,
    sx = 0,
    sy = 0
  let drag: { id: number; x: number; y: number; total: number } | undefined
  const keys = new Set<string>(),
    taps = new Set<string>()

  // Keep Miller at the fence. A change in focal length brings Joey closer
  // without moving the camera through the rail or either actor.
  const closeDuration = 3.45
  const joey = new Vector3(0.6, 0.945, -18.404)
  const eye = new Vector3(gate.x, 1.76, -16.842)
  const centre = joey.clone().sub(eye)
  const closeYaw = Math.atan2(-centre.x, -centre.z)
  const closePitch = Math.atan2(centre.y, Math.hypot(centre.x, centre.z))
  function draw() {
    const bob = reduced ? 0 : Math.sin(stride * 5) * 0.022
    // Lift from the kerb beside the car. Any steering input takes priority.
    const rise = 1 - entry * entry * (3 - 2 * entry)
    cam.position.set(p.x, 1.61 + bob - rise * 0.37, p.z + rise * 0.58)
    // Lean over the low rail, without moving the player's feet through it.
    cam.position.lerp(eye, lean)
    cam.rotation.set(p.pitch - 0.26 * rise, p.yaw + rise * 2.25, 0, 'YXZ')
    if (closeUp) {
      const turn = smooth(elapsed / 0.64)
      const zoom = smooth((elapsed - 0.56) / 2.28)
      const aim = smooth((elapsed - 0.4) / 1.96)
      const startYaw = p.yaw + (custodyView.yaw - p.yaw) * turn
      const startPitch = p.pitch + (custodyView.pitch - p.pitch) * turn
      cam.rotation.set(
        startPitch + (closePitch - startPitch) * aim,
        startYaw + (closeYaw - startYaw) * aim,
        0,
        'YXZ',
      )
      const target = Math.max(11.6, 9.0 / cam.aspect)
      cam.fov = baseFov * Math.pow(target / baseFov, zoom)
      cam.updateProjectionMatrix()
    }
    renderer.render(world.scene, cam)
    canvas.dataset.position = [p.x, p.z].map((v) => v.toFixed(3)).join(',')
    trackMovement(canvas.dataset.position)
    canvas.dataset.moving = String(!!guide || turning)
    canvas.dataset.draws = String(renderer.info.render.calls)
    const where = closeUp
      ? elapsed >= closeDuration
        ? 'smile'
        : 'close-up'
      : searching
        ? spotted() && !turning && reaction >= 0.65
          ? 'custody'
          : 'search'
        : ready
          ? 'lane'
          : phase(p)
    focus(where, !!guide || turning)
  }
  function resize() {
    cam.aspect = innerWidth / innerHeight
    baseFov = cam.fov = cam.aspect < 0.8 ? 67 : cam.aspect > 2 ? 52 : 58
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
    turning = false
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
  function survey(dt: number) {
    const held = (key: string) => Number(keys.has(key) || taps.has(key))
    const right =
      held('ArrowRight') + held('KeyD') - held('ArrowLeft') - held('KeyA') + sx
    const up =
      held('ArrowUp') + held('KeyW') - held('ArrowDown') - held('KeyS') + sy
    taps.clear()
    if (right || up) turning = false
    if (turning) {
      const dy = custodyView.yaw - p.yaw,
        dp = custodyView.pitch - p.pitch
      const step = Math.min(
        1,
        (dt * (reduced ? 1.05 : 1.48)) / Math.max(0.001, Math.hypot(dy, dp)),
      )
      p.yaw += dy * step
      p.pitch += dp * step
      turning = step < 1
    } else {
      p.yaw = Math.max(-1.46, Math.min(1.38, p.yaw - right * dt * 1.48))
      p.pitch = Math.max(-1.12, Math.min(0.67, p.pitch + up * dt * 1.15))
    }
    noticed ||= spotted()
    if (noticed) {
      reaction = reduced ? 2.6 : Math.min(2.6, reaction + dt)
      world.hold(reaction / 0.65, reduced ? 0 : reaction)
    }
    draw()
    if (turning || keys.size || sx || sy || (noticed && reaction < 2.6))
      request = requestAnimationFrame(tick)
  }
  function tick(time: number) {
    request = 0
    if (paused) return
    const dt = Math.min(0.085, Math.max(0.009, (time - last) / 1000))
    last = time
    if (closeUp) {
      elapsed = reduced ? closeDuration : Math.min(closeDuration, elapsed + dt)
      world.hold(
        1,
        reduced ? 0 : reaction + elapsed,
        smooth((elapsed - 1.72) / 0.92),
        elapsed === closeDuration,
      )
      draw()
      if (elapsed < closeDuration) request = requestAnimationFrame(tick)
      return
    }
    if (searching) return survey(dt)
    if (ready) return
    entry = Math.min(1, entry + dt / 1.32)
    const before = { ...p }
    if (keys.size || taps.size || sx || sy) {
      entry = 1
      guide = undefined
      const held = (k: string) => Number(keys.has(k) || taps.has(k))
      const side = sx + held('KeyD') - held('KeyA'),
        f = sy + held('KeyW') - held('KeyS')
      const d = (dt * 3.52) / Math.max(1, Math.hypot(side, f))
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
          step = dt * (p.z > 5.9 ? 2.56 : reduced ? 3.13 : 3.68)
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
    target = Math.max(target, lead(p))
    const progress = Math.min(
      target - metres,
      dt * (metres > 22.7 ? 3.42 : 4.44),
    )
    metres += progress
    settling = progress > 0 ? 0.36 : Math.max(0, settling - dt)
    const focusPoint = world.victor(metres, progress > 0 ? 1 : 0, dt)
    const atFence = distance(p, gate) < 0.59
    const approaching = atFence && metres > 24.4
    lean = approaching
      ? Math.min(1, lean + dt * 2.45)
      : Math.max(0, lean - dt * 2.45)
    if (guide) {
      // Keep him in frame at both corners. Once he's over, look into the lane.
      const tracking =
        metres < 22.6 &&
        focusPoint.z < p.z - 0.45 &&
        distance(p, focusPoint) < 8.4
      const watch = tracking ? focusPoint : (guide[0] ?? { x: gate.x, z: -20 })
      const yaw =
        (atFence || !guide.length) && !tracking
          ? laneView.yaw
          : Math.atan2(p.x - watch.x, p.z - watch.z)
      const turn = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw))
      p.yaw += limit(turn, dt * (reduced ? 2.26 : 3.17))
      const pitch = atFence
        ? laneView.pitch
        : tracking && focusPoint.z < -15
          ? 0.008
          : -0.109
      p.pitch += limit(pitch - p.pitch, dt * 0.96)
      if (
        !guide.length &&
        metres >= 25 &&
        lean >= 1 &&
        Math.abs(turn) < 0.01 &&
        Math.abs(p.pitch - pitch) < 0.01
      )
        guide = undefined
    }
    if (
      !ready &&
      atFence &&
      metres >= 25 &&
      lean >= 1 &&
      !guide &&
      Math.cos(p.yaw) > 0.43 &&
      Math.abs(p.pitch) < 0.85
    ) {
      p.yaw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw))
      ready = true
      release()
      draw()
      arrived()
      return
    }
    draw()
    if (
      entry < 1 ||
      guide ||
      keys.size ||
      sx ||
      sy ||
      metres < target ||
      (lean > 0 && lean < 1) ||
      settling > 0
    )
      request = requestAnimationFrame(tick)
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
      if (!searching) return
      world.hold(1, reaction)
      renderer.render(world.scene, cam)
    })
  window.addEventListener(
    'keydown',
    (e) => {
      if ((ready && !searching) || paused || e.altKey || e.ctrlKey || e.metaKey)
        return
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
        entry = 1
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
      if (!paused) {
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
    if ((ready && !searching) || paused || stick !== -1) return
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
    if ((ready && !searching) || paused || drag || e.button !== 0) return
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
    entry = 1
    guide = undefined
    turning = false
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
    follow()
  }
  function follow() {
    if (paused || closeUp) return
    if (searching) {
      const stop = turning
      release()
      turning = !stop
      draw()
      wake()
      return
    }
    if (ready) return
    entry = 1
    const stopping = !!guide
    release()
    if (!stopping) guide = route(p)
    draw()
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
    renderer.dispose()
    canvas.remove()
  }
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      dispose()
      lost()
    },
    opts,
  )
  resize()
  return {
    dispose() {
      dispose()
      renderer.forceContextLoss()
    },
    pause(on: boolean) {
      paused = on
      if (on) release()
      else {
        draw()
        wake()
      }
    },

    seen: () => noticed,
    onJoey(x: number, y: number) {
      const spot = joey.clone().project(cam)
      return (
        Math.hypot(
          x - ((1 + spot.x) * innerWidth) / 2,
          y - ((1 - spot.y) * innerHeight) / 2,
        ) < Math.max(40, innerHeight * 0.135)
      )
    },
    praise() {
      release()
      searching = false
      closeUp = true
      if (reduced) elapsed = closeDuration
      world.hold(1, reduced ? 0 : reaction, reduced ? 1 : 0)
      draw()
      wake()
    },
    search() {
      searching = true
      draw()
      wake()
    },
    follow,
  }
}
