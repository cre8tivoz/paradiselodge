import { custody } from './custody.ts'
import {
  CustomBlending,
  ZeroFactor,
  OneMinusSrcAlphaFactor,
  CatmullRomCurve3,
  Mesh,
  Vector3,
  Quaternion,
  type Scene,
} from 'three'
import { reachArm } from '../room/reach.ts'
import { blink, focus, smooth } from '../cid/moretti.ts'
import { contact, rig } from '../room/actors.ts'
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const path = new CatmullRomCurve3(
  [
    [0.34, 1.68],
    [1.98, 1.57],
    [2.54, 0.68],
    [2.52, -5],
    [2.5, -10.35],
    [1.47, -11.99],
    [-1.22, -14.52],
    [-1.48, -17],
    [-1.48, -19.2],
  ].map(([x, z]) => new Vector3(x, 0, z)),
)
const length = path.getLength()
export async function runner(scene: Scene) {
  const [{ scene: actor }, { scene: joey }] = await Promise.all([
    rig('victor'),
    rig('moretti'),
  ])
  const pair = custody(actor, joey)
  // Static sunlight is baked before the men arrive. Pool the contact
  // shade under each leg, torso and supporting knee in the lane.
  const shade = [
    [0.57, -18.3, 2.92, 1.04, -0.27],
    [0.98, -18.18, 1.65, 1.04, -0.27],
    [-0.11, -18.6, 1.56, 0.43, -0.23],
    [-0.09, -18.25, 1.66, 0.48, -0.05],
    [-0.23, -18.84, 0.53, 0.31, -0.25],
    [-0.388, -18.29, 0.53, 0.31, -0.11],
    [0.91, -18.88, 1.64, 1.21, 0],
    [0.33, -18.85, 0.55, 0.67, 0],
    [1.205, -18.145, 0.53, 0.49, 0],
    [0.974, -17.78, 0.82, 0.5, -0.26],
    [0.34, -18.39, 2.44, 1.68, -0.29],
  ].map(([x, z, w, h, r]) => {
    const g = contact(w, h)
    g.position.set(x, -0.033, z)
    g.rotation.y = r
    g.material.blending = CustomBlending
    g.material.blendSrc = ZeroFactor
    g.material.blendDst = OneMinusSrcAlphaFactor
    return g
  })
  scene.add(joey, ...shade)
  const shadow = contact(1.1, 1.28)
  for (const rigged of [actor, joey])
    rigged.traverse((obj) => {
      if (obj instanceof Mesh) obj.receiveShadow = true
    })
  scene.add(actor, shadow)
  const run = chasePose(
    actor,
    shadow,
    matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  return {
    hold: pair.hold,
    victor(m: number, pace: number, dt: number) {
      const p = run(m, pace, dt)
      pair.land(m)
      shadow.visible = m < 23.9
      for (const contact of shade) {
        contact.visible = m > 23
        contact.material.opacity = 0.76 * smooth((m - 23) / 2)
      }
      return p
    },
  }
}
export function chasePose(
  actor: import('three').Object3D,
  shadow: ReturnType<typeof contact>,
  reduced = false,
) {
  const bone = (name: string) => actor.getObjectByName(name)!
  const chest = bone('chest'),
    head = bone('head'),
    hips = bone('hips')
  const limbs = ['l', 'r'].map((tag) => {
    const arm = bone('arm_' + tag + '_0')
    return {
      arm,
      hand: bone('hand_' + tag),
      bind: arm.quaternion.clone(),
      elbow: bone('arm_' + tag + '_1'),
      leg: bone('leg_' + tag + '_0'),
      knee: bone('leg_' + tag + '_1'),
      foot: bone('foot_' + tag),
    }
  })
  const pitch = new Quaternion(),
    axis = new Vector3(1, 0, 0)
  const eyes = focus(actor, 'victor_face', 1.65)
  const rail = new Vector3(-1.77, 1.217, -17)
  let run = 0
  function pose(m: number, pace: number, dt: number) {
    const t = clamp(m / length),
      p = path.getPointAt(t),
      dir = path.getTangentAt(t)
    // The hand reaches the top before the hips cross the low paling.
    // Keep its target in world space throughout the weight transfer.
    const distance = p.z + 17
    const vault = clamp(1 - ((distance + 0.05) / 1.39) ** 2)
    const tuck =
      smooth((1 - distance) / 0.38) * smooth((distance + 0.04) / 0.26)
    const brace =
      smooth((1.28 - distance) / 0.73) * smooth((distance + 0.23) / 0.52)
    run += (pace - run) * (1 - Math.exp(-dt * 14))
    const land = smooth((-p.z - 17.72) / 0.71)
    const a = (m * 2 * Math.PI) / 2.71,
      swing = run * (1 - vault) * (1 - land)
    const turn = smooth(m / 0.94)
    const yaw = Math.atan2(-dir.x, -dir.z)
    actor.rotation.y = -Math.PI * (1 - turn) + turn * yaw
    actor.position.set(
      p.x,
      0.012 +
        0.65 * vault -
        0.17 * land +
        (0.029 - 0.045 * Math.cos(2 * a)) * swing,
      p.z,
    )
    shadow.visible = p.z > -18.54
    shadow.position.set(p.x, 0.016, p.z)
    shadow.material.opacity = 0.92 - vault * 0.87
    hips.rotation.x = 0
    hips.rotation.y = -0.14 * Math.cos(a) * swing + 0.32 * vault
    hips.rotation.z = 0.115 * vault
    chest.rotation.set(
      -0.185 * run - 0.77 * vault - 0.41 * brace - 0.84 * land,
      0.27 * Math.cos(a) * swing - 0.42 * vault,
      0.08 * Math.sin(a) * swing + 0.26 * brace,
    )
    head.rotation.set(
      0.105 * run + 0.41 * vault,
      0.19 * (1 - turn) + 0.59 * (1 - run) * turn,
      0,
    )
    eyes?.(
      p.x + dir.x * 3,
      1.32,
      p.z + dir.z * 3,
      !reduced && run > 0.25 ? blink(m * 0.23) : 0,
    )
    limbs.forEach(({ arm, bind, elbow, hand, leg, knee, foot }, i) => {
      const u = a + i * Math.PI
      // Offset the wrist and elbow recovery from the shoulder drive.
      // Fade to the planted hand solution before taking weight on the fence.
      hand.rotation.set(
        0.1 * Math.cos(u - 0.85) * swing,
        (i ? -0.08 : 0.08) * swing,
        0,
      )
      elbow.rotation.set(0, 0, 0)
      leg.rotation.z = (i ? 0.31 : 0.43) * vault
      const flex =
        (0.71 - 0.49 * Math.cos(u) + 0.48 * Math.sin(u)) * swing +
        vault * (i ? 2.12 : 2.31) +
        land * 1.22
      leg.rotation.x =
        (0.32 + 0.75 * Math.cos(u)) * swing +
        vault * (i ? 1.8 : 2.07) +
        0.64 * tuck +
        land * (i ? 0.45 : 0.73)
      knee.rotation.x = -flex
      foot.rotation.z = 0
      foot.rotation.x =
        (0.52 * flex - 0.3 * leg.rotation.x) * (1 - land) +
        land * (flex - leg.rotation.x)
      arm.quaternion
        .copy(
          pitch.setFromAxisAngle(
            axis,
            (-0.46 - 0.81 * Math.cos(u - 0.32)) * swing +
              vault * (i ? 0.67 : -0.56),
          ),
        )
        .multiply(bind)
      elbow.rotation.x =
        0.15 + (0.95 - 0.19 * Math.cos(u - 0.55)) * swing + vault * 0.25
    })
    reachArm(limbs[0], 0, rail, brace)
    return p
  }
  return pose
}
