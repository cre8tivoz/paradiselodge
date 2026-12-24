import { Quaternion, Vector3, type Object3D } from 'three'
import { smooth, focus, blink } from '../cid/moretti.ts'

const down = new Vector3(0, -1, 0)
const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
function joints(root: Object3D) {
  const bone = (id: string) => root.getObjectByName(id)!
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
    })),
  }
}

type Side = ReturnType<typeof joints>['sides'][number]
// Locate the wrist in the lane. Use each rig's bone lengths and an elbow
// direction so the bend stays outside the other man's body.
function grip(
  { arm, elbow, hand }: Side,
  target: Vector3,
  pole: Vector3,
  fingers: Vector3,
) {
  const from = arm.getWorldPosition(new Vector3())
  const inv = arm.parent!.getWorldQuaternion(new Quaternion()).invert()
  const aim = target.clone().sub(from).applyQuaternion(inv)
  const a = elbow.position.length(),
    b = hand.position.length()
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
  elbow.quaternion.setFromUnitVectors(down, lower.normalize())
  fingers.applyQuaternion(elbow.getWorldQuaternion(new Quaternion()).invert())
  hand.quaternion.setFromUnitVectors(down, fingers.normalize())
}

export function custody(victor: Object3D, joey: Object3D) {
  const man = joints(victor),
    officer = joints(joey)
  const look = focus(joey)
  const saved = [
    man.root,
    man.hips,
    man.chest,
    man.head,
    ...man.sides.flatMap((s) => Object.values(s)),
  ].map((b) => ({ b, q: new Quaternion() }))
  const start = new Vector3()
  const pinned = v(0.668, 0.26, -18.39)
  function hold(lookUp: number, clock: number) {
    const lift = smooth(lookUp)
    const breath = Math.sin(clock * 2.19)
    officer.chest.rotation.set(-0.905 + 0.085 * lift + 0.012 * breath, 0, 0.048)
    officer.head.rotation.set(
      0.13 + lift * 1.1,
      -0.02 - 0.63 * lift,
      0.035,
      'XYZ',
    )
    grip(
      officer.sides[0],
      v(0.953, 0.226, -18.227),
      v(0.55, 0, -0.3),
      v(0.06, -0.125, 0.171),
    )
    grip(officer.sides[1], pinned, v(-0.75, 0.08, -0.06), v(0.13, -0.08, -0.06))
    look?.(-1.48, 1.76, -16.842, blink(clock))
  }
  // Continue the vault with the same skeleton. Rakov veers along the lane,
  // Joey drops onto one knee behind him, then looks up towards Miller.
  function land(m: number) {
    const t = smooth((m - 22.7) / 2.3)
    joey.visible = m > 22.7
    if (!joey.visible) return
    joey.position.set(
      0.76 + 0.95 * (1 - t),
      -0.516 + 0.54 * (1 - t),
      -18.92 - 0.24 * (1 - t),
    )
    joey.rotation.y = 2.89
    const [near, far] = officer.sides
    near.leg.rotation.set(0.39 + 0.1 * (1 - t), 0, -0.26)
    near.knee.rotation.x = -2.217 + 0.93 * (1 - t)
    near.foot.rotation.x = 0.043
    far.leg.rotation.set(1.29 - 0.81 * (1 - t), 0, 0.77, 'ZXY')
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
    man.head.rotation.set(0.07, -1.53, -0.08, 'YXZ')
    for (const [i, { leg, knee, foot }] of man.sides.entries()) {
      leg.rotation.set(0.055, 0, i ? 0.137 : -0.173)
      knee.rotation.set(i ? -0.23 : -0.225, 0, 0)
      foot.rotation.set(0.64, 0, i ? -0.29 : 0.23)
    }
    grip(man.sides[0], pinned, v(-0.1, 0.1, -1), v(-1, -0.12, 0.36))
    grip(
      man.sides[1],
      v(1.14, 0.006, -17.772),
      v(-0.5, -0.24, 1),
      v(1, 0, 0.16),
    )
    victor.position.lerp(start, 1 - t)
    for (const { b, q } of saved) b.quaternion.slerp(q, 1 - t)
  }
  return { land, hold }
}
