import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The measurements are the span of a single material scan, in metres.
// Give each its own mip chain so the carpet stays steady on shallow views.
const spans = { carpet: 1.65, paint: 1.95, walnut: 1.72, cork: 0.96 }
type Surface = keyof typeof spans
export type Finish = number | { surface: Surface; tint: number }
export const timber = (tint = 0xffe5d4): Finish => ({ surface: 'walnut', tint })
export const enamel = (tint: number): Finish => ({ surface: 'paint', tint })
export async function finishes(loader: T.TextureLoader) {
  const materials = new Map<string, T.Material>([
    ['solid', new T.MeshLambertMaterial({ vertexColors: true })],
    ['tube', new T.MeshBasicMaterial({ color: 0xfff8dd })],
  ])
  await Promise.all(
    Object.keys(spans).map(async (id) => {
      const map = await loader.loadAsync('/cid/' + id + '.webp')
      map.wrapS = map.wrapT = T.MirroredRepeatWrapping
      map.anisotropy = 4
      map.colorSpace = T.SRGBColorSpace
      materials.set(
        id,
        id === 'walnut'
          ? new T.MeshPhongMaterial({
              map,
              vertexColors: true,
              shininess: 31,
              specular: 0x2e241e,
            })
          : new T.MeshLambertMaterial({ map, vertexColors: true }),
      )
    }),
  )
  const batches = new Map<string, T.BufferGeometry[]>()
  function add(geometry: T.BufferGeometry, finish: Finish | 'tube') {
    const key =
      finish === 'tube'
        ? 'tube'
        : typeof finish === 'number'
          ? 'solid'
          : finish.surface
    const parts = batches.get(key) ?? []
    parts.push(geometry)
    batches.set(key, parts)
    if (finish !== 'tube') colour(geometry, finish)
  }
  function install(scene: T.Scene) {
    for (const [key, parts] of batches) {
      const mesh = new T.Mesh(mergeGeometries(parts), materials.get(key)!)
      mesh.name = 'CID ' + key
      mesh.castShadow = key !== 'tube' && key !== 'carpet'
      mesh.receiveShadow = key !== 'tube'
      scene.add(mesh)
    }
    batches.clear()
  }
  return { add, install }
}

// Project in room space. Continuous grain across adjacent drawers, vertical
// grain up the jambs, and no stretching along the return edges of the desk.
export function colour(g: T.BufferGeometry, finish: Finish) {
  const { position: p, normal: n, uv } = g.attributes
  const base = new T.Color(typeof finish === 'number' ? finish : finish.tint)
  const col = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
  const surface = typeof finish === 'number' ? undefined : finish.surface
  if (surface) g.computeBoundingBox()
  const size = g.boundingBox?.getSize(new T.Vector3())
  const upright =
    size && surface === 'walnut' && size.y > Math.max(size.x, size.z)
  for (let i = 0; i < p.count; i++) {
    let light = 1
    if (surface) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      const top = Math.abs(n.getY(i)) > 0.6
      const end = !top && Math.abs(n.getX(i)) > 0.6
      const u = (end ? z : x) / spans[surface]
      const v = (top ? z : y) / spans[surface]
      uv.setXY(i, upright ? v : u, upright ? u : v)
      const edge = Math.min(4.8 - Math.abs(x), 3.6 - Math.abs(z))
      if (surface === 'carpet') {
        light = 0.46 + 0.54 * T.MathUtils.smoothstep(edge, 0, 0.69)
        // The front window washes out towards the middle of the room.
        light *= 1.13 - 0.3 * T.MathUtils.smoothstep(z, -2, 2)
      } else if (surface === 'paint') {
        const corner = Math.max(4.8 - Math.abs(x), 3.6 - Math.abs(z))
        const rail = Math.min(Math.abs(y - 0.95), 3.09 - y, y, corner)
        light = 0.62 + 0.38 * T.MathUtils.smoothstep(rail, 0, 0.34)
      }
    }
    col.setXYZ(i, base.r * light, base.g * light, base.b * light)
  }
  g.setAttribute('color', col)
}
