import type { Parts } from './cast.ts'
import { Float32BufferAttribute, type SkinnedMesh } from 'three'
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

export function portrait({ grid, point }: Parts, eye: number) {
  grid(112, sections.length, (a, i) => {
    const { x, y, z, hair, tendon } = surface(a, sections[i])
    const h = sections[i][0]
    const blend = smooth((h + 155) / 67)
    const base = 1 - smooth((h + 221) / 76)
    const shade =
      1 -
      0.17 * bell((h + 121) / 16) -
      0.21 * base -
      0.19 * smooth((-h - 137) / 41) * smooth((Math.abs(a) - 0.15) / 0.49) -
      0.1 * hair +
      0.05 * tendon
    point(
      () => ['chest', 'head', blend],
      [x * (1 - 0.41 * base) * 0.001, eye + y * 0.001, (z + base * 22) * 0.001],
      [0.5 + a / (Math.PI * 2), (4 + (125 - h) * 1.8) / 1024],
      0xffffff,
      shade,
    )
  })
  // Scapha, raised helix and lobe. Project the profile instead of wrapping
  // the front of an ear around an oval.
  for (const side of [-1, 1]) {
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
          side * (77 + out + 5 * h + 8 * d) * 0.001,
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
export function uniform({ grid, point, oval }: Parts) {
  const shirt = 0xdce6ff
  // Visible placket below the open collar.
  grid(8, 12, (a, i) => {
    const y = 1.33 + i * 0.0094
    point(
      'chest',
      [a * 0.0036, y, -0.146 + 0.006 * smooth((y - 1.398) / 0.035)],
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
  grid(48, 6, (a, i) => {
    const t = i / 5,
      p = a * 0.68 + Math.PI,
      r = 0.092 - 0.018 * t,
      end = (Math.abs(a) / Math.PI) ** 7
    point(
      'chest',
      [
        r * Math.sin(p),
        1.487 + 0.068 * t - 0.014 * end,
        -(r + 0.007) * Math.cos(p) - 0.016 * end,
      ],
      [0.25, 0.21],
      0x9eaec7,
      0.67 + 0.26 * t,
    )
  })
  for (const s of [-1, 1]) {
    // Each row spans the throat seam to the outside of the fold.
    // The return underneath closes the silhouette from a grazing angle.
    const rows = [
      [0, 1.432, 0.141, 0.012, 1.429, 0.144],
      [0.01, 1.445, 0.139, 0.03, 1.443, 0.141],
      [0.021, 1.462, 0.129, 0.043, 1.461, 0.136],
      [0.031, 1.478, 0.116, 0.055, 1.48, 0.128],
      [0.036, 1.491, 0.109, 0.071, 1.481, 0.126],
      [0.039, 1.496, 0.107, 0.106, 1.457, 0.115],
      [0.043, 1.511, 0.098, 0.101, 1.474, 0.114],
      [0.048, 1.529, 0.086, 0.094, 1.495, 0.107],
      [0.052, 1.541, 0.071, 0.091, 1.516, 0.093],
      [0.058, 1.551, 0.055, 0.088, 1.531, 0.071],
      [0.066, 1.554, 0.03, 0.086, 1.534, 0.039],
      [0.071, 1.555, 0.003, 0.084, 1.532, 0],
    ]
    grid(22, rows.length, (a, i) => {
      const t = 1 - Math.abs(a) / Math.PI,
        [x, y, z, u, v, w] = rows[i]
      const roll = Math.sin(t * Math.PI) * 0.006
      const underside = a > 0
      const depth = underside ? 0.036 * (1 - t) + 0.003 : 0
      const seam =
        0.84 + 0.21 * Math.sin(t * Math.PI) - 0.25 * bell((t - 0.9) / 0.055)
      point(
        'chest',
        [
          s * (x + (u - x) * t),
          y + (v - y) * t,
          -(z + (w - z) * t + roll - depth),
        ],
        [(720 + 86 + 19 * t) / 944, (672 + 117 - i * 5) / 512],
        shirt,
        underside ? 0.39 : seam * (i === 4 ? 0.54 : 1),
      )
    })
    grid(12, 18, (a, i) => {
      const t = Math.min(i, 16) / 16,
        k = Math.max(-1, Math.min(1, (a * 1.2) / Math.PI)),
        hem = Math.abs(a) > 3 || i === 17
      const x = 0.083 + 0.119 * t
      const y = 1.548 - 0.033 * t - 0.006 * t * t - 0.002 * k * k
      const tape = t > 0.57 && t < 0.84 && i % 2 === 1
      point(
        'chest',
        [s * x, y - (hem ? 0.014 : 0), -0.009 + k * 0.024],
        [0.25, 0.32],
        tape ? 0x9295a4 : 0x242b3c,
        hem ? 0.29 : 1,
      )
    })
    oval(
      'chest',
      [s * 0.098, 1.544, -0.01],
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
