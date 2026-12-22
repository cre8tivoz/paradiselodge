import * as T from 'three'
import { rig, contact } from '../room/actors.ts'
import { stance } from '../cid/cast.ts'
import { bar, type Point } from './layout.ts'
import {
  atPool,
  confrontation,
  bearing,
  intervention,
  escape,
  ease,
  mix,
  latch,
} from './blocking.ts'

const pi = Math.PI
const down = new T.Vector3(0, -1, 0)
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
type Body = ReturnType<typeof actor>
function actor(root: T.Group, scene: T.Scene) {
  const shadow = contact(1.1, 1.06)
  const bone = (name: string) => root.getObjectByName(name)!
  const hips = bone('hips'),
    chest = bone('chest'),
    head = bone('head')
  scene.add(root, shadow)
  const limbs = ['l', 'r'].map((tag) => {
    const arm = bone('arm_' + tag + '_0')
    return {
      arm,
      rest: arm.quaternion.clone(),
      elbow: bone('arm_' + tag + '_1'),
      hand: bone('hand_' + tag),
      thigh: bone('leg_' + tag + '_0'),
      knee: bone('leg_' + tag + '_1'),
      foot: bone('foot_' + tag),
    }
  })
  function place({ x, z }: Point, yaw: number, y = 0) {
    root.position.set(x, y, z)
    root.rotation.y = yaw
    shadow.position.set(x, 0.018, z)
    root.visible = shadow.visible = true
  }
  // Drive opposing shoulders and hips by distance. Bend each knee through
  // recovery and keep the planted ankle level as weight crosses it.
  function run(
    frame: ReturnType<typeof intervention> | ReturnType<typeof escape>,
    brace = 0,
  ) {
    const { speed, metres, yaw } = frame
    const a = (metres * 2 * pi) / 2.12
    place(frame, yaw, (0.011 - 0.035 * Math.cos(2 * a)) * speed - 0.063 * brace)
    const twist = 0.145 * Math.cos(a) * speed
    hips.rotation.set(0, -twist, 0)
    chest.rotation.set(
      -0.21 * speed - 0.09 * brace,
      twist * 2,
      0.05 * speed * Math.sin(a),
    )
    head.rotation.set(0.11 * speed, -twist, 0)
    limbs.forEach(({ arm, elbow, rest, hand, thigh, knee, foot }, i) => {
      const phase = a + i * pi,
        beat = Math.cos(phase),
        s = i ? 1 : -1
      const bend =
        (0.72 - 0.5 * beat + 0.46 * Math.sin(phase)) * speed + 0.45 * brace
      thigh.rotation.set(
        (0.33 + 0.66 * beat) * speed + (0.23 - s * 0.1) * brace,
        0,
        s * (0.04 + 0.27 * brace),
      )
      knee.rotation.x = -bend
      foot.rotation.set(bend - thigh.rotation.x, 0, -thigh.rotation.z)
      arm.rotation.set((-0.42 - 0.7 * beat) * speed, 0, s * 0.07)
      arm.quaternion.multiply(rest)
      elbow.rotation.set(0.21 + speed * (0.85 - 0.23 * beat), 0, 0)
      hand.rotation.set(0, 0, 0)
    })
  }
  // Two-link arm solver. Elbows bend below the line of the reach. Targets
  // are world positions so the palms can stay on moving shoulders or the lock.
  function reach(i: number, target: T.Vector3, weight = 1) {
    if (weight <= 0) return
    const { arm, elbow, hand } = limbs[i]
    const s = i ? 1 : -1
    const from = arm.getWorldPosition(new T.Vector3())
    const inv = arm.parent!.getWorldQuaternion(new T.Quaternion()).invert()
    const aim = target.clone().sub(from).applyQuaternion(inv)
    const length = Math.min(0.628, Math.max(0.115, aim.length()))
    aim.normalize()
    const pole = vec(0.57 * s, -1, 0.38)
    pole.addScaledVector(aim, -pole.dot(aim)).normalize()
    const k = (length ** 2 + 0.3 ** 2 - 0.33 ** 2) / (2 * length)
    const upper = aim
      .clone()
      .multiplyScalar(k)
      .addScaledVector(pole, Math.sqrt(Math.max(0, 0.09 - k * k)))
    const lower = aim.multiplyScalar(length).sub(upper).normalize()
    const q = new T.Quaternion().setFromUnitVectors(down, upper.normalize())
    arm.quaternion.slerp(q, weight)
    lower.applyQuaternion(q.invert())
    elbow.quaternion.slerp(
      new T.Quaternion().setFromUnitVectors(down, lower),
      weight,
    )
    hand.rotation.set(0.14 * weight, -s * 0.22 * weight, 0)
  }
  return { root, shadow, hips, chest, head, limbs, place, run, reach }
}

function scuffle(
  body: Body,
  s: number,
  t: number,
  split: number,
  clock: number,
) {
  const active = t >= 0
  const pulse = Math.sin(clock * 1.64 + s)
  const wave = active
    ? Math.sin(7 * clock + 0.48 * Math.sin(clock * 3)) * s
    : 0.61 * pulse
  const shove = active ? Math.max(0, wave) * (1 - split) : 0
  const recoil = active ? Math.max(0, -wave) * (1 - split) : 0
  const side =
    s *
    (active
      ? 0.456 +
        0.272 * split +
        0.075 * recoil -
        0.051 * shove +
        0.024 * split * wave
      : 0.68)
  const pos = atPool(side, 0.075 + s * 0.038 + (active ? 0.032 * wave : 0))
  const crouch = active ? 0.33 + 0.14 * shove : 0.07
  body.place(pos, bearing + s * (pi / 2 + 0.25 + 0.32 * split), -0.09 * crouch)
  body.hips.rotation.set(0, s * 0.085 * wave, 0)
  body.chest.rotation.set(
    -0.084 -
      0.29 * shove +
      0.254 * recoil +
      0.104 * split -
      0.058 * wave * split,
    -s * (0.15 + 0.15 * wave),
    s * 0.055 * wave,
  )
  body.head.rotation.set(
    -0.018 + 0.155 * shove - 0.145 * recoil,
    -s * 0.16,
    0.054 * wave,
  )
  body.limbs.forEach(({ arm, elbow, hand, rest, thigh, knee, foot }, i) => {
    const dir = i ? 1 : -1
    thigh.rotation.set(
      0.5 * crouch + dir * s * crouch * 0.55,
      0,
      dir * (0.065 + 0.23 * crouch),
    )
    knee.rotation.x = -crouch
    foot.rotation.set(crouch - thigh.rotation.x, 0, -thigh.rotation.z)
    arm.quaternion.copy(rest)
    elbow.rotation.set(0.36, 0, 0)
    hand.rotation.set(0, 0, 0)
    if (active) {
      const inside = s !== dir
      const near = s * (inside ? 0.029 : 0.14)
      const shoveTo = inside ? -0.26 * shove : 0.1 - 0.19 * shove
      const goal = atPool(
        mix(near + s * shoveTo, s * (inside ? 0.48 : 0.53), split),
        inside ? -0.19 : 0.165,
      )
      body.reach(
        i,
        vec(
          goal.x,
          (inside ? 1.34 : 1.46) +
            0.097 * wave +
            (inside ? -0.22 : 0.094) * split,
          goal.z,
        ),
        ease(t / 0.37),
      )
    } else if (dir === s) {
      const gesture = Math.max(0, pulse)
      arm.rotateX(0.3 * gesture)
      elbow.rotation.set(0.78 + 0.58 * gesture, 0, -s * 0.27)
      hand.rotation.y = 0.49 * pulse
    } else elbow.rotation.x = 0.29 + 0.24 * Math.sin(2 * clock + s)
  })
  return pos
}

export async function company(scene: T.Scene, ken: T.Group, faces: T.Texture) {
  const [uniform, left, right] = await Promise.all([
    rig('moretti'),
    rig('moretti', 'singlet', faces),
    rig('moretti', 'checks', faces),
  ])
  const joey = actor(uniform.scene, scene),
    men = [actor(left.scene, scene), actor(right.scene, scene)]
  const publican = actor(ken, scene),
    watch = stance(ken, false)
  function pose(
    p: Point,
    clock: number,
    fight: number,
    flight: number,
    help: number,
    noise: number,
    spoken: number,
  ) {
    const join = intervention(fight)
    const pair = men.map((m, i) =>
      scuffle(m, i ? 1 : -1, fight < 0 ? noise : fight + 1, join.split, clock),
    )
    if (fight < 0) {
      joey.run(join)
      const turn = noise >= 0 ? -0.8 : -0.44 + 0.28 * Math.sin(clock * 1.12)
      joey.chest.rotation.set(
        -0.04 + 0.018 * Math.sin(clock * 2),
        turn * 0.64,
        0.025,
      )
      joey.head.rotation.y = turn * 0.36
      joey.limbs[0].elbow.rotation.x = 1.02
      joey.limbs[0].arm.rotateX(-0.46)
    } else {
      joey.run(join, join.split)
      joey.chest.rotation.z += join.split * 0.082 * Math.sin(clock * 4.7)
      const glance = ease(help / 0.49) * (1 - ease((help - 1.32) / 0.53))
      // Blend the glance back to Miller with watching the players.
      // Adding both twists could turn his face past the line of his back.
      joey.head.rotation.y += mix(
        join.split * 0.22 * Math.sin(clock * 3.1),
        0.38,
        glance,
      )
      joey.chest.rotation.y += 0.55 * glance
      const reach = ease((fight - 1.81) / 0.52)
      pair.forEach((b, i) => {
        const s = i ? 1 : -1
        const front = atPool(-s * 0.14, -0.093)
        const target = vec(
          b.x + front.x - confrontation.x,
          1.31 + 0.036 * Math.sin(fight * 6 + s),
          b.z + front.z - confrontation.z,
        )
        joey.reach(i, target, reach)
      })
    }
    if (flight < 0) {
      publican.place(bar, -1.94)
      watch(p.x, p.z, clock)
      const gesture = Math.sin(pi * ease(spoken / 1.58))
      const distraction = noise >= 0 ? ease(noise / 0.56) : fight >= 0 ? 1 : 0
      publican.chest.rotation.z += 0.04 * Math.sin(clock * 1.36)
      publican.chest.rotation.x -= 0.078 * gesture
      publican.head.rotation.x +=
        0.045 * Math.sin(clock * 1.86) - 0.102 * gesture
      publican.head.rotation.y -= 0.76 * distraction
      publican.limbs[1].arm.rotateX(0.45 * gesture)
      publican.limbs[1].elbow.rotation.x +=
        0.95 * gesture + 0.125 * Math.sin(clock * 1.6)
      publican.limbs[0].elbow.rotation.x += 0.13 * Math.sin(clock * 1.93)
    } else {
      const k = escape(flight)
      publican.run(k)
      publican.chest.rotation.x -=
        k.lock * (0.217 + 0.04 * Math.sin(9 * flight))
      publican.head.rotation.set(
        -0.27 * k.lock,
        0.98 * k.lock * ease((flight - 3.05) / 0.6),
        0,
      )
      publican.reach(
        0,
        vec(latch.x, 0.94 + 0.024 * Math.sin(16 * flight), latch.z),
        k.lock,
      )
      publican.reach(1, vec(-0.18, 1.48, -5.064), k.lock)
    }
  }
  return pose
}
