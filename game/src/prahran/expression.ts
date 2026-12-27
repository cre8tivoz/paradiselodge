import { performances } from '../room/performance.ts'
import { Float32BufferAttribute, SkinnedMesh, type Object3D } from 'three'
import { smooth } from '../cid/moretti.ts'

const bell = (x: number) => Math.exp(-x * x)

// A closed-mouth smile on the existing portrait. Work in millimetres from
// the eye line, before skinning. Keep both copies of the lid boundary together.
export function expression(joey: Object3D) {
  const cast = performances.get(joey)
  if (cast)
    return (value: number) => {
      cast.smile = value
    }
  const face = joey
    .getObjectsByProperty('isSkinnedMesh', true)
    .find((m) => m instanceof SkinnedMesh && m.material.name === 'moretti_face')
  if (!(face instanceof SkinnedMesh))
    throw new Error('Missing Moretti portrait')
  // Pull the open shirt together as the shoulders reach forward.
  const uniform = joey
    .getObjectsByProperty('isSkinnedMesh', true)
    .find((m) => m instanceof SkinnedMesh && m.material.name.endsWith('_body'))
  if (uniform instanceof SkinnedMesh) {
    const position = uniform.geometry.attributes.position
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      if (y < 1.27 || z > -0.056 || Math.abs(x) > 0.145) continue
      const fold =
        bell(x / 0.073) *
        bell((y - 1.414) / 0.083) *
        smooth((-z - 0.056) / 0.046)
      position.setXYZ(
        i,
        x * (1 - 0.18 * fold),
        y + 0.044 * fold,
        z - 0.024 * fold,
      )
    }
    uniform.geometry.computeVertexNormals()
  }
  const g = face.geometry,
    p = g.attributes.position
  const delta = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 1000,
      r = Math.abs(x),
      h = (p.getY(i) - 1.661) * 1000
    if (h < -106) {
      const shadow =
        1 - 0.54 * bell((h + 139) / 23) - 0.29 * smooth((-h - 158) / 41)
      const c = g.attributes.color
      c.setXYZ(i, c.getX(i) * shadow, c.getY(i) * shadow, c.getZ(i) * shadow)
    }
    const front = smooth((-p.getZ(i) - 0.042) / 0.043)
    if (!front || h > 15 || h < -108) continue
    const side = x > 0 ? 1 : 0.81
    const corner = bell((r - 28) / 14) * bell((h + 66) / 15)
    const lip = bell(r / 32) * bell((h + 65) / 12)
    const cheek = bell((r - 42) / 19) * bell((h + 32) / 22)
    const lid = bell((r - 31) / 15) * bell((h + 5) / 5.4)
    const amount = front * side * 0.001
    delta[3 * i] = amount * Math.sign(x) * (3.1 * corner + 0.85 * cheek)
    delta[3 * i + 1] =
      amount * (7.3 * corner + 0.65 * lip + 2.4 * cheek + 1.15 * lid)
    delta[3 * i + 2] = amount * (3.8 * corner - 2.2 * cheek + 0.7 * lip)
  }
  const smile = new Float32BufferAttribute(delta, 3)
  smile.name = 'smile'
  g.morphAttributes.position!.push(smile)
  face.updateMorphTargets()
  const weights = face.morphTargetInfluences!
  return (value: number) => {
    weights[weights.length - 1] = value
  }
}
