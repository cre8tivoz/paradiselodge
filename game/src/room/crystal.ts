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
const skin: Surface = ['face', 13, [0.99, 0.94, 0.9]]
const print: Surface = ['dress', 13, [1, 0.98, 0.965]]
const brass: Surface = ['cream', 6, [0.91, 0.69, 0.38]]
const rubber: Surface = ['cream', 13, [0.31, 0.192, 0.138]]
const shoe: Surface = ['cream', 13, [0.96, 0.887, 0.778]]
const leather: Surface = ['cream', 13, [0.32, 0.243, 0.19]]
const { sin, cos, PI } = Math
const centre = 1.025

// The archived model has an independent head mesh. Use the original 53 × 43
// positions and UVs without the standing rig, body or transparent hair cards.
export async function loadHead() {
  const r = await fetch('/room/crystal-head.bin')
  if (!r.ok) throw new Error('Missing character geometry')
  const data = await r.arrayBuffer()
  if (data.byteLength !== 53 * 43 * 5 * 4)
    throw new Error('Incomplete character geometry')
  return new Float32Array(data)
}

export function placeCrystal(add: Add, head: Float32Array) {
  function surface(
    s: Surface,
    cols: number,
    rows: number,
    fn: (u: number, v: number, i: number) => Point,
    uvMap?: (u: number, v: number, i: number) => [number, number],
  ) {
    const g = new PlaneGeometry(1, 1, cols, rows)
    const pos = g.getAttribute('position'),
      uv = g.getAttribute('uv')
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i),
        v = 1 - uv.getY(i)
      const [x, y, z] = fn(u, v, i)
      pos.setXYZ(i, x, y, z)
      if (uvMap) uv.setXY(i, ...uvMap(u, v, i))
      else if (s === skin) uv.setXY(i, 0.48 + 0.055 * u, 0.14 + 0.076 * v)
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
      new TubeGeometry(curve, Math.max(2, points.length * 2), r, 8, false),
      s,
      centre,
      0,
      0,
    )
  }
  function shape(s: Surface, sections: Section[], steps = 22, fold = 0) {
    // Interpolate the cross sections to keep the contours smooth around joints.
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
        const crease =
          fold *
          (0.52 * sin(11 * a + z * 2) +
            0.32 * cos(7 * a - z * 7) +
            0.18 * sin(16 * a + z * 9) +
            0.22 * sin(75 * z + 4 * sin(a * 3)))
        let height = y - cos(a) * (r.y + crease)
        if (steps === 56) {
          if (z > 4.165)
            height -=
              Math.max(0, 1 - Math.abs(sin(a)) * 1.52) *
              Math.max(0, -cos(a)) *
              Math.min(0.062, (z - 4.165) * 0.796)
          if (z < 3.72)
            height -=
              0.032 *
              Math.pow(Math.abs(sin(a)), 3) *
              Math.min(1, (3.72 - z) * 5)
        }
        return [x + sin(a) * (r.x + crease), height, z + crease * 0.52]
      },
      s === print
        ? (u, v) => [
            u * 2.38,
            v * Math.abs(sections.at(-1)![0] - sections[0][0]) * 2.6,
          ]
        : undefined,
    )
  }
  // The head turns towards the clear side of the bed, supported by the pillow.
  const turn = 0.63
  surface(
    ['face', 13],
    52,
    42,
    (_u, _v, i) => {
      const z = head[3 * i + 1] - 1.47,
        taper = Math.min(1, Math.max(0, (-z - 0.095) / 0.054))
      const x = head[3 * i] * 0.9 * (1 - 0.39 * taper),
        h = -head[3 * i + 2] * 0.96 - 0.019 * taper
      const t = turn * Math.min(1, Math.max(0, (z + 0.146) * 16))
      return [
        x * cos(t) - h * sin(t),
        0.862 + h * cos(t) + x * sin(t) + z * 0.106,
        4.482 + z * 0.98,
      ]
    },
    (_u, _v, i) => [
      head[53 * 43 * 3 + 2 * i],
      1 - head[53 * 43 * 3 + 2 * i + 1],
    ],
  )

  // Curved, tapered locks resting on the pillow. Texture coordinates follow
  // the direction of strands on the original blonde hair atlas.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 18; j++) {
      const k = j / 17,
        phase = 2.4 * j
      const strand: Surface = [
        'face',
        14,
        [0.82 + 0.22 * k, 0.78 + 0.22 * k, 0.74 + 0.2 * k],
      ]
      surface(
        strand,
        8,
        18,
        (u, v) => {
          const angle = 2 * PI * u
          const f = Math.pow(v, 0.65),
            w = (0.017 + 0.006 * sin(phase) ** 2) * Math.pow(1.001 - v, 0.38)
          const drape = 0.5 + 0.5 * Math.cos(f * PI)
          const x =
            side *
              (0.012 +
                0.085 * sin(Math.min(1, f * 2.4) * PI * 0.5) +
                f * (0.112 * k - 0.037) +
                0.014 * sin(f * 12 + phase * 0.096)) -
            0.033 * drape
          const y =
            0.749 +
            0.113 * drape +
            0.023 * (1 - k) +
            0.005 * sin(13 * f + phase * 0.12) +
            0.007 * sin(f * PI) +
            side * 0.022 * drape
          return [
            x + w * cos(angle),
            y + w * 0.51 * sin(angle),
            4.605 -
              f * (0.285 + 0.058 * k + 0.017 * sin(phase)) +
              0.009 * cos(phase * 0.16),
          ]
        },
        (u, v) => [0.25 + 0.083 * u + 0.016 * sin(phase), 0.82 - 0.51 * v],
      )
    }
  }
  // V neckline, shaped bodice, waist seam and skirt spread on the coverlet.
  shape(skin, [
    [4.176, 0, 0.848, 0.074, 0.05],
    [4.26, 0, 0.834, 0.108, 0.066],
    [4.31, 0, 0.818, 0.079, 0.071],
    [4.36, 0, 0.827, 0.051, 0.056],
    [4.426, 0, 0.836, 0.049, 0.056],
  ])
  shape(
    print,
    [
      [3.455, 0.004, 0.753, 0.204, 0.094],
      [3.478, 0.004, 0.755, 0.206, 0.094],
      [3.63, 0.007, 0.781, 0.204, 0.094],
      [3.749, 0.009, 0.795, 0.182, 0.119],
      [3.867, 0.006, 0.8, 0.176, 0.125],
      [3.947, 0, 0.797, 0.151, 0.116],
      [4.028, 0, 0.789, 0.133, 0.104],
      [4.095, 0, 0.793, 0.135, 0.113],
      [4.17, 0, 0.804, 0.149, 0.128],
      [4.218, 0, 0.807, 0.153, 0.119],
      [4.268, 0, 0.799, 0.165, 0.097],
      [4.305, 0, 0.792, 0.17, 0.073],
      [4.326, 0, 0.79, 0.137, 0.06],
      [4.341, 0, 0.802, 0.07, 0.044],
    ],
    56,
    0.008,
  )
  shape(
    print,
    [
      [4.008, 0, 0.792, 0.137, 0.112],
      [4.021, 0, 0.791, 0.138, 0.111],
      [4.033, 0, 0.791, 0.137, 0.109],
    ],
    48,
    0.002,
  )
  for (const side of [-1, 1])
    line(
      brass,
      [
        [side * 0.018, 0.822, 4.366],
        [side * 0.052, 0.858, 4.332],
        [side * 0.053, 0.872, 4.318],
        [side * 0.048, 0.885, 4.288],
        [side * 0.031, 0.899, 4.259],
        [0, 0.9, 4.24],
      ],
      0.0011,
    )
  bead(brass, [0, 0.901, 4.235], 0.008, 0.002, 0.009)

  // The near arm is extended. The opposite elbow bends in a little.
  for (const side of [-1, 1]) {
    const near = side < 0
    const elbow = near ? -0.262 : 0.225,
      wrist = near ? -0.307 : 0.224
    shape(skin, [
      [4.284, 0.153 * side, 0.788, 0.047, 0.055],
      [4.239, 0.183 * side, 0.761, 0.056, 0.062],
      [4.145, side * 0.213, 0.749, 0.052, 0.06],
      [4.047, elbow, 0.736, 0.041, 0.046],
      [4.006, elbow + 0.008 * side, 0.733, 0.044, 0.046],
      [3.918, wrist * 0.94, 0.729, 0.04, 0.043],
      [3.815, wrist, 0.72, 0.029, 0.027],
      [3.773, wrist, 0.72, 0.026, 0.022],
    ])
    shape(
      print,
      [
        [4.208, side * 0.196, 0.764, 0.06, 0.066],
        [4.22, side * 0.192, 0.767, 0.066, 0.074],
        [4.265, side * 0.165, 0.779, 0.064, 0.075],
        [4.304, side * 0.15, 0.792, 0.052, 0.065],
        [4.32, side * 0.138, 0.8, 0.04, 0.042],
        [4.33, side * 0.127, 0.8, 0.002, 0.002],
      ],
      26,
      0.004,
    )
    shape(skin, [
      [3.81, wrist, 0.717, 0.027, 0.026],
      [3.765, wrist, 0.727, 0.033, 0.023],
      [3.713, wrist, 0.723, 0.041, 0.021],
      [3.685, wrist, 0.719, 0.036, 0.015],
      [3.676, wrist, 0.716, 0.027, 0.009],
    ])
    for (let i = 0; i < 4; i++) {
      const x = wrist + side * (i - 1.5) * 0.018
      const end = 3.613 + [0, -0.009, -0.003, 0.014][i]
      shape(
        skin,
        [
          [3.708, x, 0.72, 0.011, 0.012],
          [3.673, x, 0.722, 0.009, 0.01],
          [(end + 3.673) / 2, x + 0.003 * side, 0.716, 0.009, 0.009],
          [end, x + 0.007 * side, 0.711, 0.007, 0.006],
          [end - 0.005, x + 0.007 * side, 0.71, 0.001, 0.001],
        ],
        10,
      )
    }
    shape(
      skin,
      [
        [3.775, wrist - 0.017 * side, 0.727, 0.012, 0.013],
        [3.737, wrist - 0.041 * side, 0.729, 0.013, 0.012],
        [3.704, wrist - 0.054 * side, 0.714, 0.01, 0.009],
        [3.694, wrist - 0.054 * side, 0.705, 0.002, 0.003],
      ],
      12,
    )
    if (!near)
      shape(brass, [
        [3.807, wrist, 0.717, 0.032, 0.03],
        [3.812, wrist, 0.717, 0.033, 0.03],
        [3.816, wrist, 0.717, 0.032, 0.03],
      ])
    // Legs settle at slightly different angles and the shoes roll outwards.
    const ankle = side * (near ? 0.106 : 0.133),
      knee = 0.081 * side
    shape(skin, [
      [3.664, 0.088 * side, 0.761, 0.071, 0.071],
      [3.535, knee, 0.753, 0.066, 0.064],
      [3.467, knee, 0.754, 0.052, 0.056],
      [3.419, knee, 0.754, 0.05, 0.054],
      [3.359, knee, 0.749, 0.052, 0.061],
      [3.281, ankle * 0.85, 0.736, 0.057, 0.057],
      [3.149, ankle, 0.732, 0.036, 0.038],
      [3.076, ankle, 0.733, 0.031, 0.035],
      [3.034, ankle, 0.746, 0.032, 0.044],
      [3.018, ankle, 0.743, 0.023, 0.028],
    ])
    const roll = near ? -0.55 : 0.38
    function shoePoint(x: number, h: number, z: number): Point {
      return [
        ankle + x * cos(roll) + h * sin(roll),
        0.702 + h * cos(roll) - x * sin(roll),
        z + (near ? 0 : 0.022),
      ]
    }
    function foot(s: Surface, rings: number[][]) {
      surface(s, 24, rings.length - 1, (u, v) => {
        const [h, z, w, d] = rings[Math.round(v * (rings.length - 1))]
        return shoePoint(w * sin(u * 2 * PI), h, z + d * cos(u * 2 * PI))
      })
    }
    foot(skin, [
      [0.008, 3.024, 0.02, 0.024],
      [0.035, 3.035, 0.032, 0.045],
      [0.072, 3.025, 0.032, 0.043],
      [0.112, 3.002, 0.035, 0.034],
      [0.164, 2.974, 0.033, 0.024],
      [0.19, 2.963, 0.028, 0.014],
    ])
    foot(shoe, [
      [-0.019, 3.018, 0.003, 0.005],
      [-0.012, 3.018, 0.031, 0.036],
      [0.012, 3.018, 0.036, 0.047],
      [0.043, 3.016, 0.036, 0.043],
      [0.065, 2.998, 0.035, 0.027],
      [0.106, 2.98, 0.035, 0.02],
      [0.148, 2.969, 0.044, 0.032],
      [0.168, 2.972, 0.045, 0.042],
      [0.193, 2.963, 0.041, 0.035],
      [0.217, 2.95, 0.031, 0.024],
      [0.229, 2.94, 0.012, 0.014],
      [0.231, 2.94, 0.002, 0.002],
    ])
    foot(leather, [
      [-0.009, 2.94, 0.021, 0.002],
      [0.017, 2.937, 0.025, 0.003],
      [0.076, 2.952, 0.03, 0.004],
      [0.169, 2.927, 0.044, 0.005],
      [0.204, 2.922, 0.038, 0.005],
      [0.226, 2.924, 0.015, 0.003],
    ])
    foot(shoe, [
      [-0.009, 2.955, 0.022, 0.019],
      [0.021, 2.955, 0.026, 0.02],
      [0.029, 2.954, 0.02, 0.011],
    ])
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
