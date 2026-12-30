import { likeness as fitHead } from './likeness.ts'
import {
  portrait as buildPortrait,
  markOpening,
  uniform,
  pinna,
  eyelids,
  facePartner,
  blink,
  focus,
} from './moretti.ts'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// The archived rigs use the same joint names and portrait layout.
// Build the CID meshes in the rig's bind space, keeping its joint transforms.
type V = [number, number, number]
type UV = [number, number]
type Ring = [number, number, number, number?, number?]
const pi = Math.PI
const sat = (v: number) => Math.min(1, Math.max(0, v))
const bell = (x: number) => Math.exp(-x * x)
const smooth = (v: number) => sat(v) ** 2 * (3 - 2 * sat(v))
type Sample = (a: number, i: number, y: number) => [number, number, number?]
type Skin = string | ((y: number, x: number) => [string, string, number])
const colour = new T.Color()
export function batch(
  mesh: T.SkinnedMesh<
    T.BufferGeometry,
    T.MeshLambertMaterial | T.MeshPhongMaterial
  >,
) {
  const xyz: number[] = [],
    rgb: number[] = [],
    uv: number[] = [],
    ids: number[] = [],
    weights: number[] = [],
    indices: number[] = []
  const joints = new Map(mesh.skeleton.bones.map((b, i) => [b.name, i]))
  function joint(name: string) {
    const id = joints.get(name)
    if (id === undefined) throw new Error('Missing CID joint ' + name)
    return id
  }
  function point(skin: Skin, p: V, t: UV, col: number, gain = 1) {
    xyz.push(...p)
    uv.push(...t)
    colour.setHex(col).multiplyScalar(gain)
    rgb.push(colour.r, colour.g, colour.b)
    const [a, b, k] =
      typeof skin === 'string' ? ([skin, skin, 0] as const) : skin(p[1], p[0])
    ids.push(joint(a), joint(b), 0, 0)
    weights.push(1 - k, k, 0, 0)
  }
  function grid(
    n: number,
    m: number,
    fn: (a: number, i: number) => void,
    omit?: (column: number, row: number) => boolean,
  ) {
    const start = xyz.length / 3
    for (let i = 0; i < m; i++)
      for (let j = 0; j <= n; j++) {
        fn(((j / n) * 2 - 1) * pi, i)
        if (i && j && !omit?.(j - 1, i - 1)) {
          const k = start + i * (n + 1) + j
          indices.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1)
        }
      }
  }
  function loft(
    bone: Skin,
    rows: Ring[],
    sample: Sample,
    col = 0xffffff,
    n = 32,
    shape = 1,
  ) {
    grid(n, rows.length, (a, i) => {
      const [y, w, d, z = 0, x = 0] = rows[i]
      const [u, v, gain] = sample(a, i, y)
      const f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), shape)
      point(
        bone,
        [x + w * f(Math.sin(a)), y, z - d * f(Math.cos(a))],
        [u, v],
        col,
        gain,
      )
    })
  }
  function detail(
    bone: Skin,
    geom: T.BufferGeometry,
    pos: V,
    tex: UV,
    col: number,
    rot: V = [0, 0, 0],
  ) {
    geom
      .rotateX(rot[0])
      .rotateY(rot[1])
      .rotateZ(rot[2])
      .translate(...pos)
    const start = xyz.length / 3,
      p = geom.attributes.position
    for (let i = 0; i < p.count; i++)
      point(bone, [p.getX(i), p.getY(i), p.getZ(i)], tex, col)
    for (let i = 0; i < (geom.index?.count ?? p.count); i++)
      indices.push(start + (geom.index?.getX(i) ?? i))
    geom.dispose()
  }
  function box(bone: Skin, pos: V, size: V, tex: UV, col: number, rot?: V) {
    detail(
      bone,
      new RoundedBoxGeometry(...size, 1, Math.min(...size) * 0.3),
      pos,
      tex,
      col,
      rot,
    )
  }
  function oval(bone: Skin, pos: V, size: V, tex: UV, col: number, rot?: V) {
    detail(
      bone,
      new T.SphereGeometry(1, 12, 9).scale(...size),
      pos,
      tex,
      col,
      rot,
    )
  }
  function finish() {
    const g = new T.BufferGeometry()
    for (const [key, data, stride] of [
      ['position', xyz, 3],
      ['uv', uv, 2],
      ['color', rgb, 3],
      ['skinWeight', weights, 4],
    ] as const)
      g.setAttribute(key, new T.Float32BufferAttribute(data, stride))
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(ids, 4))
    g.setIndex(indices)
    g.computeVertexNormals()
    mesh.geometry.dispose()
    mesh.geometry = g
    mesh.material.vertexColors = true
    mesh.material.map!.anisotropy = 4
    mesh.material.needsUpdate = true
  }
  return { point, grid, loft, box, oval, finish }
}
export type Parts = ReturnType<typeof batch>

export type Role =
  | 'mark'
  | 'moretti'
  | 'stewart'
  | 'victor'
  | 'singlet'
  | 'checks'
// Start the players' throats on exactly the last ring of the shirt.
// The open singlet dips further and is wider across the collarbones.
function opening(role: Role, a: number): V {
  const front = Math.max(0, Math.cos(a))
  const scoop = role === 'singlet'
  const drop = scoop ? 0.098 * front ** 2 : 0.078 * front ** 6
  return [
    (scoop ? 0.09 : 0.072) * Math.sin(a),
    1.532 - drop,
    -0.067 * Math.cos(a) - 0.54 * drop,
  ]
}

function head({ grid, point, oval }: Parts, role: Role, eye: number) {
  const mark = role === 'mark',
    ken = role === 'stewart',
    older = ken || role === 'victor',
    player = role === 'singlet' || role === 'checks'

  // Height, half-width, front and back profile in mm relative to the eyes.
  // Last two columns align the jaw, mouth, nose, eyes and hairline of each portrait.
  const rows = [
    [-114, 4, 52, -43, 0.831, 0.94],
    [-112, 14, 79, -38, 0.833, 0.974],
    [-107, 30, 86, -24, 0.825, 0.965],
    [-101, 45, 90, 3, 0.803, 0.925],
    [-91, 57, 91, 32, 0.761, 0.865],
    [-79, 64, 88, 50, 0.714, 0.805],
    [-70, 66, 90, 63, 0.669, 0.754],
    [-65, 67, 92, 68, 0.651, 0.732],
    [-59, 68, 90, 75, 0.634, 0.708],
    [-51, 69, 88, 80, 0.601, 0.667],
    [-46, 70, 87, 84, 0.582, 0.648],
    [-41, 71, 86, 88, 0.565, 0.625],
    [-37, 72, 86, 90, 0.546, 0.605],
    [-32, 73, 86, 93, 0.527, 0.584],
    [-25, 74, 87, 95, 0.502, 0.556],
    [-16, 76, 88, 98, 0.469, 0.511],
    [-8, 76, 87, 100, 0.438, 0.473],
    [0, 75, 85, 102, 0.408, 0.437],
    [7, 75, 87, 103, 0.38, 0.41],
    [14, 75, 91, 104, 0.355, 0.382],
    [21, 74, 92, 104, 0.326, 0.351],
    [33, 75, 90, 103, 0.278, 0.302],
    [48, 77, 86, 100, 0.218, 0.23],
    [63, 78, 80, 96, 0.159, 0.164],
    [78, 74, 68, 86, 0.106, 0.105],
    [91, 65, 54, 75, 0.068, 0.07],
    [101, 51, 37, 59, 0.043, 0.046],
    [109, 33, 20, 43, 0.027, 0.03],
    [113, 13, 2, 25, 0.018, 0.018],
    [114, 0, -12, 12, 0.01, 0.01],
  ]
  const scale = ken ? 1.09 : role === 'victor' ? 0.99 : mark ? 1.087 : 1.033
  // Carry the portrait down to the same opening as the shirt. The bottom
  // row stays on the chest even when the head turns during the fight.
  const neck = player ? 12 : 0
  if (player)
    rows.splice(
      0,
      5,
      [-120, 52, 53, 63, 0.872, 0],
      [-113, 54, 67, 65, 0.835, 0],
      [-107, 56, 83, 66, 0.814, 0],
      [-101, 58, 89, 67, 0.794, 0],
      [-91, 60, 91, 68, 0.761, 0],
    )
  grid(80, rows.length + neck, (a, index) => {
    const i = Math.max(0, index - neck)
    const [h, w, f, b, joey, m] = rows[i]
    const c = Math.cos(a),
      side = Math.abs(a),
      x = w * Math.sin(a),
      front = sat(c * 3)
    const mid = (b - f) / 2
    let z = mid - ((c > 0 ? Math.pow(c, 0.79) : c) * (b + f)) / 2
    const nose =
      bell(x / (8 + 4 * bell((h + 36) / 12))) *
      (13 * bell((h + 34) / 12) + 9 * bell((h + 19) / 22))
    const nostril = 6 * bell((Math.abs(x) - 12) / 6) * bell((h + 40) / 6)
    const socket = 6 * bell((Math.abs(x) - 31) / 17) * bell(h / 10)
    const cheek = 5 * bell((Math.abs(x) - 42) / 23) * bell((h + 22) / 18)
    const mouth = 4 * bell(x / 26) * bell((h + 66) / 7)
    z += front * (socket - cheek - nose - nostril - mouth)
    // Tuck the rear jaw under the ears and round the chin away from the neck.
    const jaw =
      (player ? 18 : 22) * smooth((-h - 54) / 50) * smooth((side - 0.42) / 1.32)
    const u =
      (role === 'singlet' ? 0.519 : 0.502) +
      Math.sign(a) *
        ((player ? 0.215 : ken ? 0.18 : 0.184) * Math.min(side, 0.82) +
          0.016 * sat((side - 0.82) / 0.6))
    const v =
      (mark
        ? m
        : player
          ? joey - 0.016
          : role === 'victor'
            ? joey + 0.02
            : joey) -
      0.067 * smooth((-h - 58) / 48) * smooth((side - 0.5) / 0.7)
    const under = smooth((-h - 75) / 33)
    // The photographed ear belongs on the separate ear rim. Keep the jaw clean.
    const profile = smooth((side - 0.91) / 0.23)
    const middle = 0.49 - h * 0.0021
    const tex: UV = [
      u - (player ? 0.054 * Math.sign(a) * smooth((side - 0.94) / 0.66) : 0),
      v * (1 - profile) + middle * profile,
    ]
    const rear = smooth((side - 1.02) / 0.76)
    const lift = (player ? 13 : 18) * rear * smooth((-h - 15) / 51)
    const hair = smooth((h - 52) / 48)
    const tuck = smooth((h - 6) / 50) * smooth((side - 0.4) / 0.6)
    const underside = 5 * bell((h + 90) / 17) * smooth((side - 0.33) / 1.4)
    if (h > 62 && side > 0.86) tex[1] = 0.066
    const temple =
      (older ? 0.38 : 1) *
      smooth((h + 17) / 24) *
      smooth((side - 1) / 0.21) *
      smooth((1.47 - side) / 0.13)
    const checks = role === 'checks'
    const arch = bell((Math.abs(x) - 43) / 19) * bell((h + 27) / 16)
    const hollow = bell((Math.abs(x) - 49) / 15) * bell((h + 52) / 18)
    const masseter = bell((Math.abs(x) - 50) / 18) * bell((h + 79) / 19)
    const brow = bell((Math.abs(x) - 29) / 19) * bell((h - 15) / 11)
    const xx =
      x * 0.001 * scale * (1 - 0.102 * tuck + (ken ? 0.06 : 0) * under) +
      Math.sign(a) *
        front *
        0.001 *
        (3 * arch - 3 * hollow + (checks ? 3 : -1) * masseter)
    const yy =
      eye + (h + jaw + lift - underside + (player ? 4 * under : 0)) * 0.001
    const zz =
      (z +
        (player ? 2 : 6) * under -
        front * (3.4 * arch - 3.1 * hollow + 2.3 * brow)) *
        0.001 *
        (1 - 0.16 * tuck) -
      0.014
    if (player) {
      const [ox, oy, oz] = opening(role, a)
      const k = Math.min(1, index / neck)
      const angle = smooth((side - 0.45) / 1.23)
      const base = 1 - k
      const cord = bell((side - 0.46 - 0.92 * k) / 0.19)
      const flare = bell((k - 0.14) / 0.12) * bell((side - 0.93) / 0.51)
      const tendon =
        0.004 * cord + 0.003 * bell(a / 0.25) * bell((k - 0.63) / 0.1)
      const width = (checks ? 0.053 : 0.049) + tendon
      const depth = 0.051 + tendon
      const weight = smooth((k - 0.43) / 0.57)
      const t = 1 - (1 - k) ** 3
      const px = ox * (1 - t) + width * Math.sin(a) * t
      const pz = oz * (1 - t) - depth * c * t
      const nx = px + (xx - px) * weight,
        nz = pz + (zz - pz) * weight
      const sideUV = smooth((side - 0.8) / 0.86)
      const region = smooth((side - 0.77) / 0.45)
      const u =
        0.506 +
        Math.sign(a) *
          (0.177 +
            0.105 * smooth((side - 0.8) / 0.85) +
            0.065 * smooth((side - 1.65) / 1.31))
      const v = 0.554 - h * 0.00245 + 0.073 * sideUV
      const column = tex[0] + (u - tex[0]) * region
      const scan = tex[1] + (v - tex[1]) * region
      const back = smooth((-c + 0.21) / 0.91)
      const rearCurve = (0.074 + 0.00022 * h) * back
      const depthCorrection =
        smooth((-h - 38) / 33) * Math.max(0, rearCurve - zz) * k ** 3 * back
      const shade =
        1 - 0.23 * under - 0.075 * rear - 0.19 * bell((h + 113) / 14) * front
      point(
        () => ['chest', 'head', smooth((k - 0.19) / 0.81)],
        [nx, oy + (yy - oy) * k, nz + depthCorrection],
        [
          column + Math.sign(a) * (0.065 * base * Math.sin(side)),
          scan + (0.141 - 0.063 * region) * base,
        ],
        0xffffff,
        shade *
          (1 - 0.36 * hair) *
          (1 - 0.55 * temple) *
          (1 -
            0.3 * base ** 8 +
            0.15 * cord * base +
            0.07 * flare +
            0.39 * base * (1 - angle)),
      )
      return
    }
    point(
      'head',
      [xx, yy, zz],
      tex,
      0xffffff,
      (1 - 0.43 * under - 0.21 * rear) *
        (1 - (older ? 0.3 : 0.66) * hair) *
        (1 - 0.91 * temple),
    )
  })
  for (const s of [-1, 1]) {
    grid(24, 16, (a, i) => {
      const ear = pinna(a, i / 15)
      point(
        'head',
        [
          s * ((player ? 75 : 73) * scale + ear.out) * 0.001,
          eye + ear.y * 0.001,
          (ear.z - (player ? 3 : 14)) * 0.001,
        ],
        [
          (ken ? 0.209 : 0.196) - 0.026 * ear.d,
          (mark ? 0.646 : 0.58) - (mark ? 0.259 : 0.215) * (0.5 + 0.5 * ear.h),
        ],
        0xfff1ea,
        ear.gain,
      )
    })
  }
  // Crown follows the curve of the skull down to the nape.
  grid(144, 21, (a, i) => {
    const t = i / 20,
      c = Math.cos(a),
      front = sat(c)
    const line =
      (older ? 105 : player ? 49 : mark ? 78 : 65) *
        smooth((front - 0.14) / 0.85) +
      9 +
      2 * Math.sin(5 * a) +
      1.1 * Math.cos(11 * a) +
      0.5 * Math.sin(a * 18) -
      (ken ? 56 : role === 'checks' ? 56 : 70) * smooth((-c + 0.035) / 0.65) +
      2.1 * Math.sin(a * 37)
    const ang = Math.asin((line - 12) / 118) * (1 - t) + (t * pi) / 2
    const w =
      (player ? (role === 'checks' ? 91 : 96) : ken ? 90 : mark ? 91 : 89) *
      Math.cos(ang) *
      (1 + 0.012 * Math.sin(35 * a + t * 17))
    const d =
      (mark ? 109 : older ? 110 : 112) *
      Math.cos(ang) *
      (1 + 0.023 * Math.sin(22 * a + 4 * t))
    const u = older
      ? 0.181 + 0.091 * Math.sin(a * 1.8 + t * 0.66)
      : player
        ? 0.48 + 0.42 * Math.sin(a + 0.29 * t + 0.04 * Math.sin(3 * a + 2 * t))
        : 0.483 + 0.416 * Math.sin(a + (mark ? 0.05 : 0.25) * t)
    const v = older
      ? 0.084 + 0.074 * Math.cos(6 * a + 3 * t)
      : player
        ? 0.029 + 0.104 * (1 - t) + 0.009 * Math.sin(7 * a + 4 * t)
        : 0.012 + (mark ? 0.046 : 0.12) * (1 - t)
    // Raise the waves out of a single hairline. Fade the displacement into
    // the crown pole so the locks stay joined when seen from above.
    const wave = player
      ? (0.55 *
          Math.cos(
            (role === 'checks' ? 13 : 17) * a + 3 * Math.sin(9 * t + a * 4),
          ) +
          0.3 * Math.cos(29 * a - 20 * t) +
          0.15 * Math.sin(41 * a + 13 * t)) *
        Math.sin(pi * t) ** 0.6
      : 0
    const volume = player
      ? 1 +
        0.032 * wave +
        0.042 * Math.sin(pi * t) -
        0.07 * Math.exp(-(((t - 0.04) / 0.14) ** 2)) * smooth(-c)
      : 1
    const z =
      -0.004 -
      d * c * 0.001 * volume +
      (player ? 0.021 * smooth(-c) * Math.sin(pi * t) : 0)
    point(
      'head',
      [
        w * Math.sin(a) * 0.001 * volume * (i ? 1 : 0.963),
        eye +
          0.012 +
          0.005 * wave +
          (player
            ? role === 'checks'
              ? 0.122
              : 0.135
            : mark
              ? 0.116
              : 0.111) *
            Math.sin(ang) +
          0.0005 * Math.sin(a * 21 + t * 5) * (1 - t) ** 4,
        z * (i ? 1 : 0.978),
      ],
      [u, v],
      ken ? 0xc4dcf2 : older ? 0x94a5b4 : mark ? 0x928b88 : 0xfaf4ee,
      0.91 +
        0.24 * wave +
        0.14 * Math.cos(a * 43 + t * 13) +
        0.18 * Math.sin(a * 39 + t * 7),
    )
  })
  if (mark) ponytail({ grid, point, oval }, eye)
}

function principal(parts: Parts, eye: number, role: Role) {
  const subject = role === 'mark' || role === 'stewart' ? role : 'victor'
  buildPortrait(
    parts,
    eye,
    fitHead(subject),
    subject === 'stewart' ? 80 : subject === 'mark' ? 75 : 72,
    subject === 'mark',
  )
  if (subject === 'mark') ponytail(parts, eye)
  if (subject === 'stewart') {
    // Short overlapping locks swept behind the ears and over the nape.
    // Share the face atlas and draw call. Keep the eyelid indices intact.
    for (const sign of [-1, 1])
      for (let i = 0; i < 12; i++) {
        const row = i % 4,
          band = Math.floor(i / 4)
        parts.grid(8, 8, (a, j) => {
          const t = j / 7
          const angle =
            1.3 + row * 0.31 + band * 0.36 + t * 0.56 + 0.07 * Math.sin(i * 4)
          const r = Math.sin(pi * t) ** 0.6
          const w = 0.076 + r * (0.005 + 0.006 * Math.cos(a)) - 0.005 * t
          const y =
            eye +
            0.049 -
            band * 0.023 -
            t * (0.042 + 0.012 * band) +
            0.006 * r * Math.sin(a)
          parts.point(
            'head',
            [sign * w * Math.sin(angle), y, -w * 1.17 * Math.cos(angle)],
            [
              0.5 + sign * (0.102 + 0.018 * Math.cos(a) + t * 0.049),
              0.026 + 0.071 * t + 0.007 * row,
            ],
            0xeee2d6,
            1.06 + 0.21 * Math.cos(5 * i) + 0.08 * Math.sin(a * 3),
          )
        })
      }
  }
}

function ponytail(
  { grid, point, oval }: Pick<Parts, 'grid' | 'point' | 'oval'>,
  eye: number,
) {
  // Loosely gathered below the tie. The tip follows the chest partway so
  // the tail does not sweep through his shoulder when he looks around.
  grid(48, 32, (a, i) => {
    const t = i / 31
    const tie = bell((t - 0.7) / 0.1)
    const locks = Math.sin(13 * a + 4 * t) + 0.55 * Math.sin(19 * a - 3 * t)
    const radius =
      (0.034 - 0.017 * tie) * Math.sin(pi * t) ** 0.57 * (1 + 0.088 * locks)
    point(
      () => ['chest', 'head', 0.44 + 0.56 * smooth(t / 0.72)],
      [
        radius * Math.sin(a) - 0.012 * (1 - t) ** 2,
        eye - 0.271 + 0.291 * t + 0.014 * locks * (1 - t) ** 4,
        0.157 -
          0.079 * smooth((t - 0.21) / 0.71) -
          radius * Math.cos(a) +
          0.008 * Math.sin(3 * pi * t),
      ],
      [0.026 + 0.084 * (Math.sin(a) + 1), 0.3 - t * 0.196],
      0xe0d5c8,
      0.73 + 0.12 * locks,
    )
  })
  oval(
    'head',
    [0, eye - 0.067, 0.108],
    [0.023, 0.011, 0.024],
    [0.5, 0.055],
    0x574e45,
  )
}

// Sample clean cloth and leather regions for seams and accessories.
const hide: UV = [0.237, 0.687],
  metal: UV = [0.76, 0.32]
const still =
  (tex: UV): Sample =>
  () =>
    tex
const leather = 0x29252a,
  flesh = 0xc09076
const fabric = {
  singlet: 0x353138,
  checks: 0xb34935,
  stewart: 0xc4d4ed,
  victor: 0x292a32,
  mark: 0x28282d,
  moretti: 0xabbdd6,
}
export function upper(
  { loft, box, oval, grid, point }: Parts,
  role: Role,
  eye: number,
  fitted: boolean,
) {
  const mark = role === 'mark'
  const player = role === 'singlet' || role === 'checks'
  const custom = fitted && role !== 'moretti'
  const dy = mark ? 0.033 : 0,
    w = mark ? 1.082 : role === 'stewart' ? 1.055 : 0.98
  const shirt: UV = [0.2, 0.213]
  const tint = fabric[role]
  const chest: Skin = (y) => ['hips', 'chest', smooth((y - 1) / 0.25)]

  // The neck has a forward throat, two diagonal tendons and a longer
  // nape. Transfer the turn progressively from the collar to the skull.
  const girth = role === 'stewart' ? 1.14 : mark ? 1.07 : 1
  if (!fitted && !player)
    grid(44, 19, (a, i) => {
      const k = i / 18,
        f = Math.cos(a),
        side = Math.abs(a)
      const tendon = bell((side - 0.39 - 0.94 * k) / 0.21)
      const y = eye - 0.182 + 0.159 * k
      const notch = bell(a / 0.22) * bell((k - 0.23) / 0.135)
      const throat = bell(a / 0.27) * bell((k - 0.47) / 0.083)
      const muscle = 0.0045 * tendon + 0.0038 * throat - 0.004 * notch
      const r = (0.054 + 0.046 * (1 - k) ** 4 + 0.011 * k * k) * girth + muscle
      const d = (0.06 + 0.032 * (1 - k) ** 3 + 0.004 * k) * girth + muscle
      const shade =
        0.72 -
        0.3 * smooth((k - 0.18) / 0.49) -
        0.14 * notch -
        0.12 * bell((side - 0.64 - 0.94 * k) / 0.17) +
        0.08 * tendon
      point(
        () => ['chest', 'head', smooth((k - 0.29) / 0.67)],
        [r * Math.sin(a), y, -d * f - 0.008 + 0.011 * (1 - k)],
        [0.49 + 0.11 * Math.sin(a), 1.066 + 0.097 * (1 - k)],
        0xfff7f4,
        shade,
      )
    })
  const rows: Ring[] = [
    [0.957, 0.15, 0.105],
    [0.99, 0.167, 0.119],
    [1.004, 0.174, 0.121],
    [1.015, 0.179, 0.128],
    [1.03, 0.177, 0.125],
    [1.04, 0.182, 0.129],
    [1.055, 0.178, 0.127],
    [1.099, 0.174, 0.123],
    [1.16, 0.17, 0.121],
    [1.251, 0.178, 0.129],
    [1.333, 0.194, 0.135, -0.003],
    [1.39, 0.199, 0.137, -0.005],
    [1.449, 0.212, 0.118],
    [1.481, 0.221, 0.105],
    [1.505, 0.209, 0.092],
    [1.522, 0.152, 0.088],
    [1.542, 0.094, 0.078],
    [1.549, 0.061, 0.064],
  ]
  const base = mark ? 1.411 : 1.45
  const depth = mark ? 1.09 : role === 'stewart' ? 1.075 : 1
  // Interpolate close cross sections for the diagonal folds at the armpit and tuck.
  const count = rows.length * 4 - 3
  const panel = (a: number, i: number, back = false) => {
    const k = Math.min(rows.length - 2, Math.floor(i / 4)),
      t = i / 4 - k
    const at = (j: number) =>
      (rows[k][j] ?? 0) * (1 - t) + (rows[k + 1][j] ?? 0) * t
    const y = at(0),
      c = Math.cos(a),
      f = Math.sin(a),
      r = Math.abs(f)
    const ripple =
      Math.sin(63 * y + f * 3) * 0.0026 +
      Math.cos(100 * y - 8 * r) * 0.0028 +
      Math.sin(231 * y + 6 * f) * 0.0018
    const tuck = bell((y - 1.065) / 0.083) * ripple
    const fold =
      bell((y - 1.28 - 0.17 * (r - 0.6)) / 0.125) *
      r *
      (Math.cos(y * 90 - r * 11) * 0.004 + Math.sin(61 * y + r * 6) * 0.003)
    const crease =
      tuck + fold + 0.0033 * Math.sin(17 * a + 6 * y) * bell((y - 1.17) / 0.12)
    const build =
      role === 'stewart'
        ? 0.057
        : role === 'checks'
          ? 0.023
          : role === 'victor'
            ? 0.018
            : 0
    const gut = build * bell((y - 1.21) / 0.19)
    const armhole =
      role === 'singlet'
        ? smooth((y - 1.246) / 0.15) * smooth((1.55 - y) / 0.052)
        : 0
    const x =
      f *
      (at(1) * w +
        (1 - armhole) * crease +
        0.54 * gut -
        0.051 * armhole * smooth((r - 0.5) / 0.5))
    const z =
      at(3) -
      Math.sign(c) *
        Math.pow(Math.abs(c), 0.78) *
        (depth * at(2) + crease + gut)
    const g =
      1 -
      0.28 * bell((r - 0.88) / 0.13) * bell((y - 1.37) / 0.09) -
      0.28 * bell((y - 1.01) / 0.024) +
      crease * 29 -
      0.19 * bell((y - 1.495) / 0.051) * bell(r / 0.44) -
      0.11 * bell((y - 1.24) / 0.065)
    if (custom) {
      // Front and rear are separate views. Turn the seam into the
      // armpit and ease the neck opening under the skinned throat.
      const shoulder = smooth((y - 1.435) / 0.09) * smooth((r - 0.42) / 0.48)
      const drop =
        role === 'stewart'
          ? 0.016 *
            smooth((Math.abs(x) - 0.117) / 0.108) *
            smooth((y - 1.433) / 0.075)
          : 0
      const yy =
        y +
        dy * sat((y - 1.2) / 0.28) -
        0.014 * shoulder -
        drop -
        (mark
          ? 0.014 *
            smooth((Math.abs(x) - 0.132) / 0.088) *
            smooth((y - 1.4) / 0.1)
          : 0)
      const width = role === 'victor' ? 376 : mark ? 400 : 448
      const u = back ? 521 - 305 * x : 180 + width * x
      const v = Math.max(
        (back ? 55 : mark ? 57 : role === 'victor' ? 47 : 50) + 53 * r ** 3,
        38 + 260 * sat((1.545 - y) / 0.57),
      )
      // Follow the photographed collar with the front panel itself. Roll
      // it out at the edge of the opening and recess the exposed chest.
      const line =
        (role === 'victor' ? 0.082 : mark ? 0.068 : 0.057) *
        smooth((y - 1.338) / 0.172)
      const fold = back
        ? 0
        : bell((Math.abs(x) - line - 0.016) / 0.021) *
          smooth((y - 1.351) / 0.092)
      const notch = back
        ? 0
        : smooth((line + 0.014 - Math.abs(x)) / 0.039) *
          smooth((y - 1.365) / 0.142)
      const under = back ? 0 : smooth((y - 1.408) / 0.132) * bell(x / 0.089)
      // Round the neckline into the base of Ken's throat. The deepest
      // shadow sits below his jaw and falls away across the open collar.
      const hollow =
        role === 'stewart' && !back
          ? smooth((y - 1.396) / 0.129) * bell(x / 0.075)
          : 0
      const zip =
        role === 'victor' ? bell(x / 0.007) * smooth((1.363 - y) / 0.04) : 0
      const seam =
        bell((Math.abs(x) - 0.152) / 0.006) * bell((y - 1.417) / 0.093)
      const pucker =
        0.0035 * Math.sin(101 * y - 82 * r) * bell((y - 1.42) / 0.09) * r
      const pos: V = [
        x,
        yy,
        z -
          c *
            (pucker +
              0.003 * zip +
              0.012 * fold -
              0.018 * notch -
              0.008 * hollow),
      ]
      if (mark) {
        const edge = markOpening(a)
        const turn = smooth((y - 1.42) / 0.129)
        pos[1] += (edge[1] - 1.582 + 0.014 * shoulder) * turn
        const k = sat((y - 1.39) / 0.159)
        const panelDepth =
          -0.151 * c * (1 - k) + edge[2] * k - 0.012 * Math.sin(k * pi)
        pos[2] += (edge[2] - pos[2]) * turn ** 8
        pos[2] +=
          (panelDepth - pos[2]) * smooth((c - 0.3) / 0.58) * smooth(k / 0.38)
        pos[0] += (edge[0] - pos[0]) * smooth((y - 1.542) / 0.007)
      }
      point(
        chest,
        pos,
        [
          u / 944,
          (672 +
            (mark && !back
              ? v + 29 * bell(x / 0.065) * smooth((y - 1.412) / 0.115)
              : v)) /
            512,
        ],
        role === 'stewart' ? 0xe5edff : 0xffffff,
        g *
          (1 - 0.16 * seam + 20 * pucker - 0.21 * shoulder + 0.044 * fold) *
          (1 - (mark ? 0.33 : 0.36) * under) *
          (1 - 0.64 * hollow),
      )
      return
    }
    if (fitted) {
      // Dip the neckline to the first button, lower the shoulder seam
      // and project each panel independently to avoid a mirrored back.
      const shoulder = smooth((y - 1.435) / 0.09) * smooth((r - 0.42) / 0.48)
      const notch = sat(1 - Math.abs(x) / 0.068) * sat(c * 2)
      const yy = Math.min(y - 0.009 * shoulder, 1.549 - 0.15 * notch ** 0.85)
      const u = c > 0 ? 182 + 397 * x : 536 + 320 * x
      const v =
        c > 0
          ? Math.max(110, 297 - (yy - 1) * 438)
          : Math.max(77, 257 - (yy - 1) * 388)
      const seam =
        bell((Math.abs(x) - 0.153) / 0.005) * bell((yy - 1.407) / 0.088)
      const tension =
        0.0052 *
        Math.sin(79 * yy + 107 * Math.abs(x) + 6 * x) *
        bell((yy - 1.436) / 0.07) *
        bell((Math.abs(x) - 0.135) / 0.053)
      point(
        chest,
        [x, yy, z + 0.014 * notch * smooth((y - 1.413) / 0.055) + tension],
        [u / 944, (672 + Math.max(50, v)) / 512],
        0xd3daf0,
        g *
          (0.98 -
            0.22 * seam +
            21 * tension -
            0.21 * shoulder -
            0.23 * bell((y - 1.51) / 0.045) -
            0.53 *
              bell((y - 1.47) / 0.048) *
              bell((Math.abs(x) - 0.074) / 0.047)),
      )
      return
    }
    if (player && y >= 1.39) {
      const [px, py, pz] = opening(role, a)
      const t = (y - 1.39) / 0.159
      const rise = t ** 3
      point(
        chest,
        [
          x +
            rise * (px - (0.061 * w + crease + 0.54 * gut) * f) -
            0.032 * bell((r - 1) / 0.21) * Math.sin(t * pi) * f,
          1.39 + (py - 1.39) * t - 0.013 * Math.sin(t * pi) * r ** 4,
          (1 - t) *
            (-0.005 -
              (0.137 + crease + gut) * Math.sign(c) * Math.abs(c) ** 0.78) +
            t * pz -
            0.014 * Math.sin(t * pi) * c,
        ],
        [
          0.5 + 0.44 * f,
          (0.07 + 1.5 * (1.55 - y)) * (role === 'checks' ? 0.58 : 1),
        ],
        tint,
        g * (1 - 0.28 * t ** 22),
      )
      return
    }
    point(
      chest,
      [x, y + dy * sat((y - 1.2) / 0.28), z],
      [
        0.5 + 0.44 * f,
        (0.07 + 1.5 * (1.55 - y)) * (role === 'checks' ? 0.58 : 1),
      ],
      tint,
      g,
    )
  }
  if (custom) {
    grid(mark ? 56 : 48, count, (a, i) => panel(a / 2, i))
    grid(mark ? 56 : 32, count, (a, i) => panel(pi + a / 2, i, true))
  } else grid(fitted ? 64 : 80, count, panel)
  // Smooth V between the two collar leaves, following the chest profile.
  const inset: Ring[] = mark
    ? [
        [1.448, 0.001, 0.149],
        [1.46, 0.012, 0.15],
        [1.494, 0.034, 0.139],
        [1.51, 0.037, 0.136],
        [1.552, 0.052, 0.113],
        [1.581, 0.052, 0.093],
        [1.584, 0.048, 0.082],
      ]
    : [
        [1.44, 0.001, 0.136],
        [1.471, 0.029, 0.122],
        [1.52, 0.063, 0.099],
        [1.55, 0.061, 0.082],
        [1.553, 0.054, 0.078],
      ]
  if (!fitted && !player)
    grid(12, inset.length, (a, i) => {
      const [y, r, d] = inset[i]
      const f = a / pi
      const t = sat((y - inset[0][0]) / (inset.at(-1)![0] - inset[0][0]))
      const width = 0.08 + 0.18 * t
      const tendon = bell((Math.abs(f) - 0.47 - 0.21 * t) / 0.23)
      point(
        () => ['chest', 'head', 0.17 * t * t],
        [f * r, y, -d + f * f * r * 0.12 - 0.003 * tendon],
        [0.5 + f * width, 1.024 + 0.205 * (1 - t)],
        0xeee4de,
        (1 - 0.44 * Math.abs(f) ** 4) *
          (0.76 + 0.115 * tendon) *
          (1 -
            0.22 * bell((t - 0.68) / 0.14) -
            0.33 * smooth((t - 0.71) / 0.28)),
      )
    })
  if (custom) {
    const ken = role === 'stewart',
      jacket = role === 'victor'
    if (jacket) {
      // Centre zip and pull. Both ride the chest as he folds over the fence.
      loft(
        chest,
        [
          [1.029, 0.004, 0.004, -0.139],
          [1.18, 0.004, 0.003, -0.141],
          [1.26, 0.004, 0.003, -0.149],
          [1.345, 0.004, 0.003, -0.153],
        ],
        still(shirt),
        0x514d48,
        8,
      )
      box('chest', [0, 1.332, -0.155], [0.008, 0.028, 0.004], metal, 0x92846b)
    } else if (ken) {
      // The breast pocket is stitched into the left front panel.
      grid(14, 4, (a, i) => {
        const u = a / pi,
          x = 0.094 + 0.043 * u,
          y = 1.323 + 0.003 * i - 0.004 * u
        point(
          'chest',
          [x, y, -0.17 + 0.041 * (x / 0.14) ** 2],
          [0.3, 0.35],
          tint,
          i === 0 ? 0.63 : 0.96,
        )
      })
    }
  }
  if (!fitted && role !== 'singlet')
    grid(42, 5, (a, i) => {
      const phi = a * 0.855 + pi,
        opening = Math.abs(a) / pi
      const r =
        (player ? 0.074 - 0.0025 * i : 0.083 - 0.003 * i) *
        (role === 'stewart' ? 1.09 : 1)
      point(
        'chest',
        [
          r * Math.sin(phi),
          1.515 + dy + 0.0095 * i - 0.021 * opening ** 6 - (player ? 0.013 : 0),
          -(r + 0.012) * Math.cos(phi),
        ],
        player ? [0.24 + 0.19 * Math.sin(phi), 0.19 + i * 0.022] : shirt,
        tint,
        i === 4 ? 0.83 : 0.72,
      )
    })
  for (const side of [-1, 1]) {
    if (mark && fitted) {
      // Roll the turned edge over the open shirt, from the first
      // button to the nape. Both skins of the fold are on the chest.
      const collar = [
        [0.068, 1.469, 0.127, 0.104, 1.443, 0.132],
        [0.06, 1.483, 0.144, 0.114, 1.445, 0.145],
        [0.055, 1.512, 0.129, 0.112, 1.485, 0.125],
        [0.056, 1.531, 0.099, 0.104, 1.508, 0.104],
        [0.054, 1.556, 0.068, 0.096, 1.525, 0.088],
        [0.06, 1.568, 0.038, 0.093, 1.54, 0.065],
        [0.061, 1.577, 0.01, 0.087, 1.548, 0.021],
        [0.056, 1.581, -0.027, 0.085, 1.549, -0.033],
        [0.041, 1.582, -0.055, 0.065, 1.551, -0.065],
        [0.023, 1.582, -0.067, 0.035, 1.551, -0.084],
        [0, 1.582, -0.07, 0, 1.551, -0.09],
      ]
      grid(14, collar.length, (a, i) => {
        const t = Math.min(1, ((1 - Math.abs(a) / pi) * 7) / 6),
          [u, y, z, v, h, d] = collar[i]
        const x = u + t * (v - u),
          py = y + t * (h - y)
        const curl = 0.004 * Math.sin(t * pi)
        const depth = a > 0 ? 0.003 + 0.024 * t ** 2 : 0
        point(
          'chest',
          [
            side * (x + (i > 5 ? (-depth * x) / 0.1 : 0)),
            py - depth * 0.35,
            -z - t * (d - z) - curl + depth * (i > 6 ? -1 : 1),
          ],
          [(105 + side * 14 * t) / 944, (795 + i * 3) / 512],
          0xf0f0fc,
          a > 0 ? 0.46 : 0.92 + 0.24 * Math.sin(t * pi) - 0.3 * t ** 9,
        )
      })
    }
    if (role === 'checks') {
      // Fold each leaf out from the neckband. Keep the checked weave on
      // a continuous UV chart over the fold and back along the underside.
      const rows = [
        [0.01, 1.444, 0.12, 0.015, 1.442, 0.118],
        [0.02, 1.456, 0.12, 0.028, 1.448, 0.117],
        [0.035, 1.476, 0.109, 0.046, 1.46, 0.114],
        [0.045, 1.495, 0.095, 0.105, 1.448, 0.108],
        [0.052, 1.515, 0.078, 0.096, 1.474, 0.096],
        [0.058, 1.532, 0.061, 0.089, 1.496, 0.081],
        [0.064, 1.541, 0.04, 0.082, 1.513, 0.056],
        [0.066, 1.543, 0.013, 0.078, 1.522, 0.022],
        [0.065, 1.542, -0.013, 0.074, 1.52, -0.02],
      ]
      grid(18, rows.length, (a, i) => {
        const t = Math.min(1, (1 - Math.abs(a) / pi) * 1.125),
          [u, y, z, v, h, d] = rows[i]
        const x = u + t * (v - u),
          py = y + t * (h - y)
        const curve = 0.003 * Math.sin(t * pi)
        point(
          'chest',
          [
            side * x,
            py,
            -z - t * (d - z) - curve + (a > 0 ? 0.034 * t ** 2 + 0.006 : 0),
          ],
          [0.5 + side * x * 1.84, 0.05 + (1.55 - py) * 1.24],
          tint,
          a > 0 ? 0.45 : 0.82 + 0.25 * Math.sin(t * pi) - 0.23 * t ** 9,
        )
      })
    }
    const leaf: V[] = [
      [0.043, 1.552, -0.087],
      [0.102, 1.534, -0.094],
      [0.113, 1.451, -0.124],
      [0.041, 1.478, -0.135],
      [0.043, 1.552, -0.087],
    ]
    if (!fitted && !player)
      grid(1, leaf.length, (a, i) => {
        const [x, y, z] = leaf[i]
        const inner = a < 0
        point(
          'chest',
          [
            side * (inner ? 0.07 : x),
            dy + (inner ? 1.51 : y),
            depth * (inner ? -0.116 : z),
          ],
          shirt,
          tint,
          inner ? 1.09 : 0.82,
        )
      })
    if (!fitted && !player)
      grid(1, leaf.length, (a, i) => {
        const [x, y, z] = leaf[i]
        point(
          'chest',
          [side * x, y + dy, depth * z + (a < 0 ? 0.008 : 0)],
          shirt,
          tint,
          a < 0 ? 0.31 : 0.7,
        )
      })
    if (!fitted && !player)
      grid(1, inset.length, (a, i) => {
        const [y, r, d] = inset[i]
        point(
          'chest',
          [
            side * (r + (a < 0 ? 0 : 0.012)),
            y,
            -d + r * 0.11 - (a < 0 ? 0.002 : 0.001),
          ],
          shirt,
          tint,
          a < 0 ? 0.52 : 1,
        )
      })
    if (role === 'moretti') {
      if (!fitted) {
        box(
          'chest',
          [0.154 * side, 1.523, -0.011],
          [0.116, 0.013, 0.059],
          shirt,
          0x323849,
          [0, 0, -0.17 * side],
        )
        oval(
          'chest',
          [0.108 * side, 1.538, -0.01],
          [0.007, 0.003, 0.007],
          metal,
          0xb6b7ba,
        )
        // Pockets follow the curve of the chest.
        grid(16, 6, (a, i) => {
          const x = 0.09 + a * 0.017
          const y = [
            1.234 + 0.014 * sat(Math.abs(a) - 1.4),
            1.328,
            1.329,
            1.333,
            1.34,
            1.369,
          ][i]
          const d =
            0.14 -
            Math.max(0, 1.34 - y) * 0.084 +
            [0.003, 0.003, 0.001, 0.011, 0.013, 0.012][i]
          const z = -d * Math.pow(1 - (x / 0.198) ** 2, 0.39)
          point(
            'chest',
            [side * x, y, z],
            [a * 0.09 + 0.5, y - 1],
            tint,
            [0.94, 0.93, 0.52, 0.86, 1, 1][i],
          )
        })
        oval(
          'chest',
          [0.09 * side, 1.352, -0.142],
          [0.005, 0.005, 0.003],
          metal,
          0xc4cad3,
        )
      }
      if (!fitted && side === -1) {
        for (let pen = 0; pen < 2; pen++) {
          box(
            'chest',
            [-0.079 - pen * 0.012, 1.365, -0.143 + pen * 0.005],
            [0.005, 0.043, 0.005],
            metal,
            pen ? 0x3f475a : 0x21201e,
          )
        }
      }
      if (!fitted && side === 1)
        box(
          'chest',
          [0.087, 1.392, -0.137],
          [0.069, 0.016, 0.006],
          shirt,
          0x353342,
          [0, -0.26, 0],
        )
    }
  }
  if (!fitted && role !== 'singlet') {
    const placket: Ring[] = [
      [1.003, 0.128],
      [1.077, 0.126],
      [1.155, 0.124],
      [1.25, 0.132],
      [1.333, 0.142],
      [base - 0.008, mark ? 0.145 : player ? 0.119 : 0.134],
    ].map(([y, z]) => [y, 0.011, 0.003, -z * depth])
    loft(
      chest,
      placket,
      player
        ? (a, i) => [0.24 + 0.021 * Math.sin(a), 0.45 - i * 0.041]
        : still(shirt),
      tint,
      12,
      0.48,
    )
    const buttonY = mark ? 1.39 : 1.41
    oval(
      'chest',
      [0, buttonY, -(mark ? 0.16 : player ? 0.135 : 0.143)],
      [0.005, 0.005, 0.003],
      metal,
      mark ? 0x79777b : 0xe3ded8,
    )
    for (let i = 0; i < 5; i++) {
      const y = 1.351 - i * 0.073
      oval(
        chest,
        [0, y, -[0.149, 0.141, 0.133, 0.13, 0.133][i] * depth],
        [0.005, 0.005, 0.002],
        metal,
        mark ? 0x79777b : 0xe3ded8,
      )
    }
  }
  loft(
    'hips',
    [
      [0.944, 0.174 * w, 0.121],
      [0.952, 0.18 * w, 0.13],
      [0.996, 0.18 * w, 0.13],
      [1.003, 0.175 * w, 0.124],
    ],
    still(hide),
    leather,
    42,
    0.84,
  )
  box('hips', [0, 0.974, -0.133], [0.071, 0.045, 0.012], metal, 0xb4a992)
  box('hips', [0, 0.974, -0.14], [0.061, 0.036, 0.007], hide, leather)
  box('hips', [0.025, 0.974, -0.145], [0.031, 0.006, 0.006], metal, 0xd1bfac)
  for (const side of [-1, 1]) {
    box(
      'hips',
      [side * 0.093, 0.973, -0.12],
      [0.019, 0.065, 0.016],
      hide,
      0x313133,
      [0, -side * 0.27, 0],
    )
    if (role === 'moretti') {
      box(
        'hips',
        [side * 0.161, 0.958, -0.069],
        [0.081, 0.112, 0.054],
        hide,
        0x24232a,
        [0, -side * 0.87, 0],
      )
      box(
        'hips',
        [side * 0.179, 0.984, -0.087],
        [0.082, 0.046, 0.018],
        hide,
        0x313038,
        [0, -side * 0.87, 0],
      )
      oval(
        'hips',
        [side * 0.187, 0.975, -0.097],
        [0.005, 0.005, 0.005],
        metal,
        0x858180,
      )
    }
  }
}
function arms(
  { loft, oval, box, grid, point }: Parts,
  role: Role,
  fitted: boolean,
) {
  const mark = role === 'mark'
  for (const s of [-1, 1]) {
    const tag = s < 0 ? 'l' : 'r'
    const shoulder = 'arm_' + tag + '_0',
      elbow = 'arm_' + tag + '_1',
      hand = 'hand_' + tag
    const top = mark ? 1.526 : role === 'stewart' ? 1.505 : 1.496
    const x0 = mark ? 0.196 : role === 'stewart' ? 0.187 : 0.174
    const wrist = mark ? 0.923 : 0.938
    const bone: Skin = (y) => [elbow, shoulder, smooth((y - 1.141) / 0.126)]
    const skin: UV = [0.631, 0.32]
    // Blend the inside of each cap into the chest as the player swings.
    const player = role === 'singlet' || role === 'checks'
    const cap: Skin = (y, x) => [
      'chest',
      shoulder,
      1 - smooth((y - 1.415) / 0.116) * smooth((0.26 - Math.abs(x)) / 0.123),
    ]
    if (!fitted && !player)
      oval(
        shoulder,
        [s * x0, top - 0.041, 0],
        [0.076, 0.079, 0.078],
        [0.26, 0.71],
        fabric[role],
      )
    const sleeve: Ring[] = [
      [-0.207, 0.074, 0.078],
      [-0.204, 0.078, 0.082],
      [-0.186, 0.078, 0.082],
      [-0.183, 0.076, 0.08],
      [-0.161, 0.075, 0.079],
      [-0.142, 0.078, 0.082],
      [-0.099, 0.079, 0.086],
      [-0.058, 0.079, 0.088],
      [-0.019, 0.075, 0.084],
      [0.006, 0.059, 0.068],
      [0.024, 0.04, 0.049],
      [0.03, 0, 0],
    ]
    if (fitted && role !== 'moretti') {
      const cuff = mark ? 1.325 : role === 'stewart' ? 1.129 : 1.103
      const span = top + 0.026 - cuff

      // Continuous shoulder cap into the sleeve. Bunch the turned cuff
      // below the elbow and weight the folds to both arm joints.
      grid(36, 31, (a, i) => {
        const t = i / 30,
          h = span * t,
          y = cuff + h
        const cap = Math.sqrt(
          Math.max(0, 1 - sat(1 - ((1 - t) * span) / 0.1) ** 2),
        )
        const gather = (mark ? 0.38 : 1) * bell((h - 0.092) / 0.081)
        const fold =
          (0.004 * Math.sin(h * 103 + 3 * Math.sin(a)) +
            0.003 * Math.cos(h * 171 - a * 4)) *
          gather
        const ridge = bell((h - 0.022) / 0.019)
        const roll = mark ? 0.003 * ridge : 0.009 * ridge
        const r = (0.064 + 0.016 * t + fold + roll + (mark ? 0.003 : 0)) * cap
        const axis =
          x0 + ((mark ? 0.245 : 0.255) - x0) * (1 - t) - 0.035 * t ** 5
        const seam = bell((h - (mark ? 0.024 : 0.051)) / 0.007)
        const shade =
          0.97 +
          fold * 22 -
          0.26 * seam -
          0.26 * (1 - t) ** 35 -
          0.1 * Math.cos(2 * a)
        const shoulder: Skin = () => [
          'chest',
          'arm_' + tag + '_0',
          1 -
            smooth((t - 0.74) / 0.25) *
              (mark
                ? 0.46 + 0.53 * smooth((0.94 - s * Math.sin(a)) / 1.6)
                : 0.94 * smooth((0.68 - s * Math.sin(a)) / 0.95)),
        ]
        point(
          t > 0.74 ? shoulder : bone,
          [
            s * axis + r * Math.sin(a),
            y + 0.004 * gather * Math.sin(a * 2) - 0.012 * t ** 4,
            0.003 - 1.09 * r * Math.cos(a),
          ],
          [
            (736 + 13 * Math.sin(a)) / 944,
            (672 +
              32 +
              245 * (1 - t) +
              4 * Math.cos(a * 2 + 0.4) +
              4 * Math.sin(a * 3 + t * 9)) /
              512,
          ],
          role === 'stewart' ? 0xeaf0ff : 0xffffff,
          shade,
        )
      })
    }
    if (role === 'singlet') {
      // Bare upper arm. Taper the deltoid into the biceps without a cuff.
      loft(
        cap,
        [
          [1.286, 0.052, 0.057, 0.002, s * 0.23],
          [1.346, 0.063, 0.065, -0.001, s * 0.212],
          [1.393, 0.068, 0.072, -0.003, s * 0.199],
          [1.412, 0.072, 0.075, -0.002, s * 0.194],
          [1.431, 0.077, 0.079, 0, s * 0.187],
          [1.466, 0.077, 0.081, 0.002, s * 0.18],
          [1.48, 0.073, 0.078, 0.002, s * 0.175],
          [1.494, 0.067, 0.072, 0.002, s * 0.169],
          [1.507, 0.061, 0.065, 0.001, s * 0.162],
          [1.516, 0.048, 0.055, 0, s * 0.161],
          [1.523, 0.028, 0.035, 0, s * 0.155],
          [1.526, 0, 0, 0, s * 0.152],
        ],
        (a, i) => [
          0.48 + 0.21 * Math.sin(a),
          0.74 + 0.013 * i,
          0.72 + 0.098 * Math.cos(a * 3) - 0.09 * smooth((i - 6) / 5),
        ],
        flesh,
      )
    } else if (!fitted)
      loft(
        player ? cap : shoulder,
        sleeve.map(([h, w, d]) => [
          h + top,
          w * (mark ? 1.06 : 1),
          d,
          0.002,
          s * (x0 - 0.011 - h * 0.245),
        ]),
        (a, i) => [
          0.5 + 0.35 * Math.sin(a),
          (0.9 - i * 0.07) * (role === 'checks' ? 0.58 : 1),
          [0.53, 0.77, 0.92, 0.65, 0.94, 0.99, 1, 0.95, 0.97, 1, 0.96, 0.9][i],
        ],
        fabric[role],
      )
    if (role === 'moretti' && !fitted) {
      // Navy sleeve patch, gold edging and centre.
      oval(
        shoulder,
        [s * 0.268, 1.389, -0.019],
        [0.008, 0.042, 0.032],
        metal,
        0x192437,
        [0, s * 0.21, s * 0.13],
      )
      oval(
        shoulder,
        [s * 0.274, 1.389, -0.019],
        [0.004, 0.033, 0.027],
        metal,
        0xb09961,
        [0, s * 0.21, s * 0.13],
      )
      oval(
        shoulder,
        [s * 0.276, 1.389, -0.019],
        [0.004, 0.029, 0.023],
        metal,
        0x273349,
        [0, s * 0.21, s * 0.13],
      )
      oval(
        shoulder,
        [s * 0.28, 1.389, -0.019],
        [0.002, 0.013, 0.01],
        metal,
        0xcbac6a,
        [0, s * 0.21, s * 0.13],
      )
    }
    const sections: Ring[] = [
      [wrist - 0.024, 0.028, 0.034, -0.016, 0.283],
      [wrist, 0.03, 0.037, -0.014, 0.28],
      [wrist + 0.05, 0.034, 0.041, -0.009, 0.277],
      [1.084, 0.046, 0.053, 0.004, 0.263],
      [1.132, 0.048, 0.055, 0.008, 0.26],
      [1.185, 0.041, 0.045, 0.013, 0.252],
      [1.212, 0.045, 0.045, 0.011, 0.249],
      [1.273, 0.053, 0.059, 0.002, 0.233],
      [1.332, 0.056, 0.061, 0.002, 0.219],
      [1.379, 0.048, 0.057, 0.001, 0.21],
    ]
    const dx = mark ? 0.019 : 0
    loft(
      bone,
      sections.map(([y, w, d, z, x]) => [
        y,
        w * (mark ? 1.15 : 1),
        d,
        z,
        s * (x! + dx),
      ]),
      (a, i) => [
        0.5 + Math.sin(a) * 0.36,
        0.61 + i * 0.038,
        i > 6 ? 0.69 : 0.86 + 0.08 * Math.cos(5 * a),
      ],
      flesh,
    )
    const handX = s * (0.283 + dx)
    oval(
      hand,
      [handX, wrist - 0.043, -0.022],
      [0.029, 0.061, 0.046],
      skin,
      flesh,
      [0.08, 0, -s * 0.13],
    )
    for (let j = 0; j < 4; j++) {
      const z = -0.05 + j * 0.019
      const len = [0.038, 0.043, 0.04, 0.034][j]
      if (fitted) {
        // Curl progressively from the knuckle. Keep a single skin surface
        // over the two creases rather than intersecting ellipsoids.
        const length = [0.079, 0.087, 0.082, 0.066][j]
        const curl = 0.028 + j * 0.002
        const finger: Ring[] = [
          1, 0.94, 0.79, 0.68, 0.61, 0.54, 0.42, 0.35, 0.22, 0.09, 0,
        ].map((t) => {
          const radius =
            (0.0105 - 0.0028 * t + 0.001 * bell((t - 0.44) / 0.08)) *
            (1 - smooth((t - 0.86) / 0.14))
          return [
            wrist - 0.069 - length * (t - 0.12 * t * t * t),
            radius,
            radius * 1.04,
            z + 0.006 * t * t,
            handX - s * (0.004 + curl * t * t),
          ]
        })
        loft(
          hand,
          finger,
          (_, i) => [0.48, 0.36, i === 3 || i === 7 ? 0.78 : 0.96],
          flesh,
          10,
        )
        continue
      }
      oval(
        hand,
        [handX - s * 0.009, wrist - 0.078 - len * 0.48, z],
        [0.0105, len, 0.011],
        skin,
        flesh,
        [0.1, 0, -s * 0.21],
      )
      oval(
        hand,
        [handX - s * 0.021, wrist - 0.083 - len, z + 0.001],
        [0.01, 0.017, 0.0098],
        skin,
        0xc08465,
        [0.13, 0, -s * 0.8],
      )
    }
    oval(
      hand,
      [handX - s * 0.011, wrist - 0.046, -0.067],
      [0.014, 0.038, 0.014],
      skin,
      flesh,
      [0.27, 0, -s * 0.34],
    )
    if (s < 0 && role !== 'victor' && role !== 'singlet') {
      const gold = role === 'stewart'
      const x = (0.279 + dx) * s
      loft(
        elbow,
        [
          [wrist + 0.012, 0.035, 0.042, -0.012, x],
          [wrist + 0.033, 0.036, 0.044, -0.012, x],
        ],
        still(hide),
        gold ? 0xc69954 : leather,
      )
      if (gold)
        for (let j = 0; j < 4; j++) {
          const y = wrist + 0.013 + j * 0.006
          loft(
            elbow,
            [
              [y, 0.0355, 0.0425, -0.012, x],
              [y + 0.0025, 0.0365, 0.0445, -0.012, x],
            ],
            still(metal),
            0xffcf70,
            22,
          )
        }
      box(
        elbow,
        [x + s * 0.035, wrist + 0.023, -0.012],
        [0.009, 0.036, 0.038],
        metal,
        gold ? 0xe9b763 : 0x958a80,
      )
      oval(
        elbow,
        [x + s * 0.042, wrist + 0.023, -0.012],
        [0.006, 0.016, 0.016],
        hide,
        leather,
      )
    }
  }
}
export function trousers({ loft, box }: Parts, role: Role) {
  const mark = role === 'mark'
  const cloth: UV = [0.254, 0.801]
  const width = mark ? 1.05 : 0.98
  loft(
    role === 'moretti'
      ? (y, x = 0) => [
          'hips',
          x < 0 ? 'leg_l_0' : 'leg_r_0',
          0.62 * smooth((0.964 - y) / 0.17) * smooth(Math.abs(x) / 0.082),
        ]
      : 'hips',
    [
      [0.782, 0.114, 0.074],
      [0.837, 0.176 * width, 0.124],
      [0.91, 0.181 * width, 0.13],
      [0.973, 0.174 * width, 0.119],
    ],
    (a) => [0.24 + 0.105 * Math.sin(a), 0.711],
    role === 'singlet' || role === 'checks'
      ? 0x435468
      : mark
        ? 0x252328
        : 0x252639,
    36,
    0.81,
  )
  for (const s of [-1, 1]) {
    const l = s < 0 ? 'l' : 'r'
    const leg = 'leg_' + l + '_0',
      knee = 'leg_' + l + '_1',
      foot = 'foot_' + l
    const r: Ring[] = [
      [0.071, 0.072, 0.073],
      [0.093, 0.081, 0.086],
      [0.108, 0.085, 0.086],
      [0.125, 0.073, 0.08],
      [0.146, 0.08, 0.083],
      [0.212, 0.076, 0.082],
      [0.344, 0.083, 0.086],
      [0.46, 0.079, 0.083],
      [0.489, 0.087, 0.094],
      [0.517, 0.082, 0.088],
      [0.56, 0.084, 0.098],
      [0.679, 0.089, 0.103],
      [0.775, 0.096, 0.114],
      [0.85, 0.099, 0.12],
      [0.908, 0.086, 0.112],
      [0.943, 0.073, 0.102],
    ]
    loft(
      (y) => [knee, leg, smooth((y - 0.436) / 0.145)],
      r.map(([y, w, d]) => [
        y,
        w * width,
        d,
        0,
        s * (0.095 * width + 0.024 * (1 - y)),
      ]),
      (a, i, y) => [
        0.247 + 0.17 * Math.sin(a),
        0.626 + 0.298 * sat((0.903 - y) / 0.82),
        i === 3 ? 0.77 : 0.96,
      ],
      role === 'singlet' || role === 'checks'
        ? 0x435468
        : mark
          ? 0x252328
          : 0x252639,
      28,
      0.89,
    )
    const x = s * (0.095 * width + 0.022)
    loft(
      foot,
      [
        [0.009, 0.063, 0.133, -0.055, x],
        [0.026, 0.065, 0.138, -0.055, x],
        [0.057, 0.064, 0.135, -0.055, x],
        [0.075, 0.062, 0.116, -0.047, x],
        [0.095, 0.056, 0.083, -0.018, x],
        [0.127, 0.053, 0.063, 0, x],
      ],
      still(hide),
      0x181719,
      26,
      0.82,
    )
    box(foot, [x, 0.016, -0.055], [0.127, 0.028, 0.269], cloth, 0x161518)
  }
}
export function tailor(
  root: T.Object3D,
  role: Role,
  atlas?: T.Texture,
  likeness?: T.Texture,
) {
  const mark = role === 'mark'
  const eye = mark
    ? 1.701
    : role === 'stewart'
      ? 1.646
      : role === 'victor'
        ? 1.65
        : 1.661
  const face = root
    .getObjectsByProperty('isSkinnedMesh', true)
    .find(
      (m) => m instanceof T.SkinnedMesh && m.material.name.endsWith('_face'),
    )
  if (!(face instanceof T.SkinnedMesh)) throw new Error('Missing CID portrait')
  if (atlas) {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 548
    const w = atlas.image.width / 2
    canvas
      .getContext('2d')!
      .drawImage(
        atlas.image,
        role === 'checks' ? w : 0,
        0,
        w,
        atlas.image.height,
        0,
        0,
        640,
        548,
      )
    face.material.map.dispose()
    face.material.map = new T.CanvasTexture(canvas)
    face.material.map.flipY = false
    face.material.map.colorSpace = T.SRGBColorSpace
  }
  if (likeness) {
    // Carry the skull slightly forward of the shoulder line. The neck
    // weights taper this offset to zero at the fixed shirt opening.
    const head = face.skeleton.getBoneByName('head')!
    if (role === 'moretti') {
      head.position.z = -0.021
      head.position.y = 0.705
    } else head.position.z = -0.013
    likeness.flipY = false
    likeness.colorSpace = T.SRGBColorSpace
  }
  const portrait = face.material.map.image
  root.traverse((m) => {
    if (m instanceof T.Mesh && m.material.name.endsWith('hair_cards')) {
      m.visible = false
      return
    }
    if (!(m instanceof T.SkinnedMesh)) return
    const parts = batch(m)
    if (m.material.name.endsWith('_face')) {
      if (likeness) {
        m.material.map.dispose()
        m.material.map = likeness
        if (role === 'moretti') buildPortrait(parts, eye)
        else principal(parts, eye, role)
      } else head(parts, role, eye)
      // Mark faces the afternoon light. Keep detail in the lit side of his face.
      m.material.color.multiplyScalar(mark ? 0.72 : 1.04)
    } else {
      const canvas = document.createElement('canvas')
      canvas.width = likeness ? 944 : 512
      canvas.height = likeness ? 1024 : 640
      const ctx = canvas.getContext('2d')!
      const data = ctx.createImageData(512, 512)
      let seed = 79
      for (let p = 0; p < data.data.length; p += 4) {
        seed = (seed * 16807) % 2147483647
        const shade = 226 + (seed % 29)
        data.data[p] = data.data[p + 1] = data.data[p + 2] = shade
        data.data[p + 3] = 255
      }
      ctx.putImageData(data, 0, 0)
      if (likeness) ctx.putImageData(data, 512, 0)
      // Preserve fine weave from the photograph in the folded fabric.
      const previous = m.material.map
      ctx.globalCompositeOperation = 'soft-light'
      ctx.globalAlpha = 0.65
      ctx.drawImage(
        previous.image,
        mark ? 135 : 175,
        mark ? 192 : 213,
        52,
        95,
        0,
        0,
        canvas.width,
        512,
      )
      if (role === 'checks') {
        ctx.globalCompositeOperation = 'multiply'
        for (let x = 0; x < 512; x += 42) {
          ctx.fillStyle = '#683c32'
          ctx.fillRect(x, 0, 14, 300)
          if (x < 300) ctx.fillRect(0, x, 512, 14)
          ctx.fillStyle = '#c48253'
          ctx.fillRect(x + 21, 0, 3, 300)
          if (x < 300) ctx.fillRect(0, x + 21, 512, 3)
        }
      }
      // Keep a separate patch below the weave for the opening of the shirt.
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      // The original throat sample is only used by the shared fallback cut.
      if (!likeness)
        ctx.drawImage(
          portrait,
          portrait.width * 0.582,
          portrait.height * 0.492,
          portrait.width * 0.028,
          portrait.height * 0.084,
          0,
          512,
          canvas.width,
          128,
        )
      if (likeness) {
        // Reserve the lower half for the front and rear shirt panels.
        ctx.drawImage(likeness.image, 80, 672, 944, 340, 0, 672, 944, 340)
        if (mark) {
          // The rear photograph includes the ponytail. Replace that
          // strip with adjacent cloth so only the moving tail is visible.
          ctx.drawImage(likeness.image, 615, 713, 54, 118, 449, 684, 78, 131)
        }
      }
      previous.dispose()
      m.material.map = new T.CanvasTexture(canvas)
      m.material.map.flipY = false
      m.material.map.repeat.y = likeness ? 0.5 : 0.8
      m.material.map.colorSpace = T.SRGBColorSpace
      if (mark) m.material.color.multiplyScalar(0.82)
      upper(parts, role, eye, !!likeness)
      if (likeness && role === 'moretti') uniform(parts)
      arms(parts, role, !!likeness)
      trousers(parts, role)
    }
    parts.finish()
    if (likeness) {
      // One restrained highlight per existing material, no extra passes.
      const old = m.material
      const skin = old.name.endsWith('_face')
      if (skin) eyelids(m, eye)
      m.material = new T.MeshPhongMaterial({
        name: old.name,
        map: old.map,
        color: old.color,
        side: T.DoubleSide,
        vertexColors: true,
        specular: skin ? 0x211e1c : 0x10111a,
        shininess: skin ? 23 : 9,
      })
      old.dispose()
    }
  })
}

// Small turns are relative to each man's actual heading. Leave the feet planted.
export function stance(root: T.Object3D, mark: boolean, partner = false) {
  const bone = (id: string) => root.getObjectByName(id)!
  const head = bone('head'),
    chest = bone('chest'),
    hips = bone('hips')
  const arms = ['l', 'r'].map((id) => {
    const shoulder = bone('arm_' + id + '_0')
    return {
      shoulder,
      bind: shoulder.quaternion.clone(),
      elbow: bone('arm_' + id + '_1'),
      wrist: bone('hand_' + id),
    }
  })
  const eyes = partner
    ? undefined
    : focus(root, mark ? 'mark_face' : 'sterling_face', mark ? 1.701 : 1.646)
  const right = bone('leg_r_0'),
    left = bone('leg_l_0')
  right.rotation.z = 0.038
  left.rotation.z = -0.018
  right.rotation.y = -0.13
  left.rotation.y = 0.085
  return (x: number, z: number, t: number, moving = true, targetY = 1.56) => {
    const angle =
      Math.atan2(x - root.position.x, z - root.position.z) -
      root.rotation.y +
      pi
    const gaze = partner
      ? 0
      : 0.94 * Math.sin(angle) * smooth((Math.cos(angle) + 0.82) / 0.86)
    const breath = Math.sin(t * 1.84 + (mark ? 0.7 : 0))
    const shift = partner
      ? Math.sin(t * 0.85) * 0.014
      : 0.018 * Math.sin(t * 0.87)
    hips.rotation.set(0, mark ? 0.06 : -0.09, mark ? -0.017 : 0.019)
    chest.rotation.set(
      (mark ? -0.393 : partner ? -0.014 : 0.008) +
        0.006 * breath +
        shift * 0.36,
      (mark ? 0.035 : 0.16) * gaze + (mark ? -0.035 : 0.12),
      mark ? 0.011 + shift : -0.041 + shift,
    )
    head.rotation.set(
      (mark ? 0.305 : partner ? -0.055 : -0.115) + 0.012 * breath,
      0.63 * gaze + 0.02 * Math.sin(t * 1.128),
      mark ? 0.025 : 0.028 - shift * 0.8,
    )
    eyes?.(x, targetY, z, moving ? blink(t * (mark ? 0.89 : 1.07)) : 0)
    if (partner) facePartner(chest, head, angle)
    for (const [i, { shoulder, bind, elbow, wrist }] of arms.entries()) {
      const s = i ? 1 : -1
      shoulder.quaternion.copy(bind)
      if (mark) {
        shoulder.rotateX(0.39 + 0.018 * breath)
        shoulder.rotateZ(0.026 * s)
        elbow.rotation.set(0.19 + shift * s, 0, -s * 0.103)
        wrist.rotation.set(i ? 0.8 : 0.84, 0, 0.06 * s)
      } else if (partner) {
        // Moretti at CID. Rest one hand by the belt, the other beside
        // the seam of his trousers. Keep both clear of the front pockets.
        shoulder.rotateX((i ? -0.07 : -0.18) + 0.012 * breath)
        shoulder.rotateZ(i ? -0.042 : -0.058)
        elbow.rotation.set(i ? 0.22 : 0.64, i ? 0 : 0.22, i ? -0.038 : 0.32)
        wrist.rotation.set(
          i ? 0.02 : -0.21,
          i ? 0.08 : -0.19,
          i ? -0.03 : -0.08,
        )
      } else if (i === 0) {
        shoulder.rotateX(-0.22)
        shoulder.rotateZ(-0.134)
        elbow.rotation.set(0.67, 0.59, 0.56)
        wrist.rotation.set(-0.45, -0.43, -0.22)
      } else {
        shoulder.rotateX(-0.048 + 0.008 * breath - shift)
        shoulder.rotateZ(-s * 0.015 - shift)
        elbow.rotation.set(0.253 + 0.016 * breath, 0, -s * 0.128)
        wrist.rotation.set(0.023, 0, -s * 0.076)
      }
    }
  }
}
