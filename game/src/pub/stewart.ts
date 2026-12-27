import { performances } from '../room/performance.ts'
import * as T from 'three'
import { ease } from './blocking.ts'
import type { Exhibit } from './case.ts'

export type Subject = Exhibit | 'office'

// Add two small expression shapes to the portrait. The shared blink
// remains channel zero. Use bind space so they follow his head turns.
export function expression(root: T.Group) {
  const cast = performances.get(root)
  if (cast)
    return (t: number, topic?: Subject) => {
      const speech = ease(t / 0.26) * (1 - ease((t - 1.22) / 0.6))
      cast.answer =
        topic === 'office'
          ? 0
          : speech * (0.26 + 0.14 * Math.sin(t * 20) + 0.09 * Math.sin(t * 33))
      cast.frown =
        (topic === 'office' ? 0.85 : topic === 'rakov' ? 0.68 : 0.18) *
        ease(t / 0.56)
    }
  const face = root
    .getObjectsByProperty('isSkinnedMesh', true)
    .find(
      (m) => m instanceof T.SkinnedMesh && m.material.name.endsWith('_face'),
    )
  if (!(face instanceof T.SkinnedMesh) || !face.morphTargetInfluences)
    return () => {}
  const g = face.geometry,
    pos = g.attributes.position
  const jaw = new Float32Array(3 * pos.count),
    brow = new Float32Array(3 * pos.count)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 1000,
      h = (pos.getY(i) - 1.646) * 1000
    const front = ease((-pos.getZ(i) - 0.052) / 0.04)
    const lower =
      front *
      ease((-h - 59) / 13) *
      ease((h + 139) / 35) *
      ease((55 - Math.abs(x)) / 32)
    jaw[i * 3 + 1] = -0.0048 * lower
    jaw[i * 3 + 2] = 0.0017 * lower
    const frown =
      front *
      ease((h - 4) / 10) *
      ease((40 - h) / 23) *
      ease((49 - Math.abs(x)) / 28)
    brow[i * 3] = -0.0015 * Math.sign(x) * frown
    brow[i * 3 + 1] = -0.0036 * frown
  }
  g.morphAttributes.position.push(
    new T.BufferAttribute(jaw, 3),
    new T.BufferAttribute(brow, 3),
  )
  face.updateMorphTargets()
  const weights = face.morphTargetInfluences
  return (t: number, topic?: Subject) => {
    // A short answer, then the jaw settles. The accusation is Miller's line.
    const speech = ease(t / 0.26) * (1 - ease((t - 1.22) / 0.6))
    weights[1] =
      topic === 'office'
        ? 0
        : speech * (0.5 + 0.3 * Math.sin(t * 20) + 0.19 * Math.sin(t * 33))
    weights[2] =
      (topic === 'office' ? 1 : topic === 'rakov' ? 0.84 : 0.22) *
      ease(t / 0.56)
  }
}

// Heel of the hand on the counter, fingers curling in towards the glasses.
// Solve the wrist relative to the elbow so the hand stays flat while he shifts.
export function restHand(hand: T.Object3D) {
  const fingers = new T.Vector3(-0.81, 0.11, -0.58).normalize()
  const thumb = new T.Vector3()
    .crossVectors(new T.Vector3(0, -1, 0), fingers)
    .normalize()
  const palm = new T.Vector3().crossVectors(fingers, thumb)
  const rest = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(palm, fingers, thumb),
  )
  const local = new T.Quaternion()
  return (weight: number) => {
    hand.parent!.getWorldQuaternion(local)
    hand.quaternion.slerp(local.invert().multiply(rest), weight)
  }
}
