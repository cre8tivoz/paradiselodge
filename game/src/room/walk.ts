import {
  PerspectiveCamera,
  Raycaster,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { createSet } from './build.ts'
import {
  bedTarget,
  bedside,
  hasSightLine,
  clamp,
  eye,
  move,
  startPose,
  targets,
  onDeck,
  viewpoints,
} from './layout.ts'

export async function walk(
  host: HTMLElement,
  pad: HTMLElement,
  focus: (id: number, x: number, y: number, outside: boolean) => void,
  select: () => void,
  lost: () => void,
) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
  if (!context) return
  const renderer = new WebGLRenderer({
    canvas,
    context,
    alpha: false,
    antialias: true,
  })
  const world = await createSet(renderer).catch((error) => {
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  })
  const camera = new PerspectiveCamera(43, 1, 0.027, 24)
  const pose = { ...startPose }
  const keys = new Set<string>()
  // A quick press can end before the next animation frame on a slow device.
  const taps = new Set<string>()
  const markers = targets.map((t) => new Vector3(...t))
  const centre = new Vector3()
  let fullRatio = 1,
    slowFrames = 0,
    reduced = false,
    previousFrame = 0
  let xAxis = 0,
    yAxis = 0,
    joy = -1,
    last = 0,
    request = 0,
    stopped = true,
    dead = false
  let drag: { id: number; x: number; y: number; distance: number } | undefined
  let preferred: number | undefined = 1
  const locations: { id: number; x: number; y: number; score: number }[] = []
  canvas.id = 'walk'
  canvas.setAttribute(
    'aria-label',
    'Room 1A and verandah. Use WASD to walk and the arrow keys to look around.',
  )
  host.prepend(canvas)

  function draw() {
    if (dead) return
    camera.position.set(pose.x, eye, pose.z)
    camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ')
    world.showInterior(pose.z < 5.13 || pose.x > 1.95)
    renderer.render(world.scene, camera)
    canvas.dataset.draws = String(renderer.info.render.calls)
    canvas.dataset.triangles = String(renderer.info.render.triangles)
    locations.length = 0
    markers.forEach((v, id) => {
      if (!hasSightLine(pose, id)) return
      centre.copy(v).project(camera)
      if (
        Math.abs(centre.x) > 0.946 ||
        Math.abs(centre.y) > 0.85 ||
        Math.abs(centre.z) > 1
      )
        return
      const x = ((centre.x + 1) * innerWidth) / 2,
        y = ((1 - centre.y) * innerHeight) / 2
      const score = Math.hypot(centre.x * camera.aspect, centre.y)
      locations.push({ id, x, y, score })
    })
    const best =
      locations.find((a) => a.id === preferred) ??
      locations.sort((a, b) => a.score - b.score)[0]
    if (best) focus(best.id, best.x, best.y, onDeck(pose))
    else focus(-1, innerWidth / 2, innerHeight / 2, onDeck(pose))
  }
  // Keep both the face and the near arm within narrow portrait screens.
  const bedYaw = () => bedside.yaw - (camera.aspect < 0.8 ? 0.104 : 0)
  function resize() {
    const framingBed = preferred === bedTarget && pose.yaw === bedYaw()
    camera.aspect = innerWidth / innerHeight
    if (framingBed) pose.yaw = bedYaw()
    camera.fov = camera.aspect < 0.8 ? 57 : camera.aspect < 1.5 ? 54 : 43
    camera.updateProjectionMatrix()
    const budget = matchMedia('(pointer:coarse)').matches
      ? 1_020_000
      : 2_100_000
    fullRatio = Math.min(
      devicePixelRatio,
      1.65,
      Math.sqrt(budget / (innerWidth * innerHeight)),
    )
    reduced = false
    slowFrames = previousFrame = 0
    renderer.setDrawingBufferSize(innerWidth, innerHeight, fullRatio)
    draw()
  }
  // Only reduce scene resolution after repeated slow frames during motion.
  // Text and interaction targets are DOM elements at native resolution.
  function adaptResolution(t: number, moving: boolean) {
    if (!moving) {
      previousFrame = slowFrames = 0
      if (!reduced || dead) return
      reduced = false
      renderer.setPixelRatio(fullRatio)
      return
    }
    if (reduced) return
    const interval = t - previousFrame
    slowFrames =
      previousFrame && interval > 40 && interval < 500 ? slowFrames + 1 : 0
    previousFrame = t
    if (slowFrames >= 3) {
      reduced = true
      renderer.setPixelRatio(fullRatio * 0.5)
    }
  }
  function advance(t: number) {
    request = 0
    if (stopped || dead) return
    const dt = clamp((t - last) / 1000, 0.008, 0.055)
    last = t
    const held = (k: string) => (keys.has(k) || taps.has(k) ? 1 : 0)
    const side = xAxis + held('KeyD') - held('KeyA')
    const forward = yAxis + held('KeyW') - held('KeyS')
    const speed = (dt * 1.42) / Math.max(1, Math.hypot(side, forward))
    if (side || forward || keys.size || taps.size) {
      preferred = undefined
      move(pose, side * speed, forward * speed)
      pose.yaw += dt * 1.65 * (held('ArrowLeft') - held('ArrowRight'))
      pose.pitch = clamp(
        pose.pitch + dt * 1.18 * (held('ArrowUp') - held('ArrowDown')),
        -1.23,
        1.12,
      )
      taps.clear()
      request = requestAnimationFrame(advance)
    }
    adaptResolution(t, !!request || !!drag)
    draw()
  }
  function invalidate() {
    if (!request && !stopped && !dead) {
      last = performance.now()
      request = requestAnimationFrame(advance)
    }
  }
  function release() {
    xAxis = yAxis = 0
    joy = -1
    drag = undefined
    taps.clear()
    keys.clear()
    pad.style.removeProperty('--dx')
    pad.style.removeProperty('--dy')
    cancelAnimationFrame(request)
    request = 0
    if (reduced && !dead) {
      adaptResolution(0, false)
      draw()
    } else previousFrame = slowFrames = 0
  }
  function face(id: number) {
    if (id < 0) return
    if (viewpoints[id]) {
      release()
      Object.assign(pose, viewpoints[id])
      preferred = id
      return draw()
    }
    if (!hasSightLine(pose, id)) reset()
    const dx = targets[id][0] - pose.x,
      dz = targets[id][2] - pose.z
    pose.yaw = Math.atan2(-dx, -dz)
    pose.pitch = Math.atan2(targets[id][1] - eye, Math.hypot(dx, dz))
    preferred = id
    draw()
  }
  function faceBed() {
    release()
    Object.assign(pose, bedside)
    pose.yaw = bedYaw()
    preferred = bedTarget
    draw()
  }
  function reset() {
    release()
    Object.assign(pose, startPose)
    preferred = 1
    draw()
  }
  const abort = new AbortController(),
    signal = abort.signal
  const bindings = [
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ]
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey || stopped) return
      if (bindings.includes(e.code)) {
        e.preventDefault()
        if (!e.repeat) taps.add(e.code)
        keys.add(e.code)
        invalidate()
      }
      if (e.code === 'Home') {
        e.preventDefault()
        reset()
      }
    },
    { signal },
  )
  window.addEventListener('keyup', (e) => keys.delete(e.code), { signal })
  window.addEventListener('blur', release, { signal })
  window.addEventListener('resize', resize, { signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) release()
    },
    { signal },
  )
  function stick(e: PointerEvent) {
    const rect = pad.getBoundingClientRect(),
      r = rect.width * 0.36
    const x = (e.clientX - rect.left - rect.width * 0.5) / r,
      y = (e.clientY - rect.top - rect.height * 0.5) / r
    const den = Math.max(1, Math.hypot(x, y))
    xAxis = x / den
    yAxis = -y / den
    pad.style.setProperty('--dx', xAxis * r + 'px')
    pad.style.setProperty('--dy', -yAxis * r + 'px')
    invalidate()
  }
  pad.onpointerdown = (e) => {
    if (joy !== -1 || stopped) return
    e.preventDefault()
    joy = e.pointerId
    pad.setPointerCapture(joy)
    stick(e)
  }
  pad.onpointermove = (e) => {
    if (e.pointerId === joy) stick(e)
  }
  pad.onlostpointercapture =
    pad.onpointerup =
    pad.onpointercancel =
      (e: PointerEvent) => {
        if (e.pointerId !== joy) return
        joy = -1
        xAxis = yAxis = 0
        pad.style.removeProperty('--dx')
        pad.style.removeProperty('--dy')
      }
  canvas.onpointerdown = (e) => {
    if (drag || stopped || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
  }
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.distance += Math.hypot(dx, dy)
    drag.x = e.clientX
    drag.y = e.clientY
    if (drag.distance < 5) return
    preferred = undefined
    // Touch steers the camera like the arrow keys. Mouse drags the scene.
    const direction = e.pointerType === 'touch' ? -1 : 1
    const sensitivity =
      (direction * 1.9) / Math.max(390, Math.min(innerWidth, innerHeight))
    pose.yaw += dx * sensitivity
    pose.pitch = clamp(pose.pitch + dy * sensitivity, -1.23, 1.12)
    invalidate()
  }
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    const tap = drag.distance < 5
    drag = undefined
    if (!tap) {
      invalidate()
      return
    }
    const nearby = locations
      .map((a) => ({ ...a, d: Math.hypot(a.x - e.clientX, a.y - e.clientY) }))
      .sort((a, b) => a.d - b.d)[0]
    if (nearby && nearby.d < Math.max(36, innerHeight * 0.086)) {
      focus(nearby.id, nearby.x, nearby.y, onDeck(pose))
      preferred = nearby.id
      select()
      return
    }
    // The marker can be off screen at the bedside. Test the actual mesh on
    // tap, taking the closest visible surface so solid furniture blocks hits.
    if (!hasSightLine(pose, bedTarget)) return
    const ray = new Raycaster()
    ray.setFromCamera(
      new Vector2(
        (2 * e.clientX) / innerWidth - 1,
        1 - (2 * e.clientY) / innerHeight,
      ),
      camera,
    )
    const [hit] = ray.intersectObjects(world.scene.children, false)
    if (hit?.object.userData.crystal) {
      const marker = locations.find((a) => a.id === bedTarget)
      preferred = bedTarget
      focus(bedTarget, marker?.x ?? e.clientX, marker?.y ?? e.clientY, false)
      select()
    }
  }
  canvas.onlostpointercapture = canvas.onpointercancel = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return
    drag = undefined
    invalidate()
  }
  canvas.addEventListener('touchmove', (e) => e.preventDefault(), {
    passive: false,
  })
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      dead = true
      release()
      abort.abort()
      canvas.remove()
      pad.onpointerdown =
        pad.onpointermove =
        pad.onlostpointercapture =
        pad.onpointerup =
        pad.onpointercancel =
          null
      world.dispose()
      renderer.dispose()
      lost()
    },
    { once: true },
  )
  resize()
  return {
    face,
    reset,
    faceBed,
    pause(on: boolean) {
      stopped = on
      if (on) release()
      else draw()
    },
  }
}
