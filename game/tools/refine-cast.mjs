// Run on an unmodified copy of the four December portrait rigs, never on the
// output. Only the baked attributes change. There is no runtime fitting pass.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { dress } from './cloth.mjs'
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
    back: 9,
    lift: -6,
  },
  victor: {
    shoulder: 1441,
    neck: 1558,
    ear: 1645,
    inset: -1.1,
    back: -10,
    lift: -4,
  },
  stewart: {
    shoulder: 1447,
    neck: 1510,
    ear: 1627,
    inset: 5.8,
    back: -10,
    lift: 3,
  },
  rosie: { shoulder: 1305, neck: 1370 },
}

// The four scans have different head angles and Rosie faces the other way.
// Reshape volumes in millimetres. Only move the back of the head above
// the jaw line, keeping the eyes and inner mouth on their original tracks.
function profileFit(id, v) {
  const { x, y, z } = v.p,
    r = Math.abs(x)
  const ken = id === 'stewart',
    joey = id === 'moretti'
  const side = Math.sign(x)
  if (id === 'rosie') {
    if (y < 1250) return
    // Lift the weight of the hair off the nape and break the straight
    // curtain at the shoulder into strands that turn towards the back.
    const hair = smooth((55 - z) / 65) * smooth((y - 1260) / 123)
    const occiput = bell((y - 1533) / 100)
    const tuck = bell((y - 1363) / 88)
    const wave = Math.sin(0.048 * x + 0.022 * y + 0.013 * z)
    const width = hair * smooth((r - 36) / 57)
    v.p.x += side * width * (4 * occiput - 10 * tuck + 1.3 * wave)
    v.p.z +=
      hair *
        ((24 * tuck - 10 * occiput) * smooth((-z - 38) / 74) +
          width * (7 + 1.6 * wave) -
          2 * wave) +
      -10 *
        smooth((z - 42) / 35) *
        bell((y - 1374) / 39) *
        smooth((1430 - y) / 41)
    v.p.y +=
      hair * (10 * smooth((y - 1510) / 110) + 3 * wave * tuck) +
      3 *
        bell((y - 1396) / 39) *
        smooth((z - 11) / 73) *
        smooth((1427 - y) / 26)
    v.relax = Math.max(v.relax, hair * 0.13)
    return
  }
  const fit = fits[id]
  if (y < fit.neck - 135) return
  // Build the transition from the nape into the occipital bone.
  const rear = smooth((z + 11) / 56)
  const back = bell((y - fit.ear - 45) / 79)
  const hollow = bell((y - fit.neck - 26) / 48)
  const crown = smooth((y - fit.ear - 43) / 71)
  const skull = smooth((z + 96) / 77)
  const angle = back * (ken ? 11 : joey ? 9 : 12) - hollow * (ken ? 11 : 5)
  v.p.z += rear * angle + (ken ? 11 : joey ? 5 : 8) * crown * skull
  v.p.y += crown * skull * (ken ? 4 : joey ? 5 : 8) * smooth((1770 - y) / 39)
  // Draw the throat under the chin. Place the angle of the jaw above
  // the collar and cut back around the tendon behind each ear.
  const jawMask = smooth((z + 78) / 46)
  const mandible =
    jawMask * bell((y - fit.neck - 7) / 42) * smooth((fit.ear - 41 - y) / 33)
  const throat =
    jawMask * bell((y - fit.neck + 22) / 37) * smooth((fit.ear - 41 - y) / 33)
  const under = smooth((-z - 24) / 49)
  const angleJaw = smooth((31 - z) / 51)
  const tendon = bell((z + 25 - 0.55 * (y - fit.neck)) / 13)
  const bevel = smooth((r - 22) / 32)
  v.p.y += mandible * ((ken ? 12 : 8) * angleJaw + under * (ken ? 8 : 4))
  v.p.z += under * throat * (ken ? 13 : joey ? 7 : 8) * smooth((z + 129) / 33)
  v.p.x += side * bevel * ((-5 + 3 * tendon) * mandible + 4 * back * rear)
  v.relax = Math.max(v.relax, 0.32 * rear * back, 0.08 * mandible)
}

// Rest landmarks in the coordinates of each scan. Rosie looks along +Z.
// The moving inner lip and eyelid skins have their own primitive, so reserve
// the entire aperture on both sides of those edges, including in profile.
const landmarks = {
  // eye, lip, cheek projection, jaw breadth, back of skull, shoulder drop
  moretti: [1664, 1592, 4.8, 3.4, -34, 9],
  stewart: [1655, 1588, 5.6, 4.4, -12, 11],
  victor: [1657, 1592, 4.1, -2, -9, 7],
  rosie: [1527, 1450, 5.2, 2.6, 20, 6],
}

function contour(id, v) {
  const { x, y, z } = v.rest
  const { shoulder, neck } = fits[id]
  if (y < shoulder - 142) return
  const [eye, lip, fullness, jaw, centre, slope] = landmarks[id]
  const sign = Math.sign(x),
    r = Math.abs(x)
  const rosie = id === 'rosie',
    joey = id === 'moretti',
    ken = id === 'stewart'
  const forward = rosie ? 1 : -1
  const depth = forward * z,
    h = y - eye
  // The inner surfaces are stationary in the rest pose. Keep a margin
  // around their measured extents and feather back into the cheek.
  const orbital =
    smooth((Math.abs(h) - 10) / 17) + smooth((r - (rosie ? 64 : 52)) / 12)
  const oral = smooth((Math.abs(y - lip) - 9) / 14) + smooth((r - 44) / 10)
  const free = Math.min(1, orbital, oral)
  const mask = 1 - (1 - free) * smooth((depth - 48) / 26)
  if (!mask) return
  const start = v.p.clone()
  const front = smooth((depth - 33) / 41)
  // Separate the malar arch, hollow beneath it, and masseter. The shape
  // of the chin and brow varies with the actor, without moving the gaze.
  const mound = bell((r - 46) / 21) * bell((h + 32) / 18)
  const hollow = bell((r - 54) / 17) * bell((h + 56) / 18)
  const muscle = bell((r - 49) / 18) * bell((h + 78) / 22)
  const chin = bell(r / 26) * bell((h + 99) / 14)
  const brow = bell((r - 30) / 26) * bell((h - 28) / 16)
  v.p.z +=
    forward *
    front *
    (fullness * mound -
      (ken || rosie ? 1.4 : 4.6) * hollow +
      jaw * muscle +
      (joey ? 4 : ken ? 2 : 3) * chin +
      (rosie ? 1.3 : 2.7) * brow)
  v.p.x += sign * front * (2.9 * mound + jaw * muscle - 1.8 * hollow)
  v.p.y -= front * chin * (joey ? 2.4 : 1.6)

  // Round the parietal ridge above the temples, then taper behind the ear.
  // Stay below the original crown bound and clear of Rosie's glasses.
  const axis = depth - centre
  const flank = smooth((r - 42) / 27) * smooth((86 - axis) / 37)
  const vault = bell((h - 64) / 46)
  const temple = bell((h - 16) / 25) * bell((axis - 34) / 33)
  const mastoid = bell((h + 49) / 38) * bell((axis + 39) / 49)
  v.p.x +=
    sign * flank * ((rosie ? 3 : 5.5) * vault - 3.7 * temple - 4.1 * mastoid)
  const rear = smooth((-axis - 22) / 57)
  v.p.z -= forward * rear * ((ken ? 5 : 7) * vault - 5 * bell((h + 58) / 35))
  v.p.y -= rear * 4.2 * bell((h - 93) / 32)

  // Ease the tendons into the clavicles and round out the upper deltoid.
  const band = bell((y - neck + 6) / (rosie ? 32 : 40)) * smooth((94 - r) / 33)
  const cord = bell((r - 36 - 0.34 * (y - neck)) / 10)
  const base = smooth((neck + 43 - y) / 47)
  const trap = bell((r - 107) / 43) * bell((y - shoulder - 39) / 44)
  const cap =
    smooth((r - 123) / 87) *
    bell((y - shoulder + 1) / 57) *
    (joey ? smooth((202 - r) / 40) : 1)
  const side = smooth((r - 28) / 22)
  v.p.x +=
    sign *
    (band * side * ((ken ? -2 : -4.7) + 2.6 * cord) +
      4.2 * cap * smooth((r - 202) / 35))
  v.p.z +=
    forward *
    band *
    smooth((depth + 2) / 42) *
    (2.9 * cord - 2.5 * bell(r / 13)) *
    base
  v.p.y += (rosie ? 4 : joey ? 2 : 6) * trap - slope * cap
  v.p.lerp(start, 1 - mask)
  v.relax = Math.max(
    v.relax,
    0.41 * cap,
    0.28 * trap,
    0.2 * flank * vault,
    0.14 * front * mask * (mound + hollow + muscle + chin + brow),
  )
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
      v.p.x += side * (fit.inset - 1.4 + 1.4 * h)
      v.p.y += fit.lift
      v.p.z += fit.back + 6.1 * h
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
    profileFit(id, v)
    contour(id, v)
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
  // Project the inverted corner onto the closest valid side of the
  // opposite edge in integer coordinates. The cross product gives the
  // signed area gradient. Prefer moving the tip of a sliver over its base.
  const links = new Map()
  for (const v of pairs) {
    if (!links.has(v.pair)) links.set(v.pair, [v.pair])
    links.get(v.pair).push(v)
  }
  for (let pass = 0; pass < 16; pass++) {
    let count = 0
    for (const [a, b, c, n] of faces) {
      if (a.face || b.face || c.face) continue
      const threshold = 0.24 * n.lengthSq()
      const area = normal(a.final, b.final, c.final).dot(n)
      if (area >= threshold) continue
      const tri = [a, b, c]
      let best = 0,
        target,
        axis,
        step
      for (let i = 0; i < 3; i++) {
        const next = tri[(i + 1) % 3].final,
          prev = tri[(i + 2) % 3].final
        const dir = next.clone().sub(prev).cross(n)
        for (const k of ['x', 'y', 'z']) {
          const gain = Math.abs(dir[k])
          if (gain <= best) continue
          const delta = Math.sign(dir[k]) * Math.ceil((threshold - area) / gain)
          if (Math.abs(tri[i].final[k] + delta) > 32767) continue
          best = gain
          target = tri[i]
          axis = k
          step = delta
        }
      }
      if (best) {
        for (const v of links.get(target.pair ?? target) ?? [target])
          v.final[axis] += step
        count++
      }
    }
    if (!count) break
  }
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
  for (const v of points)
    assert(v.final.toArray().every((x) => Math.abs(x) <= 32767))
  for (const v of pairs) assert(v.final.distanceTo(v.pair.final) * unit < 0.15)
  for (const v of points) v.p.copy(v.final).multiplyScalar(unit).add(origin)
}

// Repack only changed Meshopt streams. Preserve the original index order,
// morph deltas, skeleton and animation data byte for byte.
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
  let shirt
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
    if (!ear && !primitive.targets && (id === 'moretti' || id === 'stewart'))
      shirt = [vertices, new Uint16Array(decode(a.TEXCOORD_0).buffer), ix]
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
    if (!v.face) continue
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
  // The two surfaces on either side of the mouth patch need the same
  // lighting normal even though they have separate UV layouts.
  for (const v of points)
    if (v.pair) {
      v.pair.smooth.add(v.smooth)
      v.smooth = v.pair.smooth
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
      if ((v.relax || v.pair) && n.dot(v.n) > 0.15) {
        const dir = new Vector3()
          .fromArray(normal, k)
          .normalize()
          .lerp(n, v.pair ? 0.8 : Math.min(0.92, v.relax * 1.6))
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
    let data = changed.has(stream)
      ? MeshoptEncoder.encodeGltfBuffer(
          changed.get(stream),
          stream.count,
          stream.byteStride,
          stream.mode,
        )
      : bin.subarray(stream.byteOffset, stream.byteOffset + stream.byteLength)
    if (shirt && view === doc.bufferViews[doc.images[0].bufferView])
      data = dress(id, data, ...shirt)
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
