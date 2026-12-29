import { trackMovement } from '../movement.ts'
import {
  PerspectiveCamera,
  Raycaster,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { lineChanges, speaking } from '../dialogue/performance.ts'
import { createSet } from './build.ts'
import {
  bedTarget,
  doors,
  kitchen,
  hammer,
  car,
  exitSteps,
  bedside,
  hasSightLine,
  clamp,
  eye,
  move,
  tape,
  reception,
  rosie,
  height,
  inReach,
  distance,
  location,
  stepsTo,
  type Position,
  targets,
  viewpoints,
} from './layout.ts'

export async function walk(
  host: HTMLElement,
  pad: HTMLElement,
  focus: (
    id: number,
    x: number,
    y: number,
    zone: string,
    walking: boolean,
    close: boolean,
  ) => void,
  select: () => void,
  lost: () => void,
  moved: () => boolean,
  departing: () => boolean,
  blocked: (from: string, to: string) => boolean,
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
  const camera = new PerspectiveCamera(43, 1, 0.049, 52)
  const pose = { ...viewpoints[tape], x: 16.64, z: 1.16, pitch: -0.12 }
  const keys = new Set<string>()
  // A quick press can end before the next animation frame on a slow device.
  const taps = new Set<string>()
  const markers = targets.map((t) => new Vector3(...t))
  const centre = new Vector3()
  let guided: { id: number; path: Position[]; index: number } | undefined
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  let xAxis = 0,
    yAxis = 0,
    joy = -1,
    last = 0,
    request = 0,
    stopped = true,
    dead = false
  let drag: { id: number; x: number; y: number; distance: number } | undefined
  let preferred: number | undefined = tape
  const locations: { id: number; x: number; y: number; score: number }[] = []
  canvas.id = 'walk'
  canvas.setAttribute(
    'aria-label',
    'The Paradise Lodge. Use WASD to walk and the arrow keys to look around.',
  )
  host.prepend(canvas)

  function draw(dt = 0, animate = !!request) {
    if (dead) return
    const zone = location(pose)
    const seat = departing() ? 0 : clamp((pose.x - 15.55) / 1.09, 0, 1)
    camera.position.set(pose.x, height(pose) + eye - seat * 0.43, pose.z)
    const fov = camera.aspect < 0.8 ? 60 : camera.aspect < 1.5 ? 54 : 43
    camera.fov =
      fov + (camera.aspect < 0.8 ? 12 : 15) * clamp((pose.x - 5) / 6, 0, 1)
    camera.updateProjectionMatrix()
    canvas.dataset.zone = zone
    canvas.dataset.moving = String(!!guided)
    canvas.dataset.position = [pose.x, pose.z, height(pose)]
      .map((n) => n.toFixed(3))
      .join(',')
    trackMovement(canvas.dataset.position)
    camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ')
    world.update(pose, moved(), dt, departing(), animate && !reducedMotion)
    renderer.render(world.scene, camera)
    canvas.dataset.draws = String(renderer.info.render.calls)
    canvas.dataset.triangles = String(renderer.info.render.triangles)
    locations.length = 0
    if (guided) return focus(guided.id, 0, 0, zone, true, false)
    markers.forEach((v, id) => {
      if (
        (departing() ? id < exitSteps : id >= exitSteps) ||
        !hasSightLine(pose, id) ||
        (id === reception && moved()) ||
        (id === rosie && !moved())
      )
        return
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
    if (best)
      focus(best.id, best.x, best.y, zone, false, inReach(pose, best.id))
    else focus(-1, 0, 0, zone, false, false)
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
    const fullRatio = Math.min(
      devicePixelRatio,
      1.65,
      Math.sqrt(budget / (innerWidth * innerHeight)),
    )

    renderer.setDrawingBufferSize(innerWidth, innerHeight, fullRatio)
    draw()
  }
  // Keep the same render scale while moving and at rest.
  function follow(dt: number) {
    if (!guided) return
    const { id, path } = guided,
      goal = viewpoints[id]
    let travel =
      dt *
      (pose.level === 'ground' && pose.x > 4 && pose.x < 12
        ? 0.84
        : pose.level === 'inner' || pose.level === 'rear'
          ? 1.65
          : 2.08)
    const next = path[Math.min(path.length - 1, guided.index + 14)]
    // A player can also inspect the sill from closer to the threshold.
    // Keep looking out even if a small lateral or backwards step is needed.
    const final =
      guided.index >= path.length - 14 ||
      (id === doors && location(pose) === 'Room 1A')
    // Keep the back door or the car in view as Miller closes the distance.
    const approach =
      (id === kitchen && pose.x <= goal.x && pose.z >= goal.z) ||
      (id === car && pose.x >= 2.08 && pose.x <= goal.x)
    const arrived = guided.index === path.length
    let yaw = Math.atan2(pose.x - next.x, pose.z - next.z)
    let pitch =
      Math.atan2(height(next) - height(pose), distance(next, pose)) * 0.63 -
      0.045
    if (approach && !arrived) {
      const [x, y, z] = targets[id]
      yaw = Math.atan2(pose.x - x, pose.z - z)
      pitch = Math.atan2(
        y - eye - height(pose),
        Math.hypot(x - pose.x, z - pose.z),
      )
    } else if (final) {
      yaw = id === bedTarget ? bedYaw() : goal.yaw
      pitch = goal.pitch
    }
    const delta = Math.atan2(Math.sin(yaw - pose.yaw), Math.cos(yaw - pose.yaw))
    const speed = reducedMotion ? 1.95 : 3.14
    const turnSpeed = reducedMotion ? 1.2 : 1.6
    const rate = dt * (approach ? turnSpeed : speed)
    pose.yaw += clamp(delta, -rate, rate)
    pose.pitch += clamp(pitch - pose.pitch, -dt * 1.48, dt * 1.48)
    // Turn towards the door before moving off from the lane gate.
    if (!final && Math.abs(delta) > (approach ? 0.25 : 1.06)) return
    while (travel > 0 && guided.index < path.length) {
      const point = path[guided.index],
        d = distance(pose, point)
      if (d > travel) {
        pose.x += ((point.x - pose.x) * travel) / d
        pose.z += ((point.z - pose.z) * travel) / d
        break
      }
      Object.assign(pose, point)
      travel -= d
      guided.index++
    }
    if (
      guided.index === path.length &&
      (!approach || arrived) &&
      Math.abs(delta) <= rate &&
      Math.abs(pose.pitch - pitch) < 0.001
    ) {
      pose.yaw = yaw
      preferred = id
      guided = undefined
    }
  }
  function advance(t: number) {
    request = 0
    if (stopped || dead) return
    const dt = clamp((t - last) / 1000, 0.008, 0.1)
    last = t
    const before = { ...pose }
    const held = (k: string) => (keys.has(k) || taps.has(k) ? 1 : 0)
    const side = xAxis + held('KeyD') - held('KeyA')
    const forward = yAxis + held('KeyW') - held('KeyS')
    const speed = (dt * 1.42) / Math.max(1, Math.hypot(side, forward))
    if (side || forward || keys.size || taps.size) {
      guided = undefined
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
    if (guided) {
      follow(dt)
      if (guided) request = requestAnimationFrame(advance)
    }
    const from = location(before),
      to = location(pose)
    if (from !== to) {
      // Pause on the safe side of the threshold, even for a manual step.
      const next = { ...pose }
      Object.assign(pose, before)
      if (blocked(from, to)) {
        release()
        draw()
        return
      }
      Object.assign(pose, next)
    }
    draw(dt)
    if (
      !request &&
      !reducedMotion &&
      ['Reception', 'Parlour', 'First floor', 'Room 1A'].includes(to)
    ) {
      // Keep the same 18 poses over 1.44 s. A slow display can miss a
      // pose without queuing a backlog of full-room renders after stopping.
      const start = performance.now()
      let shown = 0
      const settle = (now: number) => {
        if (stopped || dead || request || document.hidden) return
        const step = Math.min(18, Math.floor((now - start) / 80))
        if (step > shown) {
          draw((step - shown) * 0.08, step < 18)
          shown = step
        }
        if (shown < 18) idle = requestAnimationFrame(settle)
      }
      idle = requestAnimationFrame(settle)
    }
  }
  let idle = 0
  function invalidate() {
    cancelAnimationFrame(idle)
    if (!request && !stopped && !dead) {
      last = performance.now()
      request = requestAnimationFrame(advance)
    }
  }
  function release() {
    cancelAnimationFrame(idle)
    xAxis = yAxis = 0
    joy = -1
    drag = undefined
    taps.clear()
    keys.clear()
    pad.style.removeProperty('--dx')
    pad.style.removeProperty('--dy')
    cancelAnimationFrame(request)
    request = 0
    const redraw = !!guided
    guided = undefined
    if (redraw && !dead) draw()
  }
  function walkTo(id: number) {
    release()
    const path = stepsTo(pose, viewpoints[id])
    if (!path.length) return false
    guided = { id, path, index: 0 }
    canvas.dataset.moving = 'true'
    preferred = undefined
    invalidate()
    return true
  }
  const abort = new AbortController(),
    signal = abort.signal
  // Keep a paused conversation in sync with Web Audio. Skip the extra
  // renders when the speaker is off stage or movement already drives draw.
  // At most one portrait frame can be pending. A slow GPU must not queue
  // seconds of obsolete jaw poses while the audio clock keeps advancing.
  let portraitFrame = 0
  let lastPortrait = -Infinity
  function portrait(time: number) {
    portraitFrame = 0
    if (dead || document.hidden || reducedMotion || request) return
    const active = speaking && world.speaker(speaking.name)
    if (!active || time - lastPortrait >= 50) {
      lastPortrait = time
      world.update(pose, moved(), active ? 0.05 : 0, departing(), !!active)
      renderer.render(world.scene, camera)
    }
    if (active) portraitFrame = requestAnimationFrame(portrait)
  }
  lineChanges.addEventListener(
    'change',
    () => {
      if (!portraitFrame && speaking && world.speaker(speaking.name)) {
        lastPortrait = -Infinity
        portraitFrame = requestAnimationFrame(portrait)
      }
    },
    { signal },
  )
  signal.addEventListener('abort', () => cancelAnimationFrame(portraitFrame))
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
      if (host.closest('[inert]')) return
      if (bindings.includes(e.code)) {
        e.preventDefault()
        if (!e.repeat) taps.add(e.code)
        keys.add(e.code)
        invalidate()
      }
      if (e.code === 'Home') {
        e.preventDefault()
        release()
        pose.pitch = 0
        invalidate()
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
    guided = undefined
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
    if (guided) return release()
    const nearby = locations
      .map((a) => ({ ...a, d: Math.hypot(a.x - e.clientX, a.y - e.clientY) }))
      .sort((a, b) => a.d - b.d)[0]
    if (nearby && nearby.d < Math.max(36, innerHeight * 0.086)) {
      focus(
        nearby.id,
        nearby.x,
        nearby.y,
        location(pose),
        false,
        inReach(pose, nearby.id),
      )
      preferred = nearby.id
      select()
      return
    }
    // The marker can be off screen at the bedside. Test the actual mesh on
    // tap, taking the closest visible surface so solid furniture blocks hits.
    const speaker = moved() ? rosie : reception
    const target = departing()
      ? car
      : hasSightLine(pose, speaker)
        ? speaker
        : location(pose) === 'Backyard'
          ? hammer
          : bedTarget
    if (!hasSightLine(pose, target)) return
    const ray = new Raycaster()
    ray.setFromCamera(
      new Vector2(
        (2 * e.clientX) / innerWidth - 1,
        1 - (2 * e.clientY) / innerHeight,
      ),
      camera,
    )
    const [hit] = ray.intersectObjects(
      world.scene.children.filter((m) => m.visible),
      target === speaker,
    )
    if (
      hit?.object.userData[
        target === speaker
          ? 'rosie'
          : target === car
            ? 'car'
            : target === hammer
              ? 'hammer'
              : 'crystal'
      ]
    ) {
      const marker = locations.find((a) => a.id === target)
      preferred = target
      focus(
        target,
        marker?.x ?? e.clientX,
        marker?.y ?? e.clientY,
        location(pose),
        false,
        inReach(pose, target),
      )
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
    walkTo,
    stop: release,
    begin() {
      Object.assign(pose, viewpoints[tape])
      if (!reducedMotion)
        Object.assign(pose, { x: 16.64, z: 1.16, pitch: -0.12 })
      stopped = false
      walkTo(tape)
    },
    pause(on: boolean) {
      stopped = on
      if (on) release()
      else draw()
    },
  }
}
