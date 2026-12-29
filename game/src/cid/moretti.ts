import { performances } from '../room/performance.ts'
import type { Parts } from './cast.ts'
import {
  Float32BufferAttribute,
  Vector3,
  SkinnedMesh,
  type Object3D,
} from 'three'
// Bind-space sections in mm, relative to Joey's eye line. The same surface
// drives the offline photographic projection and the two runtime skin weights.
// Height, half width, anterior extent, posterior extent.
export const sections = [
  [-236, 100, 133, 66],
  [-210, 94, 146, 58],
  [-188, 88, 115, 61],
  [-172, 76, 97, 66],
  [-157, 70, 81, 72],
  [-145, 64, 72, 76],
  [-134, 62, 73, 74],
  [-125, 62, 74, 75],
  [-119, 61, 80, 76],
  [-115, 61, 93, 77],
  [-111, 62, 102, 78],
  [-105, 63, 106, 79],
  [-97, 65, 107, 80],
  [-88, 66, 106, 81],
  [-81, 67, 103, 82],
  [-76, 68, 102, 83],
  [-71, 68, 104, 85],
  [-67, 69, 105, 86],
  [-63, 69, 104, 87],
  [-59, 70, 105, 88],
  [-55, 70, 103, 89],
  [-49, 71, 101, 90],
  [-45, 72, 100, 91],
  [-42, 72, 100, 91],
  [-39, 73, 100, 92],
  [-36, 73, 100, 93],
  [-32, 74, 100, 94],
  [-27, 75, 100, 95],
  [-21, 76, 101, 96],
  [-16, 76, 101, 97],
  [-11, 76, 100, 98],
  [-7, 76, 99, 99],
  [-4, 76, 98, 100],
  [0, 76, 98, 101],
  [4, 76, 99, 102],
  [8, 76, 101, 103],
  [13, 76, 104, 104],
  [18, 76, 105, 105],
  [24, 76, 104, 106],
  [34, 76, 103, 106],
  [44, 77, 101, 105],
  [54, 78, 99, 104],
  [63, 79, 99, 102],
  [70, 80, 101, 100],
  [78, 80, 104, 97],
  [85, 79, 102, 94],
  [91, 77, 97, 90],
  [97, 74, 87, 86],
  [104, 69, 76, 79],
  [110, 62, 65, 70],
  [115, 53, 53, 60],
  [119, 42, 41, 49],
  [122, 30, 29, 35],
  [124, 15, 15, 17],
  [125, 0, 0, 0],
]
const bell = (x: number) => Math.exp(-x * x)
export function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
export function surface(a: number, [h, w, f, b]: number[]) {
  const c = Math.cos(a),
    side = Math.abs(a),
    s = Math.sin(a)
  const jaw = smooth((-h - 26) / 90) * smooth((h + 185) / 70)
  const rise =
    jaw * (32 * smooth((side - 0.32) / 1.22) + 10 * smooth((side - 1.2) / 1.4))
  const throat = smooth((-h - 109) / 20)
  const tendon = bell((side - 0.41 - 0.92 * smooth((h + 190) / 100)) / 0.19)
  const muscle =
    throat *
    (4 * tendon +
      3 * bell(a / 0.24) * bell((h + 139) / 9) -
      5 * bell(a / 0.21) * bell((h + 185) / 17))
  const hair = smooth(
    (h - 65) / 22 +
      0.77 * smooth((side - 0.55) / 0.75) +
      2.6 * smooth((side - 1.5) / 0.88),
  )
  const wave =
    hair *
    (0.83 * Math.sin(a * 31 + h * 0.086) + 0.54 * Math.cos(47 * a - h * 0.17)) *
    smooth((125 - h) / 12)
  const x = (w + muscle + wave) * s,
    r = Math.abs(x)
  const nose =
    (15 * bell((h + 34) / 10) + 10 * bell((h + 20) / 23)) *
    bell(x / (8 + 4 * bell((h + 36) / 10)))
  const wing = 7 * bell((r - 12) / 5) * bell((h + 40) / 5)
  const orbit = 7 * bell((r - 31) / 18) * bell(h / 10)
  const lid = 3.5 * bell((r - 30) / 13) * bell(h / 5)
  const cheek = 5.4 * bell((r - 44) / 21) * bell((h + 22) / 18)
  const mouth =
    bell(x / 26) *
    (4 * bell((h + 61) / 4) +
      5 * bell((h + 69) / 4) -
      1.7 * bell((h + 65) / 1.9))
  const front = smooth(c * 2.8)
  // A flatter face plane gives way to a rounded throat directly under the chin.
  const power = 0.74 + 0.26 * throat + 0.24 * smooth((h - 55) / 35)
  const z =
    (b - f) / 2 -
    ((c > 0 ? c ** power : c) * (b + f)) / 2 -
    c * (muscle + wave) +
    front *
      (orbit -
        lid -
        cheek -
        nose -
        wing -
        mouth +
        7 * jaw * smooth((side - 0.35) / 0.85))
  const y =
    h +
    rise +
    hair * (2.4 * Math.sin(a * 3 + 0.65) + wave) * smooth((125 - h) / 20)
  return { x, y, z, hair, tendon }
}

// The outer eight cells either side of the nose have a second UV island.
// Both sides of the cut share the same rim positions and blink deltas.
const columns = 112
const eyeColumns = 8,
  eyeRows = 3
const perEye = (eyeColumns + 1) * eyeRows
const aperture = sections.findIndex(([h]) => h === -4)
function socket(a: number, i: number, shape: typeof surface) {
  const p = shape(a, sections[i])
  const h = sections[i][0]
  if (Math.abs(a) > 0.7 || Math.abs(h) > 8) return p
  const u = ((Math.abs(a) * columns) / (2 * Math.PI) - 8) / 4
  if (Math.abs(u) > 1.001) return p
  const arch = Math.max(0, 1 - u * u)
  const line = -1.55 + 0.65 * u
  if (Math.abs(h) <= 4) {
    p.y = line + arch * (h > 0 ? 4.7 : h < 0 ? -3.2 : 0.6)
    p.z -= arch * (h === 0 ? 2.2 : 1.8)
  } else {
    p.y = line + Math.sign(h) * (2 + arch * (h > 0 ? 6 : 5))
    p.z -= arch * (h > 0 ? 1.4 : 0.6)
  }
  return p
}

// Ear cross-section in mm for the procedural portraits. Work from the
// attachment out to the helix, then fold back through the concha. The lower
// lobe is narrower and sits closer to the jaw than the upper rim.
export function pinna(a: number, t: number) {
  const radius = Math.sin(t * Math.PI)
  const h = radius * Math.sin(a)
  const d = radius * Math.cos(a)
  const rim = bell((radius - 0.85) / 0.12)
  const ridge = bell((radius - 0.55) / 0.14) * smooth((d + 0.53) / 0.41)
  const bowl = bell((h + 0.11) / 0.31) * bell((d + 0.12) / 0.41)
  const tragus = bell((h + 0.16) / 0.17) * bell((d + 0.51) / 0.14)
  const fold =
    smooth((t - 0.45) / 0.21) *
    (4.8 * rim + 2.7 * ridge + 3 * tragus - 5 * bowl)
  return {
    out: -9 * Math.cos(t * Math.PI) + 3.3 * h + 5.1 * d + fold,
    y: -18 + 31 * h,
    z: 7 + (16.6 + 3.8 * h) * d + 6.8 * h,
    gain: 0.94 + 0.13 * rim + 0.06 * ridge - 0.29 * bowl,
    h,
    d,
  }
}

// Mark's portrait and his open shirt use different photographic charts.
// Use the same edge in bind space and let both sides follow the chest.
export function markOpening(a: number): [number, number, number] {
  const c = Math.cos(a),
    f = Math.max(0, c)
  return [
    0.063 * Math.sin(a),
    1.57 - 0.045 * f ** 3,
    -0.068 * c - 0.035 * f ** 3,
  ]
}

export function portrait(
  { grid, point }: Parts,
  eye: number,
  shape = surface,
  earRadius = 77,
  mark = false,
) {
  grid(
    columns,
    sections.length,
    (a, i) => {
      const { x, y, z, hair, tendon } = socket(a, i, shape)
      const h = sections[i][0]
      const blend = smooth((h + 155) / 67)
      const base = 1 - smooth((h + 221) / 76)
      const behind = mark ? smooth((Math.abs(a) - 1.55) / 1.16) : 0
      const shade =
        1 -
        0.3 * bell((h + 121) / 16) -
        0.36 * base -
        0.58 * smooth((-h - 122) / 42) * smooth((Math.abs(a) - 0.17) / 0.53) -
        0.1 * hair +
        0.05 * tendon
      const p: [number, number, number] = [
        x * (1 - 0.34 * base) * 0.001,
        eye + y * 0.001,
        (z + base * 2) * 0.001,
      ]
      if (mark && h < -125) {
        const rim = markOpening(a)
        const jaw = shape(a, sections[7])
        const t = (h + 236) / 111
        const cord = bell((Math.abs(a) - 0.4 - 0.94 * t) / 0.21)
        const relief = (0.006 * cord - 0.008) * Math.sin(t * Math.PI)
        p[0] = rim[0] + (jaw.x * 0.001 - rim[0]) * t + relief * Math.sin(a)
        p[1] = rim[1] + (eye + jaw.y * 0.001 - rim[1]) * t
        p[2] = rim[2] + (jaw.z * 0.001 - rim[2]) * t - relief * Math.cos(a)
      }
      point(
        () => ['chest', 'head', blend],
        p,
        [
          0.5 + a / (Math.PI * 2),
          (4 +
            (125 - (Math.abs(h) <= 8 ? y : h)) * 1.8 -
            behind * 44 * bell((h + 76) / 35)) /
            1024,
        ],
        mark && i === 0 ? 0xffeade : 0xffffff,
        mark
          ? Math.max(
              0.15,
              shade * (1 - base) +
                base *
                  (0.74 +
                    0.05 * tendon +
                    0.3 *
                      smooth((-h - 148) / 74) *
                      smooth((1.12 - Math.abs(a)) / 0.48) -
                    0.24 * smooth((Math.abs(a) - 0.47) / 0.82)) -
                0.21 * behind * bell((h + 77) / 29),
            )
          : Math.max(0.08, shade),
      )
    },
    (j, i) => {
      const offset = Math.abs(j + 0.5 - columns / 2)
      return i >= aperture && i < aperture + 2 && offset > 4 && offset < 12
    },
  )
  // Two small convex eye surfaces. Only the iris UVs move under the lids.
  for (const side of [-1, 1]) {
    grid(eyeColumns, eyeRows, (a, i) => {
      const angle = ((side * 8 + (4 * a) / Math.PI) * 2 * Math.PI) / columns
      const { x, y, z } = socket(angle, aperture + i, shape)
      point(
        'head',
        [x * 0.001, eye + y * 0.001, z * 0.001],
        [(36 + (x - side * 31) * 1.6) / 1024, (850 - y * 1.6) / 1024],
        0xffffff,
        [0.81, 1, 0.46][i] * (1 - 0.36 * (a / Math.PI) ** 4),
      )
    })
  }
  // Scapha, raised helix and lobe. Project the profile instead of wrapping
  // the front of an ear around an oval.
  for (const side of [-1, 1]) {
    if (earRadius !== 77) {
      grid(32, 20, (a, i) => {
        const ear = pinna(a, i / 19)
        point(
          'head',
          [
            side * (earRadius + ear.out) * 0.001,
            eye + ear.y * 0.001,
            ear.z * 0.001,
          ],
          [(32 + 21 * ear.d + 4 * ear.h) / 1024, (716 - 42 * ear.h) / 1024],
          0xfff1ed,
          ear.gain,
        )
      })
      continue
    }
    grid(32, 12, (a, i) => {
      const t = i / 11,
        r = Math.sin(t * Math.PI)
      const h = Math.sin(a) * r,
        d = Math.cos(a) * r
      const rim = 4 * bell((r - 0.82) / 0.14) - 4 * bell((r - 0.34) / 0.25)
      const out = -12 * Math.cos(t * Math.PI) + rim
      point(
        'head',
        [
          side * (earRadius + out + 5 * h + 8 * d) * 0.001,
          eye + (-23 + 31 * h) * 0.001,
          (14 + 16 * d + 6 * h) * 0.001,
        ],
        [(32 + 21 * d + 4 * h) / 1024, (716 - 42 * h) / 1024],
        0xfff1ed,
        0.84 + 0.04 * rim,
      )
    })
  }
}

// The collar turns onto the neckband and rolls out to a stitched point.
// Coordinates are in the same bind space as the sleeve seam.
const shirt = 0xd3daf0
export function uniform(parts: Parts, sleeves = true) {
  const { grid, point, oval } = parts
  // Visible placket below the open collar.
  grid(8, 12, (a, i) => {
    const y = 1.33 + i * 0.00755
    point(
      'chest',
      [
        a * 0.0036,
        y,
        -0.146 -
          0.003 * smooth((y - 1.398) / 0.02) +
          0.009 * (a / Math.PI) ** 6,
      ],
      [(168 + a) / 944, (672 + 298 - (y - 1) * 438) / 512],
      shirt,
      a > 2 ? 0.65 : 0.98,
    )
  })
  oval(
    'chest',
    [0, 1.405, -0.148],
    [0.0055, 0.0055, 0.003],
    [0.45, 0.18],
    0xded3c0,
  )
  // Roll the neckband inward to meet the neck. Its top edge and the
  // return share the same curve as the collar leaves.
  grid(48, sleeves ? 6 : 10, (a, i) => {
    const t = Math.min(5, i) / 5,
      fold = Math.max(0, i - 5) / 4,
      p = a * 0.58 + Math.PI,
      r = 0.083 - 0.011 * t - fold * 0.024,
      end = (Math.abs(a) / Math.PI) ** 7
    point(
      'chest',
      [
        r * Math.sin(p),
        1.493 +
          0.065 * t -
          0.036 * end -
          0.023 * fold ** 2 +
          0.0015 * Math.sin(fold * Math.PI),
        -(r + 0.007 + (sleeves ? 0 : 0.018 * (1 - fold))) * Math.cos(p) -
          0.016 * end,
      ],
      [752 / 944, 875 / 512],
      shirt,
      0.39 + 0.29 * t - 0.34 * fold,
    )
  })
  for (const s of [-1, 1]) {
    pocket(parts, s)
    if (sleeves) shortSleeve(parts, s)
    // Continue the undercollar into the front panel. This closes the open
    // side of the V even when viewed across his chest from below.
    const facing = [
      // height, opening, depth at opening, outer depth, outer edge
      [1.373, 0, 0.136, 0.109, 0.032],
      [1.387, 0, 0.141, 0.119, 0.034],
      [1.411, 0, 0.146, 0.118, 0.108],
      [1.418, 0, 0.148, 0.114, 0.11],
      [1.428, 0.009, 0.15, 0.112, 0.11],
      [1.444, 0.019, 0.148, 0.107, 0.11],
      [1.46, 0.03, 0.141, 0.101, 0.11],
      [1.471, 0.037, 0.132, 0.097, 0.112],
      [1.482, 0.041, 0.124, 0.091, 0.115],
      [1.49, 0.043, 0.119, 0.089, 0.112],
      [1.499, 0.046, 0.103, 0.084, 0.11],
      [1.515, 0.048, 0.095, 0.077, 0.104],
      [1.531, 0.051, 0.082, 0.068, 0.097],
      [1.545, 0.056, 0.066, 0.051, 0.089],
      [1.555, 0.063, 0.046, 0.03, 0.086],
      [1.558, 0.069, 0.022, 0.012, 0.083],
    ]
    grid(14, facing.length, (a, i) => {
      const [y, x, z, d, w] = facing[i]
      const t = (a + Math.PI) / (2 * Math.PI)
      const wrap = smooth((t - 0.43) / 0.57)
      const depth = z + (d - z) * t * t - 0.039 * wrap
      point(
        'chest',
        [s * (x + Math.min(0.038, w - x) * t), y - wrap * 0.022, -depth],
        [(741 + 24 * t) / 944, (831 + i * 4) / 512],
        shirt,
        (0.9 - (sleeves ? 0.52 : 0.36) * smooth((y - 1.396) / 0.052)) * (1 - 0.32 * wrap),
      )
    })
    // Each row spans the throat seam to the outside of the fold.
    // The return underneath closes the silhouette from a grazing angle.
    const rows = [
      [-0.004, 1.417, 0.152, 0.01, 1.412, 0.148],
      [0.011, 1.428, 0.154, 0.028, 1.432, 0.147],
      [0.021, 1.444, 0.151, 0.043, 1.442, 0.143],
      [0.032, 1.46, 0.144, 0.054, 1.453, 0.139],
      [0.039, 1.471, 0.134, 0.057, 1.463, 0.134],
      [0.043, 1.482, 0.126, 0.06, 1.484, 0.126],
      [0.045, 1.49, 0.121, 0.065, 1.492, 0.125],
      [0.048, 1.499, 0.105, 0.113, 1.446, 0.117],
      [0.05, 1.515, 0.097, 0.108, 1.468, 0.114],
      [0.053, 1.531, 0.084, 0.099, 1.497, 0.106],
      [0.058, 1.545, 0.068, 0.093, 1.516, 0.092],
      [0.065, 1.555, 0.048, 0.09, 1.531, 0.069],
      [0.071, 1.558, 0.024, 0.087, 1.537, 0.034],
      [0.074, 1.558, 0, 0.085, 1.539, 0],
    ]
    grid(22, rows.length, (a, i) => {
      const t = 1 - Math.abs(a) / Math.PI,
        [x, y, z, u, v, w] = rows[i]
      const roll = Math.sin(t * Math.PI) * 0.004
      const underside = a > 0
      const depth = underside ? 0.013 * (1 - t) ** 3 + 0.002 : 0
      const seam =
        0.68 + 0.37 * Math.sin(t * Math.PI) - 0.18 * bell((t - 0.9) / 0.055)
      point(
        'chest',
        [
          s * (x + (u - x) * t),
          y + (v - y) * t,
          -(z + (w - z) * t + roll - depth),
        ],
        [(720 + 83 - 32 * t) / 944, (672 + 98 - i * 2) / 512],
        shirt,
        underside ? 0.39 : seam * (i < 6 ? 0.79 : i === 6 ? 0.35 : 1),
      )
    })
    grid(12, 18, (a, i) => {
      const t = Math.min(i, 16) / 16,
        k = Math.max(-1, Math.min(1, (a * 1.2) / Math.PI)),
        hem = Math.abs(a) > 3 || i === 17
      const x = 0.079 + 0.127 * t
      const y = 1.543 - 0.042 * t + 0.003 * t * t - 0.005 * k * k
      const tape = t > 0.57 && t < 0.84 && i % 2 === 1
      point(
        'chest',
        [s * x, y - (hem ? 0.009 : 0), -0.009 + k * 0.024],
        [0.25, 0.32],
        tape ? 0x9295a4 : 0x242b3c,
        hem ? 0.29 : 1,
      )
    })
    oval(
      'chest',
      [s * 0.097, 1.538, -0.01],
      [0.006, 0.003, 0.006],
      [0.44, 0.18],
      0xbab6b0,
    )
  }
}

// A corrective shape splits the closing motion between the two lids.
// It is evaluated in bind space, before the head rotates. No render loop here.
export function eyelids(face: SkinnedMesh, eye: number) {
  const g = face.geometry,
    pos = g.attributes.position
  const delta = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const h = (pos.getY(i) - eye) * 1000
    const x = Math.abs(pos.getX(i)) * 1000 - 31
    if (pos.getZ(i) > -0.05 || Math.abs(x) > 22 || h < -12 || h > 14) continue
    const k =
      smooth((21 - Math.abs(x)) / 10) *
      smooth((h + 12) / 5) *
      smooth((14 - h) / 6)
    delta[i * 3 + 1] = (-3 + 0.007 * x * x - h) * k * 0.001
    delta[i * 3 + 2] = -0.0012 * k
  }
  g.morphTargetsRelative = true
  g.morphAttributes.position = [new Float32BufferAttribute(delta, 3)]
  face.updateMorphTargets()
}
export function blink(t: number) {
  const phase = t % 10.7
  const age = Math.min(
    Math.abs(phase - 1.94),
    Math.abs(phase - 6.52),
    Math.abs(phase - 9.4),
  )
  return 0.97 * smooth(1 - age / 0.12)
}

// The rig faces local -Z. Let the shoulders lead, with the remaining
// glance at the neck. Lose interest as Miller passes the shoulder, well
// before the bearing wraps at the back. No frame history or idle loop.
export function facePartner(chest: Object3D, head: Object3D, angle: number) {
  const attention = smooth((Math.cos(angle) + 0.47) / 0.92)
  const turn = Math.sin(angle) * attention
  chest.rotation.y += 0.47 * turn
  head.rotation.y += 0.27 * turn
}

// Calculate the remaining look after the head and torso have turned.
// Limit travel and let the eyes settle ahead when Miller steps behind Joey.
export function focus(root: Object3D, material = 'moretti_face', eye = 1.661) {
  const cast = performances.get(root)
  if (cast) return cast.look
  const face = root
    .getObjectsByProperty('isSkinnedMesh', true)
    .find((m) => m instanceof SkinnedMesh && m.material.name === material)
  if (!(face instanceof SkinnedMesh) || !face.morphTargetInfluences) return
  const lids = face.morphTargetInfluences
  const { skeleton, geometry } = face
  const head = skeleton.getBoneByName('head')!
  const bind = skeleton.boneInverses[skeleton.bones.indexOf(head)]
    .clone()
    .invert()
  bind.premultiply(face.bindMatrix.clone().invert())
  const target = new Vector3()
  const uv = geometry.getAttribute('uv') as Float32BufferAttribute
  const first = (columns + 1) * sections.length
  const rest = uv.array.slice(first * 2, (first + 2 * perEye) * 2)
  return (x: number, y: number, z: number, blinkAmount = 0) => {
    lids[0] = blinkAmount
    head.worldToLocal(target.set(x, y, z)).applyMatrix4(bind)
    const ahead = -target.z - 0.09
    const scale = smooth((ahead + 0.08) / 0.32) / Math.max(0.22, ahead)
    const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n))
    const dx = clamp(target.x * scale * 10, 3.8)
    const dy = clamp((target.y - eye) * scale * 8, 1.35)
    for (let j = 0; j < 2 * perEye; j++) {
      const convergence = (j < perEye ? 1 : -1) * Math.min(0.9, scale * 0.34)
      uv.setXY(
        first + j,
        rest[2 * j] - ((dx + convergence) * 1.6) / 1024,
        rest[2 * j + 1] + (dy * 1.6) / 1024,
      )
    }
    uv.clearUpdateRanges()
    uv.addUpdateRange(first * 2, rest.length)
    uv.needsUpdate = true
  }
}
// Sections from the double-turned hem to the shoulder. The shield is part of
// the outer panel, so the same vertices carry its edge and the cloth beneath.
const sleeve = [
  // height, centre, lateral and fore/aft radii (mm)
  [1288, 222, 69, 75],
  [1290, 222, 75, 81],
  [1294, 222, 76, 82],
  [1306, 219, 76, 82],
  [1308, 218, 75, 81],
  [1310, 218, 74, 80],
  [1315, 217, 75, 81],
  [1330, 214, 75, 82],
  [1345, 211, 76, 82],
  [1360, 208, 77, 82],
  [1376, 206, 77, 84],
  [1392, 202, 77, 86],
  [1408, 198, 78, 88],
  [1424, 194, 78, 90],
  [1440, 190, 78, 91],
  [1455, 186, 77, 90],
  [1470, 182, 74, 86],
  [1481, 179, 70, 81],
  [1492, 174, 63, 71],
  [1500, 168, 56, 58],
  [1506, 162, 42, 43],
  [1510, 156, 26, 31],
  [1511, 148, 8, 10],
]
function shortSleeve({ grid, point }: Parts, side: number) {
  const joint = side < 0 ? 'arm_l_0' : 'arm_r_0'
  grid(40, sleeve.length, (a, i) => {
    const [h, x, w, d] = sleeve[i]
    const radial = Math.sin(a),
      front = Math.cos(a)
    const edge = smooth((h - 1310) / 60)
    const crown = smooth((h - 1420) / 90)
    const crease =
      bell((a - 0.09 - (h - 1410) * 0.003) / 0.43) * edge * (1 - crown)
    const fold =
      crease *
      (4.2 * Math.cos(16 * a - h * 0.046) +
        2.8 * Math.sin(11 * a + h * 0.016 + side))
    const seam = bell((radial + 0.13 - crown * 0.44) / 0.097) * edge
    const y = h + radial * (9 * (1 - edge) - 7 * crown)
    const arm = 1 - smooth((y - 1415) / 95) * (1 - 0.24 * Math.max(0, radial))
    const u = 104 - side * Math.max(-95, Math.min(95, (a - 1.19) * 106))
    const v = Math.max(9, Math.min(200, 104 + (1409 - h) * 1.4))
    point(
      () => ['chest', joint, arm],
      [
        side * (x + radial * (w + fold)) * 0.001,
        y * 0.001,
        (2 - front * (d + fold + seam)) * 0.001,
      ],
      [(724 + u) / 944, (798 + v) / 512],
      shirt,
      ([0.35, 0.68, 0.97, 0.94, 0.68, 0.84][i] ?? 1) *
        (0.91 -
          0.18 * crown -
          0.27 * seam +
          0.041 * fold -
          0.26 * smooth(-radial * 2)),
    )
  })
}
// The pocket fastening sits on the flap, tangent to the chest panel.
function pocket({ grid, point, oval }: Parts, side: number) {
  grid(18, 7, (a, i) => {
    const f = a / Math.PI
    const x = 0.109 + 0.064 * f
    const y =
      [1.308, 1.309, 1.313, 1.328, 1.354, 1.358, 1.36][i] +
      0.012 * smooth((Math.abs(f) - 0.71) / 0.28) -
      0.005 * f
    const depth = 0.139 * (1 - (x / 0.198) ** 2) ** 0.39
    const roll = [0.002, 0.011, 0.012, 0.01, 0.008, 0.007, 0.001][i]
    point(
      'chest',
      [side * x, y, -depth - roll],
      [(748 + 20 * f) / 944, (863 + i * 5) / 512],
      shirt,
      [0.24, 0.54, 0.89, 1, 0.96, 0.86, 0.56][i] * (1 - 0.24 * f ** 4),
    )
  })
  oval(
    'chest',
    [side * 0.109, 1.327, -0.133],
    [0.005, 0.005, 0.002],
    [0.45, 0.18],
    0xe9e1d8,
    [0, -side * 0.47, 0],
  )
}
