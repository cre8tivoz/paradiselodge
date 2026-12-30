import { expression, restHand, type Subject } from './stewart.ts'
import { reachArm } from '../room/reach.ts'
import { performances } from '../room/performance.ts'
import * as T from 'three'
import { rig, contact } from '../room/actors.ts'
import { stance } from '../cid/cast.ts'
import { bar, type Point } from './layout.ts'
import {
  atPool,
  footfall,
  stepLength,
  bearing,
  intervention,
  escape,
  ease,
  mix,
  latch,
} from './blocking.ts'

const pi = Math.PI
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
    const a = (metres * pi) / stepLength
    // Take the load under the hips, then push off as the other foot passes.
    const drop = (0.072 + 0.032 * Math.sin(2 * a - 0.5)) * speed + 0.058 * brace
    place(frame, yaw, -drop)
    const twist = 0.145 * Math.cos(a) * speed
    hips.rotation.set(0, -twist, 0)
    chest.rotation.set(
      -0.21 * speed - 0.09 * brace,
      twist * 2,
      0.05 * speed * Math.sin(a),
    )
    head.rotation.set(0.11 * speed, -twist, 0)
    const inverse = hips.quaternion.clone().invert()
    limbs.forEach(({ arm, elbow, rest, hand, thigh, knee, foot }, i) => {
      const phase = a + i * pi,
        beat = Math.cos(phase - 0.18),
        s = i ? 1 : -1
      const step = footfall(metres, i)
      const hip = thigh.position.clone().applyQuaternion(hips.quaternion)
      const side = thigh.position.x + s * (0.025 + 0.138 * brace) - hip.x
      const forward = hip.z + step.forward * speed - s * 0.116 * brace
      const upper = -knee.position.y,
        lower = -foot.position.y
      const down = upper + lower - drop - step.rise * speed
      const vertical = Math.hypot(down, side)
      const length = Math.min(upper + lower, Math.hypot(vertical, forward))
      const flex = Math.acos(
        T.MathUtils.clamp(
          (length * length - upper * upper - lower * lower) /
            (2 * upper * lower),
          -1,
          1,
        ),
      )
      const swing =
        Math.atan2(forward, vertical) +
        Math.atan2(lower * Math.sin(flex), upper + lower * Math.cos(flex))
      const bank = Math.atan2(side, down)
      thigh.rotation.set(swing, 0, bank, 'ZXY')
      thigh.quaternion.premultiply(inverse)
      knee.rotation.x = -flex
      foot.rotation.set(flex - swing, 0, -bank, 'XYZ')
      foot.rotateX(step.toe * speed)
      arm.rotation.set(
        (-0.365 - 0.64 * beat) * speed,
        s * 0.094 * beat * speed,
        s * (0.07 + 0.046 * speed * beat ** 2),
      )
      arm.quaternion.multiply(rest)
      elbow.rotation.set(
        0.21 + speed * (0.85 - 0.23 * Math.cos(phase - 0.47)),
        0,
        0,
      )
      hand.rotation.set(
        0.1 * speed * Math.cos(phase - 0.72),
        -s * speed * 0.09,
        0,
      )
    })
  }
  function reach(i: number, target: T.Vector3, weight = 1) {
    reachArm(limbs[i], i, target, weight)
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
  // Resist, shove, recover. A pause between exchanges stops the two
  // players rocking in lockstep, especially once Joey holds them apart.
  const intensity = 0.33 + 0.67 * ease(0.5 + 0.56 * Math.sin(3.4 * clock))
  const wave = active
    ? Math.sin(5.7 * clock + 0.68 * Math.sin(2.37 * clock)) * s * intensity
    : 0.61 * pulse
  const shove = active ? Math.max(0, wave) * (1 - split) : 0
  const recoil = active ? Math.max(0, -wave) * (1 - split) : 0
  const side =
    s *
    (active
      ? 0.456 +
        0.224 * split +
        0.075 * recoil -
        0.051 * shove +
        0.009 * split * wave
      : 0.68)
  const pos = atPool(
    side,
    0.06 + s * 0.029 + (active ? 0.022 * wave * (1 - split) : 0),
  )
  const crouch = active ? 0.34 + 0.18 * shove - 0.091 * split : 0.07
  body.place(pos, bearing + s * (pi / 2 + 0.25 + 0.32 * split), -0.09 * crouch)
  body.hips.rotation.set(0, s * 0.085 * wave, 0)
  body.chest.rotation.set(
    -0.084 -
      0.29 * shove +
      0.254 * recoil +
      0.038 * split -
      0.029 * wave * split,
    -s * (0.15 + 0.15 * wave),
    s * 0.055 * wave,
  )
  body.head.rotation.set(
    -0.018 + 0.155 * shove - 0.145 * recoil,
    -s * (0.16 + 0.32 * split),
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
      const near = s * (inside ? 0.041 : 0.126)
      const shoveTo = inside ? -0.295 * shove : 0.07 - 0.245 * shove
      const goal = atPool(
        mix(near + s * shoveTo, s * (inside ? 0.49 : 0.46), split),
        inside ? -0.124 - 0.08 * split : 0.14,
      )
      body.reach(
        i,
        vec(
          goal.x,
          (inside ? 1.34 : 1.46) +
            0.076 * wave +
            (inside
              ? -0.29
              : -0.11 - 0.17 * ease((t - 4.15 - s * 0.24) / 1.24)) *
              split,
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
}

export async function company(
  scene: T.Scene,
  ken: T.Group,
  faces: T.Texture,
  reduced: boolean,
) {
  const [uniform, left, right] = await Promise.all([
    rig('moretti'),
    rig('moretti', 'singlet', faces),
    rig('moretti', 'checks', faces),
  ])
  const partner = performances.get(uniform.scene)
  const joey = actor(uniform.scene, scene),
    men = [actor(left.scene, scene), actor(right.scene, scene)]
  const publican = actor(ken, scene),
    rest = restHand(publican.limbs[0].hand),
    react = expression(ken),
    watch = stance(ken, false)
  function pose(
    p: Point,
    clock: number,
    fight: number,
    flight: number,
    help: number,
    noise: number,
    spoken: number,
    subject?: Subject,
    eye = 1.56,
  ) {
    partner?.look(p.x, eye, p.z)
    const join = intervention(fight)
    men.forEach((m, i) =>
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
      joey.chest.rotation.z += join.split * 0.041 * Math.sin(clock * 3.7)
      const glance = ease(help / 0.49) * (1 - ease((help - 1.32) / 0.53))
      // Blend the glance back to Miller with watching the players.
      // Adding both twists could turn his face past the line of his back.
      joey.head.rotation.y += mix(
        join.split * 0.22 * Math.sin(clock * 3.1),
        0.82,
        glance,
      )
      joey.chest.rotation.y += 0.39 * glance
      const reach = ease((fight - 1.81) / 0.52)
      // Follow the moving chest rather than a point fixed above the
      // carpet. The hand bone is at the wrist, short of the palm.
      if (reach > 0)
        men.forEach((man, i) => {
          const target = man.chest.localToWorld(
            vec((i ? 1 : -1) * 0.087, 0.387, -0.129),
          )
          const from = joey.limbs[i].arm.getWorldPosition(new T.Vector3())
          target.lerp(from, 0.095)
          joey.reach(i, target, reach)
        })
    }
    if (flight < 0.58) {
      publican.place(bar, -1.94)
      if (!reduced) react(spoken, subject)
      watch(p.x, p.z, clock, !reduced, eye)
      const office = subject === 'office'
      const guarded = subject === 'rakov' || office
      const gesture = reduced || office ? 0 : Math.sin(pi * ease(spoken / 1.58))
      const recoil = guarded ? ease(spoken / 0.76) * (office ? 1 : 0.6) : 0
      const distraction = noise >= 0 ? ease(noise / 0.56) : fight >= 0 ? 1 : 0
      publican.chest.rotation.z += 0.018 * Math.sin(clock * 1.36)
      const lean = 1 - ease(flight / 0.58)
      publican.chest.rotation.x -=
        (0.139 + 0.028 * gesture - 0.06 * recoil) * lean
      publican.chest.rotation.z -= 0.012 * lean
      publican.head.rotation.x +=
        (0.213 - (1.585 - eye) * 0.4 - 0.052 * recoil) * lean
      publican.head.rotation.x +=
        0.02 * Math.sin(clock * 1.86) - 0.039 * gesture
      publican.head.rotation.y =
        mix(
          publican.head.rotation.y,
          0.47 + 0.065 * Math.sin(clock * 2.1),
          distraction,
        ) +
        0.54 * (1 - lean)
      if (!reduced && fight < 0 && noise < 0) {
        // Dismiss the lighter. At the mention of the office, check the door.
        if (subject === 'lighter')
          publican.head.rotation.y += 0.093 * Math.sin(9 * spoken) * gesture
        if (office)
          publican.head.rotation.y +=
            0.48 *
            ease((spoken - 1.58) / 0.5) *
            (1 - ease((spoken - 2.67) / 0.64))
      }
      publican.limbs[1].arm.rotateX(0.45 * gesture)
      publican.limbs[1].elbow.rotation.x +=
        0.95 * gesture + 0.125 * Math.sin(clock * 1.6)
      // Rest his forearm on the back edge of the counter. Release the
      // wrist first as he checks the fight and turns towards the office.
      publican.reach(0, vec(-2.08, 1.125, -0.754 + 0.012 * gesture), lean)
      rest(lean)
    } else {
      const k = escape(flight)
      publican.run(k)
      publican.chest.rotation.x -=
        k.lock * (0.217 + 0.04 * Math.sin(9 * flight))
      publican.head.rotation.set(
        -0.27 * k.lock,
        1.01 * (1 - ease((flight - 0.58) / 0.46)) +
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
