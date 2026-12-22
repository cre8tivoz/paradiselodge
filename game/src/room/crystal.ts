import {
  BufferGeometry,
  CatmullRomCurve3,
  PlaneGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import type { Surface } from './build.ts'

type Point = [number, number, number]
type Section = [number, number, number, number, number] // z, lateral centre, height, lateral and vertical radii
type Add = (
  geometry: BufferGeometry,
  surface: Surface,
  x: number,
  y: number,
  z: number,
) => void
type UV = (u: number, v: number) => [number, number]
type Position = (u: number, v: number) => Point
const skin: Surface = ['detail', 13, [1, 0.99, 0.984]]
const sheet: Surface = ['figure', 13, [1, 0.99, 0.985]]
const hair: Surface = ['detail', 14]
const brass: Surface = ['cream', 6, [1.19, 0.904, 0.53]]
const rubber: Surface = ['cream', 13, [0.29, 0.168, 0.111]]
const shoe: Surface = ['cream', 13, [1.062, 0.989, 0.893]]
const leather: Surface = ['cream', 13, [0.4, 0.309, 0.234]]
const { sin, cos, PI, abs, exp } = Math
const centre = 1.025
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const bump = (x: number) => exp(-x * x)
const square = (x: number) => x * x
// Pixel coordinates on Crystal's two original photography sheets.
const detail = (x: number, y: number): [number, number] => [
  x / 1264,
  1 - y / 848,
]
const figure = (x: number, y: number): [number, number] => [
  x / 1536,
  1 - y / 1024,
]

// Hermite interpolation of measured landmarks. Each row starts with the
// independent coordinate, then one or more values at that coordinate.
function profile(rows: number[][]) {
  return (t: number) => {
    let i = 0
    while (i < rows.length - 2 && t > rows[i + 1][0]) i++
    const a = rows[Math.max(0, i - 1)],
      b = rows[i],
      c = rows[i + 1],
      d = rows[Math.min(i + 2, rows.length - 1)]
    const span = c[0] - b[0],
      u = clamp((t - b[0]) / span)
    return b.slice(1).map((p, j) => {
      const k = j + 1
      return (
        p +
        (c[k] - p) * u * u * (3 - 2 * u) +
        u *
          (1 - u) *
          span *
          (((1 - u) * (c[k] - a[k])) / (c[0] - a[0]) -
            (u * (d[k] - p)) / (d[0] - b[0]))
      )
    })
  }
}
// Measured resting points in Room 1A. Account for the roll of each
// pump at its lowest edge, not just the height of the ankle joint.
export const supports = [
  {
    ankle: -0.102,
    shift: 0,
    roll: -0.86,
    pitch: 0.34,
    heelX: 0.964,
    heelZ: 2.967,
    lift: 0.01,
  },
  {
    ankle: 0.084,
    shift: 0.024,
    roll: 0.59,
    pitch: 0.29,
    heelX: 1.081,
    heelZ: 2.987,
    lift: 0.016,
  },
]
export function compressQuilt(x: number, z: number, rest: number) {
  if (z > 3.63 || x < 0.63 || x > 1.4) return rest
  let y = rest
  for (const foot of supports) {
    const heel = bump((x - foot.heelX) / 0.062) * bump((z - foot.heelZ) / 0.084)
    const calf =
      bump((x - centre - foot.ankle * 0.86) / 0.082) *
      bump((z - 3.272 - foot.shift) / 0.145)
    y += (0.692 - y) * Math.max(heel, calf)
  }
  return y
}
export function placeCrystal(add: Add) {
  function surface(
    s: Surface,
    cols: number,
    rows: number,
    fn: Position,
    uvMap?: UV,
  ) {
    const g = new PlaneGeometry(1, 1, cols, rows)
    const pos = g.getAttribute('position'),
      uv = g.getAttribute('uv')
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i),
        v = 1 - uv.getY(i)
      pos.setXYZ(i, ...fn(u, v))
      if (uvMap) uv.setXY(i, ...uvMap(u, v))
      else if (s === skin) uv.setXY(i, ...detail(971 + 74 * u, 450 + 62 * v))
    }
    g.computeVertexNormals()
    add(g, s, centre, 0, 0)
  }
  function bead(s: Surface, p: Point, x: number, y = x, z = x) {
    add(
      new SphereGeometry(1, 12, 8).scale(x, y, z),
      s,
      centre + p[0],
      p[1],
      p[2],
    )
  }
  function line(s: Surface, points: Point[], r: number) {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)))
    add(
      new TubeGeometry(curve, Math.max(4, points.length * 2), r, 7, false),
      s,
      centre,
      0,
      0,
    )
  }
  function shape(
    s: Surface,
    sections: Section[],
    steps = 22,
    uv?: UV,
    adjust?: (point: Point, u: number, v: number) => Point,
  ) {
    const path = new CatmullRomCurve3(
      sections.map(([z, x, y]) => new Vector3(x, y, z)),
      false,
      'catmullrom',
    )
    const radii = new CatmullRomCurve3(
      sections.map(([, , , w, h]) => new Vector3(w, h, 0)),
      false,
      'catmullrom',
    )
    surface(
      s,
      steps,
      (sections.length - 1) * 3,
      (u, v) => {
        const { x, y, z } = path.getPoint(v),
          r = radii.getPoint(v),
          a = u * 2 * PI
        const p: Point = [x + sin(a) * r.x, y - cos(a) * r.y, z]
        return adjust ? adjust(p, u, v) : p
      },
      uv,
    )
  }

  // Closed-eye portrait. Match the jawline on the frontal sheet and use
  // the side view for depth, then rotate the entire skull into the pillow.
  const skull = profile([
    // image row, half width in pixels, height above ear axis, side falloff
    [58, 12, 0.024, 0.004],
    [72, 64, 0.056, 0.029],
    [107, 107, 0.081, 0.062],
    [149, 126, 0.092, 0.085],
    [188, 117, 0.09, 0.088],
    [215, 109, 0.087, 0.08],
    [250, 107, 0.081, 0.074],
    [282, 109, 0.082, 0.081],
    [310, 101, 0.08, 0.08],
    [342, 91, 0.081, 0.077],
    [365, 79, 0.078, 0.071],
    [388, 60, 0.076, 0.058],
    [402, 43, 0.072, 0.049],
    [412, 26, 0.065, 0.035],
    [417, 13, 0.054, 0.01],
    [421, 3, 0.039, 0.002],
  ])
  const turn = 0.54
  function orient(x: number, y: number, z: number): Point {
    return [
      x * cos(turn) - y * sin(turn),
      0.869 + y * cos(turn) + x * sin(turn) + 0.054 * z,
      4.49 + z,
    ]
  }
  function portrait(u: number, v: number) {
    const row = 58 + 363 * v
    const [w, h, d] = skull(row)
    const angle = (u - 0.5) * PI
    const px = w * sin(angle),
      ax = abs(px)
    const cheek = 0.006 * bump((ax - 57) / 31) * bump((row - 281) / 32)
    const socket = 0.009 * bump((ax - 49) / 34) * bump((row - 246) / 20)
    const nose =
      0.019 * bump(px / 16) * bump((row - 269) / 46) +
      0.018 * bump(px / 18) * bump((row - 294) / 13) +
      0.009 * bump((ax - 17) / 11) * bump((row - 301) / 9)
    const lips =
      (0.006 * bump((row - 340) / 7) + 0.006 * bump((row - 352) / 7)) *
      bump(px / 31)
    const depth = h - d * (1 - cos(angle)) * 0.9 + cheek - socket + nose + lips
    return {
      p: orient(-px * 0.00069, depth, (244 - row) * 0.00068),
      uv: detail(1015 + px, row),
    }
  }
  surface(
    skin,
    60,
    64,
    (u, v) => portrait(u, v).p,
    (u, v) => portrait(u, v).uv,
  )
  // Connect the outline to the back of the jaw, keeping the shaded seam
  // behind the cheek instead of exposing a cut edge at grazing angles.
  for (const side of [-1, 1]) {
    surface(
      skin,
      36,
      8,
      (u, v) => {
        const [x, y, z] = portrait(side < 0 ? 1 : 0, 0.5 + u * 0.5).p
        return [
          x * (1 - v) + side * 0.011 * v - 0.008 * v,
          y * (1 - v) + 0.843 * v + (0.004 * u - 0.003) * sin(v * PI),
          z + 0.031 * v + 0.005 * sin(v * PI) * (1 - u),
        ]
      },
      (u, v) => detail(950 + u * 90, 433 + 36 * v),
    )
  }
  shape(
    skin,
    [
      [4.348, -0.003, 0.825, 0.04, 0.04],
      [4.377, -0.005, 0.839, 0.044, 0.044],
      [4.412, -0.009, 0.849, 0.048, 0.042],
      [4.46, -0.002, 0.847, 0.06, 0.048],
      [4.517, 0, 0.851, 0.062, 0.066],
    ],
    32,
    (u, v) => detail(1005 + 44 * sin(2 * PI * u), 453 - 32 * v),
    ([x, y, z], u, v) => {
      // The two sternomastoid contours follow the turn towards the pillow.
      const a = (u - 0.5) * 2 * PI + 0.45 * v
      const ridge = bump((abs(a) - 0.42 - 0.93 * v) / 0.23)
      return [x - 0.003 * v, y + 0.0035 * ridge * sin(v * PI), z]
    },
  )
  // A full underlayer sits behind the face and fills the silhouette in profile.
  shape(
    hair,
    [
      [4.274, 0, 0.767, 0.092, 0.008],
      [4.337, 0, 0.777, 0.153, 0.018],
      [4.419, 0, 0.797, 0.112, 0.039],
      [4.494, 0, 0.834, 0.105, 0.05],
      [4.56, 0, 0.863, 0.099, 0.058],
      [4.597, -0.013, 0.872, 0.078, 0.047],
      [4.623, -0.02, 0.861, 0.045, 0.027],
      [4.62, -0.016, 0.858, 0.009, 0.008],
    ],
    36,
    (u, v) => detail(255 - 38 * sin(u * 2 * PI), 160 - 96 * v),
  )
  // Fan the waved bob over the pillow. The back view supplies continuous
  // root-to-tip colour, with finer flyaways at the outside of each lock.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 37; j++) {
      const k = j / 36,
        phase = 2.4 * j,
        outer = j > 25
      const width = outer ? 0.0016 + 0.0011 * sin(j) : 0.011 + 0.004 * cos(j)
      surface(
        hair,
        5,
        16,
        (u, v) => {
          const angle = 2 * PI * u
          const f = v,
            drop = clamp((f - 0.09) * 2)
          const w = width * Math.pow(1.001 - f, 0.43)
          const x =
            side *
              (0.006 +
                0.081 * sin(clamp(f * 3.65) * PI * 0.5) +
                f * (0.145 * k - 0.036) +
                0.009 * sin(f * 16 + phase * 0.074) +
                0.018 * sin(f * 7) * sin(k * 5)) -
            0.009 * (1 - drop) +
            0.005 * sin(f * 21 + phase * 0.33)
          const y =
            0.883 -
            0.079 * drop +
            0.019 * (1 - k) +
            0.008 * sin(14 * f + phase * 0.15) +
            side * 0.016 * (1 - drop) -
            0.011 * f * f +
            0.0017 * sin(9 * f + phase)
          const z =
            4.61 -
            f * (0.284 + 0.067 * k + 0.052 * sin(phase)) +
            0.015 * cos(phase * 0.23)
          return [x + w * cos(angle), y + w * 0.87 * sin(angle), z]
        },
        (u, v) =>
          detail(
            255 + side * (-20 + 61 * u + 8 * sin(phase) + v * 8),
            71 + 87 * v,
          ),
      )
    }
    // Side hair curves down past the ears. Texture comes from the sides
    // of the large portrait and follows the actual parting at the crown.
    const edge = profile([
      [0, 2, 8, 0.029],
      [0.12, 21, 73, 0.073],
      [0.23, 64, 112, 0.074],
      [0.36, 93, 140, 0.064],
      [0.48, 105, 159, 0.044],
      [0.6, 110, 152, 0.004],
      [0.73, 104, 155, -0.023],
      [0.88, 99, 164, -0.045],
      [1, 83, 153, -0.058],
    ])
    for (let j = 0; j < 12; j++) {
      const k = j / 11
      function wave(u: number, v: number) {
        const t = v * (0.9 + 0.099 * sin(2.11 * j))
        const [inside, outside, height] = edge(t)
        const f = clamp(0.86 * k + 0.196 * u)
        const px = inside + (outside - inside) * f + 6 * t * sin(t * 21 + k * 7)
        const row = 59 + t * 405
        const h =
          height +
          0.009 * sin(PI * u) * sin(PI * v) -
          0.061 * f * f +
          0.02 * sin(PI * t * 1.5) +
          0.004 * cos(k * 14 + t * 19)
        const p = orient(-side * px * 0.000714, h, (245 - row) * 0.00068)
        p[1] =
          Math.max(0.795 + 0.009 * sin(13 * t + 5 * k), p[1]) +
          0.009 * t * sin(t * 25 + 8 * k)
        return { p, uv: detail(255 + side * (52 * f - 25), 68 + 94 * t) }
      }
      surface(
        hair,
        4,
        18,
        (u, v) => wave(u, v).p,
        (u, v) => wave(u, v).uv,
      )
    }
    // Smooth strands follow the temples out onto the pillow.
    for (let i = 0; i < 30; i++) {
      const k = i / 29,
        phase = 2.399 * i
      const strand = new CatmullRomCurve3(
        [
          orient(-side * 0.002, 0.062, 0.111),
          orient(-side * (0.052 + 0.025 * k), 0.08 - 0.039 * k, 0.091),
          orient(-side * (0.076 + 0.027 * k), 0.049 - 0.032 * k, 0.053),
          orient(-side * (0.084 + 0.018 * k), 0.023 - 0.036 * k, 0.006),
          [0.09, 0.812, 4.442] as Point,
          [0.1, 0.817, 4.37] as Point,
          [0.12, 0.799, 4.301] as Point,
        ].map(([x, y, z], j) => {
          if (j >= 4) {
            x =
              -side *
              (x +
                k * 0.079 +
                0.015 * sin(phase * 0.124 + j) +
                0.017 * sin(i * 0.37 + j))
            y += 0.015 * cos(j + i * 0.45)
            z += 0.04 * sin(i * 0.44 + j * 0.5)
          }
          return new Vector3(x, y, z)
        }),
      )
      surface(
        hair,
        4,
        25,
        (u, v) => {
          const p = strand.getPoint(v),
            w = (i % 3 === 1 ? 0.00074 : 0.0045) * (0.95 - 0.83 * v)
          return [
            p.x + w * cos(u * 2 * PI) + 0.005 * sin(phase + 16 * v) * v,
            p.y + w * sin(u * 2 * PI) + 0.013 * v * cos(phase * 0.18 + 22 * v),
            p.z,
          ]
        },
        (u, v) => detail(237 + 14 * sin(phase) + 51 * u, 74 + 84 * v),
      )
    }
    // Lobes and small gold hoops.
    surface(
      skin,
      16,
      10,
      (u, v) =>
        orient(
          -side * (0.067 + 0.009 * sin(PI * v) * cos(2 * PI * u)),
          0.023 + 0.011 * sin(PI * v) * sin(2 * PI * u),
          -0.024 - 0.032 * v,
        ),
      (u, v) => detail(1015 + side * (106 + 5 * cos(2 * PI * u)), 286 + 30 * v),
    )
    const hoop: Point[] = []
    for (let j = 0; j <= 16; j++) {
      const a = (j * PI) / 8
      hoop.push(
        orient(
          -side * (0.071 + 0.004 * cos(a)),
          0.035 + 0.006 * cos(a),
          -0.052 + 0.007 * sin(a),
        ),
      )
    }
    line(brass, hoop, 0.0012)
  }
  // Short wisps lift the fringe away from the forehead.
  for (let j = 0; j < 22; j++) {
    const phase = j * 2.399,
      side = j < 12 ? -1 : 1
    const k = (j % 12) / 11
    function fringe(u: number, v: number) {
      const spread = side * (0.87 + k * 0.2),
        t = v * (0.88 + 0.105 * cos(phase))
      const px =
        9 +
        spread * (20 * k + (0.6 + k) * 28 * t * t + 19 * t) +
        u * (1 + 7 * (1 - t))
      const row = 84 + 112 * t
      const [w] = skull(row)
      const f = 0.5 + Math.asin(Math.max(-1, Math.min(1, px / w))) / PI
      const { p, uv } = portrait(f, (row - 58) / 363)
      p[1] += 0.0002 + (0.0021 + 0.0016 * sin(phase)) * sin(PI * v)
      return { p, uv }
    }
    surface(
      skin,
      3,
      12,
      (u, v) => fringe(u, v).p,
      (u, v) => fringe(u, v).uv,
    )
  }
  // The neckline, pendant and chain are continuous with her dress in the
  // close portrait. The full-length sheet carries the print down to the hem.
  const bodice = profile([
    // z, width, height, depth, portrait row, half width on the sheet
    [4.103, 0.147, 0.791, 0.119, 839, 209],
    [4.17, 0.157, 0.803, 0.133, 713, 225],
    [4.219, 0.168, 0.797, 0.124, 632, 228],
    [4.269, 0.176, 0.798, 0.103, 558, 231],
    [4.306, 0.17, 0.805, 0.085, 512, 174],
    [4.324, 0.148, 0.811, 0.073, 487, 112],
    [4.34, 0.089, 0.824, 0.063, 468, 85],
    [4.363, 0.058, 0.838, 0.052, 447, 66],
    [4.39, 0.047, 0.843, 0.042, 424, 65],
    [4.429, 0.05, 0.834, 0.043, 415, 61],
  ])
  function chest(u: number, v: number) {
    const a = 2 * PI * u,
      z = 4.103 + 0.326 * v
    const [w, y, h, row, width] = bodice(z)
    const x = sin(a) * w
    const fold = 0.006 * bump((z - 4.132) / 0.034) * sin(94 * z + 28 * abs(x))
    const shape =
      (0.014 * bump((abs(x) - 0.072) / 0.045) - 0.013 * bump(x / 0.039)) *
      bump((z - 4.183) / 0.075)
    const height = y - cos(a) * (h + shape + fold)
    const p: Point = [x - 0.009 * clamp((z - 4.32) * 12), height, z]
    // Keep the underside and side seams on fabric, clear of the arms.
    const column = 1020 - width * sin(a)
    if (abs(column - 1020) > 163 && z < 4.312)
      return {
        p,
        uv: detail(
          1020 - Math.sign(sin(a)) * (163 - (abs(column - 1020) - 163) * 0.54),
          row,
        ),
      }
    return { p, uv: detail(column, row) }
  }
  surface(
    skin,
    54,
    43,
    (u, v) => chest(u, v).p,
    (u, v) => chest(u, v).uv,
  )

  const skirt = profile([
    [3.51, 0.218, 0.759, 0.102, 611, 97],
    [3.55, 0.218, 0.769, 0.099, 595, 82],
    [3.69, 0.217, 0.784, 0.11, 522, 74],
    [3.81, 0.192, 0.794, 0.126, 461, 77],
    [3.9, 0.181, 0.792, 0.123, 418, 73],
    [3.98, 0.158, 0.787, 0.114, 389, 68],
    [4.039, 0.143, 0.79, 0.112, 364, 63],
    [4.08, 0.145, 0.793, 0.114, 344, 65],
    [4.12, 0.15, 0.793, 0.125, 325, 68],
  ])
  function drape(u: number, v: number) {
    const a = 2 * PI * u,
      side = sin(a),
      top = -cos(a)
    const [w, y, h, row, width] = skirt(3.51 + 0.61 * v)
    const end = Math.pow(1 - v, 3)
    const ripple =
      0.51 * sin(12 * a + v * 1.5) +
      0.29 * sin(18 * a - v * 5) +
      0.36 * sin(7 * a + v * 2.5)
    const gather = (0.004 + 0.011 * end) * ripple + 0.002 * sin(26 * a + v * 7)
    const pinch =
      (0.005 * sin(73 * v + side * 7) + 0.003 * sin(118 * v - side * 5)) *
      bump((v - 0.831) / 0.119)
    const drop = (0.063 + 0.019 * end) * Math.pow(abs(side), 3)
    const x = side * (w + gather + pinch)
    const z =
      3.431 +
      0.689 * v +
      end * (0.016 * sin(4 * a + 0.7) - 0.013 * cos(7 * a) + 0.009 * side)
    const height =
      y +
      top * (h + gather + pinch) -
      drop -
      0.011 * end * abs(side) +
      0.006 * end * bump((abs(side) - 0.38) / 0.24) -
      end *
        (0.054 * square(side) + 0.024 * bump(side / 0.22)) *
        Math.max(0, top) +
      0.006 * bump((v - 0.16) / 0.025) * top
    const p: Point = [x, height, z]
    return { p, uv: figure(319 - width * side, row + gather * 142) }
  }
  surface(
    sheet,
    58,
    54,
    (u, v) => drape(u, v).p,
    (u, v) => drape(u, v).uv,
  )
  surface(
    sheet,
    68,
    3,
    (u, v) => {
      const { p } = drape(u, 0)
      p[2] += v * 0.004
      p[1] -= 0.0015 * sin(PI * v) * cos(u * 2 * PI)
      return p
    },
    (u, v) => figure(319 - 105 * sin(2 * PI * u), 611 + 4 * v),
  )

  // Arms and hands. Keep the near elbow on the quilt, bracelet showing.
  // Lay the other hand over the waist as in the Room 1A painting.
  for (const side of [-1, 1]) {
    shape(
      skin,
      [
        [4.195, side * 0.198, 0.768, 0.061, 0.067],
        [4.209, side * 0.195, 0.769, 0.068, 0.079],
        [4.258, side * 0.164, 0.787, 0.078, 0.084],
        [4.297, side * 0.14, 0.798, 0.073, 0.08],
        [4.322, side * 0.126, 0.798, 0.063, 0.066],
        [4.338, side * 0.113, 0.81, 0.008, 0.012],
      ],
      30,
      (u, v) =>
        detail(1021 + side * (154 + 27 * sin(u * PI * 2)), 677 - 149 * v),
      ([x, y, z], u, v) => [
        x,
        y + 0.005 * sin(12 * PI * u + 3 * v),
        z + 0.013 * (1 - v) * sin(2 * PI * u) * side,
      ],
    )
  }

  const armLine = profile([
    [0, 177, 238, 11],
    [0.27, 182, 281, 13],
    [0.46, 180, 317, 10],
    [0.61, 175, 350, 12],
    [0.78, 168, 388, 11],
    [1, 165, 422, 8],
  ])
  const armUV: UV = (u, v) => {
    const [x, y, width] = armLine(v)
    return detail(x + width * sin(2 * PI * u), y)
  }
  shape(
    skin,
    [
      [4.263, -0.18, 0.769, 0.055, 0.063],
      [4.21, -0.199, 0.758, 0.057, 0.063],
      [4.145, -0.214, 0.749, 0.052, 0.061],
      [4.047, -0.262, 0.736, 0.043, 0.046],
      [4.012, -0.269, 0.731, 0.044, 0.047],
      [3.966, -0.277, 0.733, 0.045, 0.047],
      [3.9, -0.29, 0.726, 0.039, 0.039],
      [3.832, -0.303, 0.723, 0.03, 0.031],
      [3.792, -0.307, 0.718, 0.028, 0.024],
      [3.774, -0.307, 0.717, 0.027, 0.022],
    ],
    28,
    armUV,
  )
  shape(brass, [
    [3.804, -0.306, 0.719, 0.029, 0.028],
    [3.806, -0.306, 0.719, 0.031, 0.029],
    [3.811, -0.306, 0.719, 0.031, 0.029],
    [3.813, -0.306, 0.719, 0.029, 0.028],
  ])
  for (let i = 0; i < 8; i++)
    bead(
      brass,
      [
        -0.306 + 0.031 * sin(i * 0.48 - 1.75),
        0.719 + 0.029 * cos(i * 0.48 - 1.75),
        3.809,
      ],
      0.0026,
    )

  // Rotate each cross-section into the plane perpendicular to the arm.
  function limb(s: Surface, sections: Section[], uv: UV) {
    const curve = new CatmullRomCurve3(
      sections.map(([z, x, y]) => new Vector3(x, y, z)),
      false,
      'catmullrom',
    )
    const width = new CatmullRomCurve3(
      sections.map(([, , , w, h]) => new Vector3(w, h, 0)),
      false,
      'catmullrom',
    )
    const up = new Vector3(0, 1, 0)
    surface(
      s,
      22,
      (sections.length - 1) * 4,
      (u, v) => {
        const tangent = curve.getTangent(v)
        const across = new Vector3().crossVectors(tangent, up).normalize()
        const normal = new Vector3().crossVectors(across, tangent).normalize()
        const radii = width.getPoint(v)
        return curve
          .getPoint(v)
          .addScaledVector(across, sin(2 * PI * u) * radii.x)
          .addScaledVector(normal, -cos(2 * PI * u) * radii.y)
          .toArray()
      },
      uv,
    )
  }
  limb(
    skin,
    [
      [4.26, 0.171, 0.783, 0.044, 0.061],
      [4.191, 0.204, 0.766, 0.054, 0.06],
      [4.09, 0.25, 0.75, 0.047, 0.053],
      [4.016, 0.27, 0.754, 0.047, 0.048],
      [3.978, 0.265, 0.774, 0.045, 0.043],
      [3.958, 0.232, 0.826, 0.043, 0.042],
      [3.958, 0.177, 0.885, 0.041, 0.039],
      [3.963, 0.127, 0.901, 0.034, 0.032],
      [3.956, 0.077, 0.925, 0.028, 0.024],
      [3.945, 0.053, 0.928, 0.026, 0.021],
    ],
    armUV,
  )
  // Fit the fingers to the curved dress. Solve for the top of the
  // coverlet-facing skirt at each contact without a runtime physics step.
  function dressHeight(x: number, z: number) {
    let u = 0.5,
      v = (z - 3.431) / 0.689
    for (let i = 0; i < 4; i++) {
      const { p } = drape(u, v)
      u += (p[0] - x) / 1.07
      v += (z - p[2]) / 0.656
    }
    return drape(u, v).p[1]
  }
  function hand(near: boolean) {
    function pose(x: number, y: number, l: number): Point {
      if (near)
        return [
          -0.307 + x - l * 0.118,
          0.716 + y + 0.006 * sin(l * 24) - l * 0.032,
          3.795 - l,
        ]
      const dx = 0.075 - l * 0.878 + x * 0.481,
        dz = 3.956 - l * 0.481 - x * 0.878
      const onDress =
        dressHeight(dx, dz) + 0.024 - 0.008 * clamp((l - 0.052) / 0.07)
      const mix = clamp(l / 0.077)
      return [dx, 0.926 * (1 - mix) + mix * onDress + y, dz]
    }
    function piece(rings: number[][], uv: UV) {
      const cross = profile(rings)
      surface(
        sheet,
        14,
        (rings.length - 1) * 3,
        (u, v) => {
          const t = rings[0][0] * (1 - v) + rings.at(-1)![0] * v
          const [x, y, w, h] = cross(t)
          return pose(x + w * sin(2 * PI * u), y - h * cos(2 * PI * u), t)
        },
        uv,
      )
    }
    piece(
      [
        [0, 0, 0, 0.026, 0.021],
        [0.028, 0, 0, 0.032, 0.022],
        [0.071, 0, 0, 0.042, 0.021],
        [0.097, 0, 0, 0.037, 0.015],
        [0.107, 0, -0.004, 0.029, 0.011],
      ],
      (u, v) => figure(427 - 12 * sin(2 * PI * u), 521 + 31 * v),
    )
    for (let i = 0; i < 4; i++) {
      const x = (1.5 - i) * 0.0173
      const t = [0.164, 0.173, 0.161, 0.144][i],
        w = 0.0101 - 0.00055 * i
      const tip = x + [0.003, 0.001, -0.001, -0.003][i]
      const knuckle = near ? 0.002 : 0.0001
      piece(
        [
          [0.077, x, 0.002, w * 1.14, 0.012],
          [0.103, x, 0.003, w, 0.012],
          [0.122, x * 1.02, knuckle, w, 0.01],
          [t - 0.016, tip, knuckle - 0.006, w * 0.82, 0.008],
          [t - 0.004, tip, knuckle - 0.009, w * 0.78, 0.006],
          [t, tip, knuckle - 0.009, 0.001, 0.001],
        ],
        (u, v) => figure(417 + i * 5 + sin(2 * PI * u) * 1.6, 538 + 19 * v),
      )
      bead(
        ['cream', 13, [0.995, 0.76, 0.708]],
        pose(tip, knuckle + 0.0003, t - 0.01),
        0.004,
        0.001,
        0.005,
      )
    }
    piece(
      [
        [0.016, 0.016, 0, 0.011, 0.013],
        [0.047, 0.032, 0, 0.014, 0.016],
        [0.069, 0.044, -0.004, 0.012, 0.012],
        [0.095, 0.048, -0.008, 0.009, 0.008],
        [0.102, 0.048, -0.01, 0.002, 0.002],
      ],
      (u, v) => figure(424 + 5 * sin(2 * PI * u), 526 + 35 * v),
    )
  }
  hand(true)
  hand(false)
  // A relaxed outward roll runs from the knee through the ankle. Measure
  // the skin against the two shins on the full-length sheet by distance
  // along the leg, independently of the density of the section rings.
  for (const { ankle, shift, roll, pitch, lift } of supports) {
    const side = Math.sign(ankle)
    const near = side < 0
    const shin = profile([
      [3.006, ankle, 0.747, 0.026, 0.026, 881, 243, 385, 11],
      [3.039, ankle, 0.747, 0.032, 0.037, 867, 243, 386, 11],
      [3.068, ankle, 0.75, 0.027, 0.035, 849, 243, 386, 10],
      [3.123, ankle * 0.98, 0.749, 0.031, 0.039, 817, 242, 386, 13],
      [3.199, ankle * 0.94, 0.746, 0.045, 0.048, 764, 246, 384, 18],
      [3.249, ankle * 0.89, 0.745, 0.053, 0.055, 736, 249, 381, 20],
      [3.284, side * 0.086, 0.746, 0.052, 0.053, 714, 251, 379, 20],
      [3.316, side * 0.081, 0.754, 0.047, 0.048, 694, 255, 375, 19],
      [3.351, side * 0.078, 0.76, 0.053, 0.057, 677, 258, 374, 21],
      [3.383, side * 0.076, 0.764, 0.056, 0.057, 655, 260, 373, 23],
      [3.439, side * 0.077, 0.762, 0.061, 0.062, 629, 261, 373, 24],
      [3.57, side * 0.079, 0.765, 0.069, 0.07, 626, 261, 373, 24],
    ])
    const zAt = (v: number) => 3.57 - 0.564 * v
    surface(
      sheet,
      24,
      38,
      (u, v) => {
        const z = zAt(v),
          [cx, cy, w, h] = shin(z),
          a = u * 2 * PI
        const rot = roll * (0.19 + 0.81 * clamp((3.38 - z) / 0.36))
        const sx = sin(a),
          top = -cos(a)
        const cap =
          0.005 * bump((z - 3.355) / 0.034) * bump(sx / 0.55) * Math.max(0, top)
        const calf = 0.004 * bump((z - 3.241) / 0.052)
        const bone =
          0.003 * bump((z - 3.04 + 0.007 * side * sx) / 0.012) * square(sx)
        const dx = sx * (w + bone) - side * calf
        const ridge =
          0.0027 *
          bump((z - 3.218) / 0.105) *
          bump((sx + 0.21 * side) / 0.29) *
          Math.max(0, top)
        const tendon =
          0.0022 *
          bump((z - 3.092) / 0.057) *
          bump((sx - 0.12 * side) / 0.28) *
          Math.max(0, top)
        const dy = top * h + cap + ridge + tendon
        const y =
          cy +
          dy * cos(rot) -
          dx * sin(rot) +
          lift * (1 - clamp((z - 3.057) / 0.17)) ** 2
        // Soft tissue flattens under the calf and widens at contact.
        const pressure = clamp((0.711 - y) / 0.021)

        return [
          cx + (dx * cos(rot) + dy * sin(rot)) * (1 + 0.074 * pressure),
          y + 0.0016 * pressure ** 2,
          z + shift * clamp((3.46 - z) / 0.37),
        ]
      },
      (u, v) => {
        const [, , , , row, l, r, radius] = shin(zAt(v))
        return figure((near ? l : r) + radius * sin(2 * PI * u), row)
      },
    )

    // Pump in local foot coordinates. H runs from heel to toe and
    // depth runs out from the sole towards the instep.
    function local(x: number, h: number, depth: number): Point {
      const y = h * cos(pitch) + depth * sin(pitch)
      return [
        ankle + x * cos(roll) + y * sin(roll),
        0.747 + lift + y * cos(roll) - x * sin(roll),
        3.039 + shift + depth * cos(pitch) - h * sin(pitch),
      ]
    }
    const last = profile([
      // length, half-width, outsole, side height, opening, instep
      [-0.057, 0.001, -0.061, -0.06, 0, -0.053],
      [-0.052, 0.018, -0.067, -0.012, 0, -0.012],
      [-0.044, 0.028, -0.071, 0.001, 0.012, 0.004],
      [-0.029, 0.034, -0.073, 0.006, 0.022, 0.027],
      [0.002, 0.035, -0.072, -0.001, 0.027, 0.042],
      [0.03, 0.034, -0.066, -0.017, 0.029, 0.034],
      [0.069, 0.032, -0.062, -0.032, 0.028, 0.013],
      [0.098, 0.039, -0.064, -0.034, 0.032, -0.006],
      [0.121, 0.045, -0.066, -0.028, 0.029, -0.015],
      [0.13, 0.046, -0.067, -0.019, 0.019, -0.019],
      [0.136, 0.046, -0.068, -0.014, 0, -0.023],
      [0.161, 0.044, -0.069, -0.019, 0, -0.029],
      [0.182, 0.036, -0.067, -0.026, 0, -0.037],
      [0.199, 0.02, -0.062, -0.036, 0, -0.046],
      [0.204, 0.001, -0.053, -0.052, 0, -0.052],
    ])
    const length = (v: number) => -0.057 + 0.261 * v
    const offset = (h: number) => -side * 0.007 * clamp((h - 0.092) / 0.088)
    // Skin inside the topline. The instep merges into the ankle.
    surface(
      sheet,
      20,
      23,
      (u, v) => {
        const h = -0.044 + 0.183 * v,
          [, base, , gap, top] = last(h)
        const a = 2 * PI * u,
          r = (top - base - 0.012) / 2
        return local(
          offset(h) + sin(a) * (gap + 0.004),
          h,
          top - r * (1 + cos(a)),
        )
      },
      (u, v) => figure((near ? 242 : 387) + sin(2 * PI * u) * 9, 873 + 50 * v),
    )
    const welt: Surface = ['cream', 13, [0.72, 0.55, 0.37]]
    for (const edge of [-1, 1]) {
      function upper(u: number, h: number): Point {
        const [w, base, lip, gap] = last(h)
        const a = (u * PI) / 2
        const crease =
          0.0015 * bump((h - 0.137) / 0.023) * sin(445 * h + 2 * u + edge)
        const x = gap + (w - gap + crease) * cos(a)
        return local(offset(h) + edge * x, h, base + (lip - base) * sin(a))
      }
      surface(shoe, 9, 42, (u, v) => upper(u, length(v)))
      const seam = Array.from({ length: 31 }, (_, i) =>
        upper(1, -0.044 + (0.18 * i) / 30),
      )
      line(welt, seam, 0.0013)
      line(
        shoe,
        Array.from({ length: 28 }, (_, i) =>
          upper(0.89, -0.04 + (0.17 * i) / 27),
        ),
        0.00092,
      )
      // Backstay from the welt into the binding.
      line(
        welt,
        Array.from({ length: 9 }, (_, i) => upper(i / 8, -0.031)),
        0.00082,
      )
      line(
        welt,
        Array.from({ length: 35 }, (_, i) => upper(0.075, length(i / 34))),
        0.00135,
      )
    }
    function sole(
      s: Surface,
      back: number,
      front: number,
      depth: number,
      r: number,
      scale: number,
    ) {
      surface(s, 16, back < -0.056 ? 32 : 12, (u, v) => {
        const h = back + (front - back) * v,
          [w, base] = last(h),
          a = 2 * PI * u
        return local(
          offset(h) + w * sin(a) * scale,
          h,
          base + depth + r * cos(a),
        )
      })
    }
    sole(leather, -0.057, 0.204, -0.0018, 0.0045, 1.012)
    sole(welt, -0.055, 0.012, -0.015, 0.014, 0.89)
    sole(leather, -0.052, 0.009, -0.028, 0.0035, 0.8)
    // Folded ribbon loops and knot follow the toe box.
    const ribbon: Surface = ['cream', 13, [1.32, 1.21, 1.04]]
    for (const d of [-1, 1]) {
      surface(ribbon, 3, 16, (u, v) => {
        const t = 2 * PI * v,
          h = 0.147 + 0.008 * sin(t) + 0.009 * (u - 0.5)
        const x = d * (0.014 - 0.014 * cos(t))
        return local(
          offset(h) + x,
          h,
          -0.011 + 0.004 * sin(t + 0.3) - 0.004 * square(x / 0.028),
        )
      })
      line(
        ribbon,
        [
          local(0, 0.146, -0.009),
          local(d * 0.012, 0.14, -0.011),
          local(d * 0.021, 0.131, -0.016),
        ],
        0.0023,
      )
    }
    bead(ribbon, local(0, 0.147, -0.009), 0.006, 0.005, 0.005)
  }
  // The items visible on the near arm are from the original case catalogue.
  shape(rubber, [
    [4.107, -0.232, 0.744, 0.051, 0.058],
    [4.109, -0.232, 0.744, 0.054, 0.06],
    [4.118, -0.227, 0.745, 0.057, 0.062],
    [4.133, -0.22, 0.75, 0.054, 0.061],
    [4.135, -0.22, 0.75, 0.05, 0.058],
  ])
  line(
    rubber,
    [
      [-0.233, 0.805, 4.12],
      [-0.268, 0.799, 4.119],
      [-0.288, 0.784, 4.113],
      [-0.29, 0.76, 4.078],
    ],
    0.007,
  )
  const steel: Surface = ['cream', 13, [0.63, 0.65, 0.65]]
  line(
    steel,
    [
      [-0.264, 0.777, 4.039],
      [-0.269, 0.79, 4.009],
    ],
    0.0015,
  )
  line(
    ['cream', 13, [0.92, 0.94, 1]],
    [
      [-0.269, 0.79, 4.009],
      [-0.279, 0.811, 3.951],
    ],
    0.008,
  )
  for (let i = 1; i <= 5; i++) {
    const t = i / 6
    line(
      steel,
      [
        [-0.277 - 0.01 * t, 0.791 + 0.021 * t, 4.009 - 0.058 * t],
        [-0.271 - 0.01 * t, 0.798 + 0.021 * t, 4.011 - 0.058 * t],
      ],
      0.00062,
    )
  }
  line(
    steel,
    [
      [-0.279, 0.811, 3.951],
      [-0.282, 0.818, 3.932],
    ],
    0.003,
  )
  line(
    steel,
    [
      [-0.292, 0.811, 3.951],
      [-0.266, 0.811, 3.951],
    ],
    0.0024,
  )
  line(
    steel,
    [
      [-0.29, 0.818, 3.932],
      [-0.274, 0.818, 3.932],
    ],
    0.0026,
  )
}
