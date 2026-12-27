import { performances } from '../room/performance.ts'
import { expression } from './expression.ts'
import { Euler, Quaternion, Vector3, SkinnedMesh, type Object3D } from 'three'
import { smooth, focus, blink } from '../cid/moretti.ts'

const down = new Vector3(0, -1, 0)
const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
function joints(root: Object3D) {
  const body = root
    .getObjectsByProperty('isSkinnedMesh', true)
    .find((m) => m instanceof SkinnedMesh && m.material.name.endsWith('_body'))
  if (!(body instanceof SkinnedMesh)) throw new Error('Missing arrest rig')
  const bone = (id: string) => body.skeleton.getBoneByName(id)!
  // The cast inverse binds include the mesh quantisation transform.
  // Wrist targets are already in metres, so use the unposed bone directly.
  const anchor = (name: string, point: Vector3) =>
    performances.has(root)
      ? bone(name).worldToLocal(point)
      : point
          .applyMatrix4(body.bindMatrix)
          .applyMatrix4(
            body.skeleton.boneInverses[body.skeleton.bones.indexOf(bone(name))],
          )
  return {
    root,
    hips: bone('hips'),
    chest: bone('chest'),
    head: bone('head'),
    sides: ['l', 'r'].map((id) => ({
      leg: bone('leg_' + id + '_0'),
      knee: bone('leg_' + id + '_1'),
      foot: bone('foot_' + id),
      arm: bone('arm_' + id + '_0'),
      elbow: bone('arm_' + id + '_1'),
      hand: bone('hand_' + id),
      rest: bone('hand_' + id).position.clone(),
      // Cast.ts builds the flesh off the centreline of the source rig.
      // Solve for the cuff, then join the heel of the palm at that point.
      wrist: anchor(
        'arm_' + id + '_1',
        v(id === 'l' ? -0.28 : 0.28, 0.938, -0.014),
      ),
      heel: anchor('hand_' + id, v(id === 'l' ? -0.283 : 0.283, 0.938, -0.022)),
    })),
  }
}

type Side = ReturnType<typeof joints>['sides'][number]
// Locate the wrist in the lane. Use each rig's bone lengths and an elbow
// direction so the bend stays outside the other man's body.
function grip(
  { arm, elbow, hand, wrist, heel }: Side,
  target: Vector3,
  pole: Vector3,
  fingers: Vector3,
) {
  const from = arm.getWorldPosition(new Vector3())
  const inv = arm.parent!.getWorldQuaternion(new Quaternion()).invert()
  const aim = target.clone().sub(from).applyQuaternion(inv)
  const a = elbow.position.length(),
    b = wrist.length()
  const d = Math.min(aim.length(), a + b - 0.0001)
  aim.normalize()
  pole.applyQuaternion(inv)
  pole.addScaledVector(aim, -pole.dot(aim)).normalize()
  const k = (d * d + a * a - b * b) / (2 * d)
  const upper = aim
    .clone()
    .multiplyScalar(k)
    .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - k * k)))
  const lower = aim.multiplyScalar(d).sub(upper)
  arm.quaternion.setFromUnitVectors(down, upper.normalize())
  lower.applyQuaternion(arm.quaternion.clone().invert())
  elbow.quaternion.setFromUnitVectors(
    wrist.clone().normalize(),
    lower.normalize(),
  )
  // Roll the palm onto the fabric rather than driving the fingertips into it.
  const inverse = elbow.getWorldQuaternion(new Quaternion()).invert()
  hand.quaternion.setFromUnitVectors(down, fingers.normalize())
  const palm = v(hand.name === 'hand_l' ? 1 : -1, 0, 0).applyQuaternion(
    hand.quaternion,
  )
  const turn = Math.atan2(fingers.dot(palm.clone().cross(down)), palm.dot(down))
  hand.rotateY(-turn)
  hand.quaternion.premultiply(inverse)
  hand.position.copy(wrist).sub(heel.clone().applyQuaternion(hand.quaternion))
}

export function custody(victor: Object3D, joey: Object3D) {
  const man = joints(victor),
    officer = joints(joey)
  const smile = expression(joey)
  const rest = man.head.position.clone()
  const toMiller = new Quaternion().setFromEuler(
    new Euler(0.245, 2.264, -0.04, 'YXZ'),
  )
  const local = new Quaternion()
  const look = focus(joey)
  const saved = [
    man.root,
    man.hips,
    man.chest,
    man.head,
    ...man.sides.flatMap(({ leg, knee, foot, arm, elbow, hand }) => [
      leg,
      knee,
      foot,
      arm,
      elbow,
      hand,
    ]),
  ].map((b) => ({ b, q: new Quaternion() }))
  const plantedLeg = new Quaternion().setFromAxisAngle(down, 0.52)
  const start = new Vector3()
  const pinned = v(0.668, 0.283, -18.39)
  function hold(lookUp: number, clock: number, amused = 0, settled = false) {
    const lift = smooth(lookUp)
    const breath = Math.sin(clock * 2.19)
    // Uncurl the spine and turn the shoulder line first. The skull rests
    // back on the neck as he lifts his gaze, instead of pivoting at eye level.
    officer.chest.rotation.set(
      -0.882 + 0.22 * lift + 0.01 * breath,
      -0.18 * lift,
      0.015,
      'YXZ',
    )
    officer.head.position.set(
      0.018 * lift,
      0.697 - 0.037 * lift,
      -0.02 + 0.066 * lift,
    )
    officer.chest.getWorldQuaternion(local).invert().multiply(toMiller)
    officer.head.rotation.set(-0.07, 0.16, -0.04)
    officer.head.quaternion.slerp(local, smooth((lookUp - 0.06) / 0.94))
    officer.head.rotateZ(amused * 0.049)
    officer.head.rotateX(-0.034 * amused)
    for (const side of officer.sides) {
      side.arm.position.y = 0.52 - 0.042 * lift
      side.arm.position.z = -0.072 * lift
    }
    smile(amused)
    grip(
      officer.sides[0],
      v(0.86, 0.288, -18.283),
      v(0.55, 0, -0.3),
      v(0.118, -0.012, 0.046),
    )
    grip(
      officer.sides[1],
      v(0.639, 0.345, -18.356),
      v(-0.75, 0.08, -0.06),
      v(0.083, -0.009, -0.09),
    )
    look?.(-1.48, 1.76, -16.842, settled ? 0 : blink(clock))
  }
  // Continue the vault with the same skeleton. Rakov veers along the lane,
  // Joey drops onto one knee behind him, then looks up towards Miller.
  function land(m: number) {
    const t = smooth((m - 22.7) / 2.3)
    joey.visible = m > 22.7
    if (!joey.visible) return
    joey.position.set(
      0.838 + 0.95 * (1 - t),
      -0.516 + 0.54 * (1 - t),
      -18.8 - 0.24 * (1 - t),
    )
    joey.rotation.y = 2.89
    const [near, far] = officer.sides
    near.leg.rotation.set(0.39 + 0.1 * (1 - t), 0, -0.26)
    near.knee.rotation.x = -2.217 + 0.93 * (1 - t)
    near.foot.rotation.x = 0.043
    far.leg.rotation.set(1.29 - 0.81 * (1 - t), 0, 0.77, 'ZXY')
    far.leg.quaternion.premultiply(plantedLeg)
    far.knee.rotation.x = -1.41 + 0.42 * (1 - t)
    far.foot.rotation.set(0.12, 0, -0.77)
    hold(0, 0)
    if (t === 0) return
    for (const { b, q } of saved) q.copy(b.quaternion)
    start.copy(victor.position)
    victor.position.set(0.5, -0.831, -18.325)
    victor.rotation.y = -1.84
    man.hips.rotation.set(-1.57, 0, 0)
    man.chest.rotation.set(0.014, 0.06, 0)
    man.head.position.set(-0.009, 0.724, -0.069)
    man.head.rotation.set(0.045, -1.72, -0.105, 'YXZ')
    for (const [i, { leg, knee, foot }] of man.sides.entries()) {
      leg.rotation.set(0.055, 0, i ? 0.137 : -0.173)
      knee.rotation.set(i ? -0.23 : -0.225, 0, 0)
      foot.rotation.set(0.64, 0, i ? -0.29 : 0.23)
    }
    grip(man.sides[0], pinned, v(-0.1, 0.1, -1), v(-1, -0.12, 0.36))
    grip(
      man.sides[1],
      v(1.03, 0.023, -17.655),
      v(-0.85, -0.4, 0.43),
      v(1, 0.09, 0.16),
    )
    man.head.position.lerp(rest, 1 - t)
    for (const side of man.sides) side.hand.position.lerp(side.rest, 1 - t)
    victor.position.lerp(start, 1 - t)
    for (const { b, q } of saved) b.quaternion.slerp(q, 1 - t)
  }
  return { land, hold }
}
