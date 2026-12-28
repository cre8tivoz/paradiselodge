import {
  LinearInterpolant,
  MeshLambertMaterial,
  SkinnedMesh,
  Vector3,
  type Object3D,
} from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { speaking } from '../dialogue/performance.ts'

type Performance = {
  look: (x: number, y: number, z: number, blink?: number) => void
  smile: number
  answer: number
  frown: number
  moving: boolean
}
export const performances = new WeakMap<Object3D, Performance>()

// The two patches (skin and inner lids/lips) use identical target order.
// Sample only facial tracks. Game poses retain ownership of the joints.
export function perform(gltf: GLTF, id: string) {
  const root = gltf.scene
  const meshes = root.getObjectsByProperty(
    'isSkinnedMesh',
    true,
  ) as SkinnedMesh[]
  const patches = meshes.filter(
    (m) => m.morphTargetDictionary?.jawOpen !== undefined,
  )
  if (patches.length !== 2) throw Error('Incomplete portrait: ' + id)
  const face = patches[0]
  const weights = face.morphTargetInfluences!
  const keys = face.morphTargetDictionary!
  patches[1].morphTargetInfluences = weights
  for (const mesh of meshes) {
    const original = mesh.material
    if (Array.isArray(original)) throw Error('Unexpected cast material')
    mesh.frustumCulled = false
    if (id === 'rosie') mesh.userData.rosie = true
    const map =
      'map' in original
        ? (original.map as import('three').Texture | null)
        : null
    if (map) map.anisotropy = 4
    const textured = !!mesh.geometry.attributes.uv
    const part = patches.includes(mesh)
      ? textured
        ? 'face'
        : 'lids'
      : textured
        ? 'body'
        : 'ears'
    mesh.material = new MeshLambertMaterial({
      name: id + '_' + part,
      map,
      vertexColors: !!mesh.geometry.attributes.color,
      side: original.side,
      color: 0xfffcfa,
    })
    original.dispose()
  }
  const tracks = new Map<
    string,
    { duration: number; sample: LinearInterpolant }
  >()
  for (const clip of gltf.animations) {
    const track = clip.tracks.find((t) =>
      t.name.endsWith('.morphTargetInfluences'),
    )
    if (!track) continue
    tracks.set(clip.name, {
      duration: clip.duration,
      sample: new LinearInterpolant(track.times, track.values, weights.length),
    })
  }
  const idle = tracks.get('Living idle')!
  if (!idle) throw Error('Missing facial rest track: ' + id)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const isRosie = id === 'rosie'
  const head = root.getObjectByName(isRosie ? 'Head' : 'head')!
  const target = new Vector3()
  const clamp = (n: number) => Math.min(1, Math.max(0, n))
  const state: Performance = {
    smile: 0,
    answer: 0,
    frown: 0,
    moving: true,
    look(x, y, z, blink = 0) {
      const line = speaking && tracks.get(speaking.name)
      const active = state.moving && !reduced
      const restTime = active
        ? (performance.now() * 0.001 + (isRosie ? 1.7 : 0)) % idle.duration
        : 0
      const values =
        line && speaking && !reduced
          ? line.sample.evaluate(speaking.elapsed())
          : idle.sample.evaluate(restTime)
      for (let i = 0; i < weights.length; i++) weights[i] = values[i]
      if (line && !reduced) return
      weights[keys.blinkLeft] = weights[keys.blinkRight] = active ? blink : 0
      // Eyes lead the last part of a turn. Fade off behind the ear so
      // walking past the actor never flips their gaze through the skull.
      head.worldToLocal(target.set(x, y, z))
      const depth = target.z * (isRosie ? 1 : -1)
      const gain = clamp(depth / 0.38) / Math.max(0.38, depth)
      const dx = target.x * (isRosie ? 1 : -1) * gain * 1.48
      const dy = (target.y + (isRosie ? -0.12 : 0.012)) * gain * 1.8
      weights[keys.lookLeft] = clamp(dx + values[keys.lookLeft] * 0.45)
      weights[keys.lookRight] = clamp(-dx + values[keys.lookRight] * 0.45)
      weights[keys.lookUp] = clamp(dy)
      weights[keys.lookDown] = clamp(-dy)
      weights[keys.smileLeft] = state.smile * 0.91
      weights[keys.smileRight] = state.smile * 0.73
      weights[keys.squint] = Math.max(weights[keys.squint], state.smile * 0.55)
      weights[keys.jawOpen] =
        id === speaking?.actor && !reduced && speaking?.jaw
          ? speaking.jaw()
          : state.answer
      weights[keys.browKnit] = state.frown
    },
  }
  performances.set(root, state)
}
