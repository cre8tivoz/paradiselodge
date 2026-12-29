// Run on an unmodified copy of the four December portrait rigs, never on the
// output. Only the baked attributes change. There is no runtime fitting pass.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

const smooth = (x) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}
const bell = (x) => Math.exp(-x * x)
const mix = (x, y, t) => x + (y - x) * t

// Measurements in mm from the individual rest poses. The neck axis is
// behind the jaw, and does not follow the forward slope of the chin.
const fits = {
  moretti: {
    shoulder: 1446,
    neck: 1550,
    ear: 1650,
    inset: -2.2,
    back: 4,
    lift: -3,
  },
  victor: {
    shoulder: 1441,
    neck: 1558,
    ear: 1645,
    inset: -1.1,
    back: -5,
    lift: -2,
  },
  stewart: {
    shoulder: 1447,
    neck: 1510,
    ear: 1627,
    inset: 5.8,
    back: -6,
    lift: -1,
  },
  rosie: { shoulder: 1305, neck: 1370 },
}

function sculpt(id, points) {
  const joey = id === 'moretti',
    rosie = id === 'rosie'
  const fit = fits[id]
  for (const v of points) {
    const { x, y, z } = v.p
    const r = Math.abs(x),
      side = Math.sign(x)
    if (v.ear) {
      // Seat the root under the temple. Tuck the helix back, leaving
      // the lower lobe close to the jaw. Preserve the internal folds.
      const h = (y - fit.ear) / 30
      v.p.x += side * (fit.inset + 1.1 * h)
      v.p.y += fit.lift
      v.p.z += fit.back + 2.3 * h
      continue
    }
    const h = y - fit.neck
    const arm =
      smooth((r - 85) / 87) *
      smooth((y - fit.shoulder + 210) / 103) *
      smooth((fit.shoulder + 88 - y) / 77)
    const neck =
      smooth((h + 56) / 55) * smooth((90 - h) / 78) * smooth((111 - r) / 43)
    const crown = smooth((h - 87) / 83) * smooth(((rosie ? -z : z) + 84) / 50)
    // Preserve eyelids, facial performance and the mouth cavity.
    const profile =
      smooth((r - 35) / 25) *
      smooth((h + 30) / 65) *
      smooth(((rosie ? -z : z) + 86) / 41)
    v.relax = Math.max(
      arm * (joey ? smooth((y - 1330) / 72) : 0.26),
      neck * 0.25,
      crown * (rosie ? 0.12 : 0.29),
      profile * 0.2,
    )
    v.blend = arm
    if (rosie) {
      // Keep the spectacles out of the hair and preserve the cardigan opening.
      v.relax *= smooth((99 - z) / 53)
      v.p.z -= 4 * bell((y - 1480) / 83) * smooth((-z - 61) / 50)
      v.p.x *= 1 - 0.03 * bell((y - 1405) / 66) * smooth((r - 94) / 36)
      continue
    }
    // Round the occiput and bring the nape into the upper trapezius.
    const rear = smooth((z - 6) / 49)
    v.p.z +=
      rear * ((joey ? 7 : 4) * bell((y - 1672) / 69) - 4 * bell((h - 16) / 31))
    v.p.x +=
      side * neck * (2.3 * bell((z + 12 + 0.48 * h) / 12) - 3.2 * bell(h / 32))
    v.p.z += neck * (joey ? 4 : 3) * smooth((-z - 27) / 40) * bell(h / 23)
    if (joey && arm > 0) {
      // Ease the epaulette over the sleeve head. Add volume above the
      // humerus and relieve the crease under the arm without moving the hem.
      const cap = smooth((r - 132) / 67) * smooth((y - 1340) / 92)
      const radius = new Vector3(r - 178, y - 1377, z - 31)
      const length = Math.hypot(radius.x / 87, radius.y / 104, radius.z / 99)
      const fit = cap * smooth((length - 0.72) / 0.19)
      radius.x *= side
      if (fit) v.p.addScaledVector(radius, fit * 0.78 * (1 / length - 1))
      v.dome = new Vector3(
        (side * (r - 178)) / 87 ** 2,
        (y - 1377) / 104 ** 2,
        (z - 31) / 99 ** 2,
      ).normalize()
      v.cap = fit
    }
  }

  // Relax irregular spacing around the sleeve and skull. Copies either side
  // of a UV cut share a neighbourhood but keep their individual UVs.
  const active = points.filter((v) => v.relax > 0)
  for (let pass = 0; pass < 7; pass++) {
    for (const v of active) {
      const mean = new Vector3()
      let total = 0
      for (const other of v.neighbours) {
        const w = 1 / Math.max(1, v.p.distanceTo(other.p))
        mean.addScaledVector(other.p, w)
        total += w
      }
      v.step = total ? mean.divideScalar(total).sub(v.p) : mean
      const tangent = v.blend > 0 && joey ? 0.28 : 0.04
      const normal = v.step.dot(v.n)
      v.step
        .multiplyScalar(tangent)
        .addScaledVector(v.n, normal * (1 - tangent))
      v.step.clampLength(0, 2.7).multiplyScalar(v.relax * 0.42)
    }
    for (const v of active) v.p.add(v.step)
  }

  // Spread the arm rotation over the yoke. Diffuse along the mesh, never
  // across the air gap between a sleeve and the side of the shirt.
  const arms = active.filter((v) => v.blend > 0)
  for (let pass = 0; pass < 12; pass++) {
    for (const v of arms) {
      const avg = new Float64Array(v.w.length)
      let total = 0
      for (const o of v.neighbours) {
        const k = 1 / Math.max(3, v.p.distanceTo(o.p))
        for (let j = 0; j < avg.length; j++) avg[j] += k * o.w[j]
        total += k
      }
      const strength = (rosie ? 0.28 : joey ? 0.84 : 0.5) * v.blend
      if (total)
        for (let j = 0; j < avg.length; j++)
          avg[j] = mix(v.w[j], avg[j] / total, strength)
      v.next = total ? avg : v.w
    }
    for (const v of arms) v.w = v.next
  }
  if (joey)
    for (const v of arms) {
      // The shoulder seam and the armhole move as one arc. Prevent the
      // armpit pulling the shirt front into the deltoid on a back swing.
      const { x, y } = v.rest
      const arm = x < 0 ? 3 : 6
      const curve = smooth((Math.abs(x) - 112) / 147)
      const t = smooth((y - 1368) / 67) * v.blend * 0.89
      const total = v.w[1] + v.w[arm]
      v.w[arm] = mix(v.w[arm], curve * total, t)
      v.w[1] = total - v.w[arm]
    }
}

// Do this in the final integer lattice. Thin triangles near UV cuts can
// invert during smoothing or rounding. Restore their local displacement
// towards the original surface until every triangle keeps its orientation.
function guardSurface(points, triangles, unit, origin) {
  const packed = (p) =>
    p.clone().sub(origin).divideScalar(unit).round().clampScalar(-32767, 32767)
  for (const v of points) {
    v.base = packed(v.rest)
    v.final = packed(v.p)
  }
  const normal = (a, b, c) => b.clone().sub(a).cross(c.clone().sub(a))
  const pairs = points.filter((v) => v.pair)
  const faces = triangles.map(([a, b, c]) => [
    a,
    b,
    c,
    normal(a.base, b.base, c.base),
  ])
  for (let pass = 0; ; pass++) {
    const bad = new Set()
    for (const [a, b, c, n] of faces) {
      if (normal(a.final, b.final, c.final).dot(n) < 0.24 * n.lengthSq()) {
        bad.add(a)
        bad.add(b)
        bad.add(c)
      }
    }
    if (!bad.size) break
    // Roll both sides back together, including tight folds under the chin.
    for (const v of pairs)
      if (bad.has(v) || bad.has(v.pair)) {
        bad.add(v)
        bad.add(v.pair)
      }
    assert(pass < 128)
    for (const v of bad) v.final.lerp(v.base, pass < 5 ? 0.42 : 1).round()
  }
  for (const v of pairs) assert(v.final.distanceTo(v.pair.final) * unit < 0.15)
  for (const v of points) v.p.copy(v.final).multiplyScalar(unit).add(origin)
}

// Repack only changed Meshopt streams. Preserve the original index order,
// embedded WebP, morph deltas, skeleton and animation data byte for byte.
function refine(id, source) {
  const bytes = gunzipSync(source)
  const end = 20 + bytes.readUInt32LE(12)
  const doc = JSON.parse(bytes.subarray(20, end))
  const bin = bytes.subarray(end + 8)
  assert(!doc.extras?.profileFit, 'Already fitted')
  assert.equal(doc.asset.version, '2.0')
  assert.equal(doc.skins.length, 1)
  const changed = new Map()
  function decode(i, edit = false) {
    const a = doc.accessors[i]
    const view = doc.bufferViews[a.bufferView]
    const ext = view.extensions.EXT_meshopt_compression
    assert(!ext.filter && (!edit || (!a.byteOffset && a.count === ext.count)))
    const data = new Uint8Array(view.byteLength)
    MeshoptDecoder.decodeGltfBuffer(
      data,
      ext.count,
      ext.byteStride,
      bin.subarray(ext.byteOffset, ext.byteOffset + ext.byteLength),
      ext.mode,
    )
    if (edit) changed.set(ext, data)
    return edit
      ? data
      : data.slice(a.byteOffset, a.byteOffset + a.count * ext.byteStride)
  }
  const skin = doc.skins[0]
  const root = doc.nodes[skin.joints[0]]
  const bind = new Float32Array(decode(skin.inverseBindMatrices).buffer)
  const origin = new Vector3()
    .fromArray(root.translation)
    .add(new Vector3().fromArray(bind, 12))
    .multiplyScalar(1000)
  const unit = (bind[0] * 1000) / 32767
  const weld = new Map(),
    triangles = []
  for (const primitive of doc.meshes.flatMap((m) => m.primitives)) {
    const a = primitive.attributes
    if (a.TEXCOORD_0 === undefined && primitive.targets) continue
    const ear = a.TEXCOORD_0 === undefined
    const xyz = new Int16Array(decode(a.POSITION, true).buffer)
    const normal = new Int8Array(decode(a.NORMAL, true).buffer)
    const joints = decode(a.JOINTS_0, true),
      weights = decode(a.WEIGHTS_0, true)
    const accessor = doc.accessors[a.POSITION]
    const ix = new Uint16Array(decode(primitive.indices).buffer)
    assert.equal(xyz.length, 4 * accessor.count)
    accessor.min = [Infinity, Infinity, Infinity]
    accessor.max = [-Infinity, -Infinity, -Infinity]
    const vertices = []
    for (let k = 0; k < xyz.length; k += 4) {
      const key = xyz[k] + ',' + xyz[k + 1] + ',' + xyz[k + 2]
      let v = weld.get(key)
      if (!v) {
        const p = new Vector3()
          .fromArray(xyz, k)
          .multiplyScalar(unit)
          .add(origin)
        const w = new Float64Array(skin.joints.length)
        for (let i = k; i < k + 4; i++) w[joints[i]] += weights[i]
        v = {
          p,
          face: !!primitive.targets,
          rest: p.clone(),
          w,
          n: new Vector3(),
          smooth: new Vector3(),
          ear,
          neighbours: new Set(),
          copies: [],
        }
        weld.set(key, v)
      }
      v.n.add(new Vector3().fromArray(normal, k))
      v.copies.push({ k, xyz, normal, weights, joints, accessor })
      vertices.push(v)
    }
    for (let k = 0; k < ix.length; k += 3) {
      const a = vertices[ix[k]],
        b = vertices[ix[k + 1]],
        c = vertices[ix[k + 2]]
      a.neighbours.add(b).add(c)
      b.neighbours.add(c).add(a)
      c.neighbours.add(a).add(b)
      triangles.push([a, b, c])
    }
  }
  // Face and body were quantised separately. Across their boundary some
  // corresponding vertices differ by a few hundredths of a millimetre.
  // Pin each pair to the same position and bone weights before fitting.
  const points = [...weld.values()]
  for (const v of points) {
    if (!v.face || Math.abs(v.p.z) > 105) continue
    const p = v.p.clone().sub(origin).divideScalar(unit).round()
    let nearest
    let best = 0.13
    for (let x = -3; x <= 3; x++)
      for (let y = -3; y <= 3; y++)
        for (let z = -3; z <= 3; z++) {
          const u = weld.get([p.x + x, p.y + y, p.z + z].join(','))
          if (!u || u.face || u.ear) continue
          const d = u.p.distanceTo(v.p)
          if (d < best) {
            best = d
            nearest = u
          }
        }
    if (nearest) {
      v.p.copy(nearest.p)
      v.pair = nearest
      for (const { k, weights, joints } of v.copies) {
        const src = nearest.copies[0]
        weights.set(src.weights.subarray(src.k, src.k + 4), k)
        joints.set(src.joints.subarray(src.k, src.k + 4), k)
      }
    }
  }
  for (const v of points) v.n.normalize()
  sculpt(id, points)
  for (const v of points) if (v.pair) v.p.copy(v.pair.p)
  guardSurface(points, triangles, unit, origin)
  for (const [a, b, c] of triangles) {
    const face = b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p)).normalize()
    for (const v of [a, b, c]) v.smooth.add(face)
  }
  for (const v of points) {
    const pos = v.final.toArray()
    const n = v.smooth.normalize()
    if (v.cap && n.dot(v.dome) > 0) n.lerp(v.dome, v.cap * 0.73).normalize()
    for (const { k, xyz, normal, joints, weights, accessor } of v.copies) {
      if (v.blend > 0) {
        const ids = Array.from(v.w.keys())
          .sort((a, b) => v.w[b] - v.w[a])
          .slice(0, 4)
        const sum = ids.reduce((s, i) => s + v.w[i], 0)
        let left = 255
        for (let j = 3; j >= 0; j--) {
          const weight = j ? Math.round((v.w[ids[j]] * 255) / sum) : left
          joints[k + j] = weight ? ids[j] : 0
          weights[k + j] = weight
          left -= weight
        }
      }
      if (v.relax && n.dot(v.n) > 0.15) {
        const dir = new Vector3()
          .fromArray(normal, k)
          .normalize()
          .lerp(n, Math.min(0.92, v.relax * 1.6))
          .normalize()
        dir.multiplyScalar(127).round().toArray(normal, k)
      }
      for (let j = 0; j < 3; j++) {
        xyz[k + j] = pos[j]
        accessor.min[j] = Math.min(accessor.min[j], xyz[k + j])
        accessor.max[j] = Math.max(accessor.max[j], xyz[k + j])
      }
    }
  }
  const parts = []
  let offset = 0
  for (const view of doc.bufferViews) {
    const stream = view.extensions?.EXT_meshopt_compression ?? view
    const data = changed.has(stream)
      ? MeshoptEncoder.encodeGltfBuffer(
          changed.get(stream),
          stream.count,
          stream.byteStride,
          stream.mode,
        )
      : bin.subarray(stream.byteOffset, stream.byteOffset + stream.byteLength)
    stream.byteOffset = offset
    stream.byteLength = data.length
    const pad = Buffer.alloc(-data.length & 3)
    parts.push(data, pad)
    offset += data.length + pad.length
  }
  doc.buffers[0].byteLength = offset
  doc.extras = { ...doc.extras, profileFit: 1 }
  const json = Buffer.from(JSON.stringify(doc))
  const length = (json.length + 3) & ~3
  const header = Buffer.alloc(28 + length, 32)
  bytes.copy(header, 0, 0, 20)
  header.writeUInt32LE(header.length + offset, 8)
  header.writeUInt32LE(length, 12)
  json.copy(header, 20)
  header.writeUInt32LE(offset, 20 + length)
  header.write('BIN\0', 24 + length)
  return gzipSync(Buffer.concat([header, ...parts]), { level: 9 })
}
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const dir = process.argv[2]
assert(dir, 'Supply the directory of the original cast files')
const output = process.argv[3] ?? 'game/public/cast'
for (const id of Object.keys(fits)) {
  const name = id + '.bin'
  const out = refine(id, readFileSync(join(dir, name)))
  writeFileSync(join(output, name), out)
  console.log(name, out.length)
}
