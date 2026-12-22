import * as T from 'three'
const down = new T.Vector3(0, -1, 0)
// Two-link arm solver. Elbows bend below the line of the reach. Targets
// are world positions so the palms can stay on moving shoulders or the lock.
export function reachArm(
  {
    arm,
    elbow,
    hand,
  }: { arm: T.Object3D; elbow: T.Object3D; hand: T.Object3D },
  i: number,
  target: T.Vector3,
  weight = 1,
) {
  if (weight <= 0) return
  const s = i ? 1 : -1
  const from = arm.getWorldPosition(new T.Vector3())
  const inv = arm.parent!.getWorldQuaternion(new T.Quaternion()).invert()
  const aim = target.clone().sub(from).applyQuaternion(inv)
  const length = Math.min(0.628, Math.max(0.115, aim.length()))
  aim.normalize()
  const pole = new T.Vector3(0.57 * s, -1, 0.38)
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
