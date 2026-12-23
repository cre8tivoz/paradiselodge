import {
  BoxGeometry,
  CylinderGeometry,
  LatheGeometry,
  PlaneGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
} from 'three'
import { groundY as y } from './layout.ts'
import type { Kit } from './verandah.ts'
import type { Surface } from './build.ts'

const pi = Math.PI
const oak: Surface = ['timber', 17, [1.21, 1.12, 1.04]]
const shadow: Surface = ['timber', 17, [0.43, 0.45, 0.46]]
const brass: Surface = ['cream', 31, [0.75, 0.59, 0.344]]
const steel: Surface = ['cream', 36]
const porcelain: Surface = ['cream', 17, [1.15, 1.22, 1.26]]
const jade: Surface = ['cream', 17, [0.34, 0.6, 0.552]]
const black: Surface = ['timber', 17, [0.21, 0.255, 0.29]]
const linen: Surface = ['domestic', 17]

// Inset the outermost texels to keep neighbouring materials out of the mips.
function cloth(g: BufferGeometry, pattern: 'lino' | 'tiles' | 'rug' | 'roses') {
  const a = g.attributes.uv
  const x = pattern === 'lino' || pattern === 'roses' ? 0.504 : 0.004
  const y = pattern === 'tiles' || pattern === 'lino' ? 0.004 : 0.504
  for (let i = 0; i < a.count; i++)
    a.setXY(i, x + 0.492 * a.getX(i), y + 0.492 * a.getY(i))
  return g
}
function turn(profile: number[][], sides = 16) {
  return new LatheGeometry(
    profile.map(([r, h]) => new Vector2(r, h)),
    sides,
  )
}
function cup(
  { add, pole }: Kit,
  x: number,
  h: number,
  z: number,
  angle: number,
) {
  add(
    turn([
      [0, 0],
      [0.031, 0],
      [0.044, 0.073],
      [0.04, 0.075],
      [0.037, 0.07],
      [0.03, 0.009],
      [0, 0.009],
    ]),
    porcelain,
    x,
    h,
    z,
  )
  add(
    new TorusGeometry(0.028, 0.006, 5, 14).scale(0.77, 1, 1),
    porcelain,
    x + 0.053 * Math.cos(angle),
    h + 0.042,
    z - 0.053 * Math.sin(angle),
    angle,
  )
  add(
    new TorusGeometry(0.043, 0.0025, 4, 16).rotateX(pi / 2),
    jade,
    x,
    h + 0.063,
    z,
  )
  pole(shadow, x, h + 0.05, z, 0.036, 0.002)
}

export function kitchen(kit: Kit) {
  const { add, block, pole, rod, round, grid } = kit
  const enamel: Surface = ['cream', 17, [0.516, 0.71, 0.638]]
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++)
      add(
        cloth(new PlaneGeometry(1.406, 1.879), 'lino').rotateX(-pi / 2),
        ['domestic', 17, [0.85, 0.88, 0.87]],
        -6.677 + i * 1.406,
        y + 0.006,
        0.103 + j * 1.879,
      )
  block(oak, -4.59, y + 0.012, 1, 0.152, 0.023, 1.31)
  for (const s of [1, -1]) {
    const z = s === 1 ? -0.49 : 2.625
    // Recessed kickboard, green enamel doors and tarnished pulls.
    block(shadow, -5.986, y + 0.068, z, 2.59, 0.135, 0.592)
    block(enamel, -5.986, y + 0.486, z, 2.624, 0.747, 0.681)
    for (let i = 0; i < 4; i++) {
      const x = -6.966 + i * 0.649
      if (s === -1 && i < 2) continue
      block(porcelain, x, y + 0.485, z + s * 0.36, 0.633, 0.724, 0.037)
      block(enamel, x, y + 0.485, z + s * 0.38, 0.587, 0.677, 0.018)
      block(jade, x, y + 0.484, z + s * 0.39, 0.512, 0.598, 0.008)
      const pull = x + (i % 2 ? -0.236 : 0.236)
      for (const h of [0.597, 0.744])
        block(brass, pull, y + h, z + s * 0.407, 0.019, 0.025, 0.053)
      pole(brass, pull, y + 0.671, z + s * 0.438, 0.011, 0.175)
    }
    const back = s === 1 ? -0.754 : 2.855
    for (let i = 0; i < 3; i++)
      add(
        cloth(new PlaneGeometry(0.89, 0.89), 'tiles'),
        linen,
        -6.87 + i * 0.89,
        y + 1.362,
        back,
        s > 0 ? 0 : pi,
      )
    for (const h of [0.944, 1.815])
      block(jade, -5.98, y + h, back + s * 0.019, 2.67, 0.037, 0.048)
    // Overhead cupboards sit behind the countertop. The open centre bay
    // holds everyday crockery and leaves space above the tap and kettle.
    const centre = s === 1 ? -5.64 : -6.413
    for (const h of [1.86, 2.648])
      block(oak, -5.98, y + h, back + s * 0.144, 2.66, 0.063, 0.344)
    for (const x of [-7.278, centre - 0.38, centre + 0.38, -4.683])
      block(oak, x, y + 2.25, back + s * 0.134, 0.042, 0.78, 0.308)
    for (const [l, r] of [
      [-7.26, centre - 0.393],
      [centre + 0.393, -4.697],
    ]) {
      const n = Math.ceil((r - l) / 0.64)
      const w = (r - l) / n
      for (let i = 0; i < n; i++) {
        const x = l + w * (i + 0.5)
        block(enamel, x, y + 2.25, back + s * 0.301, w - 0.008, 0.713, 0.042)
        block(jade, x, y + 2.25, back + s * 0.325, w - 0.086, 0.625, 0.016)
        round(
          brass,
          x + (i % 2 ? -1 : 1) * (w / 2 - 0.064),
          y + 1.972,
          back + s * 0.365,
          0.021,
        )
      }
    }
    block(oak, centre, y + 2.237, back + s * 0.143, 0.742, 0.038, 0.297)
    for (let i = 0; i < 4; i++)
      cup(kit, centre - 0.28 + 0.178 * i, y + 1.892, back + s * 0.178, i * 0.68)
    for (let i = 0; i < 3; i++) {
      const x = centre - 0.21 + i * 0.217
      pole(
        i === 1 ? jade : porcelain,
        x,
        y + 2.38,
        back + s * 0.162,
        0.083,
        0.248,
      )
      pole(oak, x, y + 2.515, back + s * 0.162, 0.087, 0.029)
    }
  }
  // Switch beside the jamb, and the old wall clock above the range.
  block(porcelain, -4.652, y + 1.365, 0.17, 0.035, 0.119, 0.077)
  block(oak, -4.68, y + 1.364, 0.17, 0.021, 0.054, 0.033)
  const clock = (s: Surface, x: number, r: number, d: number) =>
    add(
      new CylinderGeometry(r, r, d, 32).rotateZ(pi / 2),
      s,
      x,
      y + 1.839,
      2.17,
    )
  clock(oak, -4.682, 0.214, 0.079)
  clock(brass, -4.724, 0.193, 0.018)
  clock(porcelain, -4.738, 0.18, 0.014)
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6
    add(
      new BoxGeometry(0.005, 0.024, 0.008).rotateX(a),
      shadow,
      -4.747,
      y + 1.839 + 0.158 * Math.cos(a),
      2.17 + 0.158 * Math.sin(a),
    )
  }
  for (const [a, length] of [
    [5.41, 0.092],
    [2.094, 0.143],
  ]) {
    add(
      new BoxGeometry(0.006, length, 0.012).rotateX(a),
      shadow,
      -4.755,
      y + 1.839 + length * 0.5 * Math.cos(a),
      2.17 + length * 0.5 * Math.sin(a),
    )
  }
  round(brass, -4.764, y + 1.839, 2.17, 0.013)
  // A stainless bowl recessed into the bench, with a raised draining board.
  const x = -5.625
  block(porcelain, -5.986, y + 0.879, -0.49, 2.681, 0.042, 0.724)
  for (const [cx, z, w, d] of [
    [-6.63, -0.49, 1.39, 0.724],
    [-4.985, -0.49, 0.682, 0.724],
    [x, -0.765, 0.628, 0.174],
    [x, -0.221, 0.628, 0.186],
  ])
    block(porcelain, cx, y + 0.916, z, w, 0.036, d)
  block(steel, x, y + 0.901, -0.497, 0.628, 0.006, 0.365)
  for (const dx of [-0.31, 0.31])
    block(steel, x + dx, y + 0.921, -0.497, 0.021, 0.043, 0.394)
  for (const z of [-0.69, -0.305])
    block(steel, x, y + 0.921, z, 0.644, 0.043, 0.028)
  pole(black, x, y + 0.907, -0.487, 0.039, 0.004)
  block(steel, -5.118, y + 0.936, -0.499, 0.36, 0.012, 0.448)
  for (let i = 0; i < 8; i++)
    block(steel, -5.111, y + 0.944, -0.67 + i * 0.049, 0.295, 0.006, 0.009)
  pole(steel, x, y + 1.073, -0.688, 0.016, 0.275)
  add(
    new TorusGeometry(0.084, 0.015, 6, 14, pi).rotateY(-pi / 2),
    steel,
    x,
    y + 1.21,
    -0.604,
  )
  pole(steel, x, y + 1.19, -0.52, 0.018, 0.054)
  for (const side of [-1, 1]) {
    const a = x + side * 0.156
    pole(steel, a, y + 0.986, -0.689, 0.017, 0.107, 0.031)
    for (const d of [-1, 1])
      rod(
        steel,
        [a - 0.035, y + 1.04, -0.689 + d * 0.035],
        [a + 0.035, y + 1.04, -0.689 - d * 0.035],
        0.009,
      )
    pole(side === 1 ? jade : porcelain, a, y + 1.052, -0.689, 0.02, 0.012)
  }
  for (let j = 0; j < 5; j++)
    add(
      turn([
        [0, 0],
        [0.067, 0],
        [0.118, 0.022],
        [0.117, 0.029],
        [0.06, 0.009],
        [0, 0.009],
      ]),
      porcelain,
      -5.145,
      y + 0.95 + j * 0.012,
      -0.473,
    )

  // Freestanding enamel range, oven window, switch bank and four solid rings.
  block(porcelain, -6.656, y + 0.481, 2.601, 1.313, 0.925, 0.76)
  block(shadow, -6.655, y + 0.389, 2.212, 1.247, 0.603, 0.032)
  block(black, -6.655, y + 0.399, 2.191, 1.101, 0.446, 0.016)
  for (const dx of [-0.47, 0.47])
    block(steel, -6.655 + dx, y + 0.688, 2.174, 0.038, 0.048, 0.091)
  rod(steel, [-7.172, y + 0.686, 2.124], [-6.14, y + 0.686, 2.124], 0.017)
  for (let i = 0; i < 6; i++) {
    const x = -7.163 + i * 0.195
    add(
      new CylinderGeometry(0.041, 0.046, 0.06, 12).rotateX(pi / 2),
      black,
      x,
      y + 0.821,
      2.195,
    )
    block(porcelain, x, y + 0.845, 2.163, 0.005, 0.015, 0.005)
  }
  for (const x of [-6.935, -6.413])
    for (const z of [2.434, 2.77]) {
      pole(steel, x, y + 0.947, z, 0.147, 0.015)
      pole(black, x, y + 0.958, z, 0.128, 0.02)
    }
  block(porcelain, -5.332, y + 0.895, 2.625, 1.342, 0.077, 0.724)
  // Tea towel folded over the handle, clear of the door path.
  grid(['cream', 37], 28, 10, (u, v) => [
    -6.57 + 0.322 * u + 0.009 * v * Math.cos(u * 8),
    y + 0.701 - v * 0.349 + 0.006 * Math.sin(11 * u),
    2.1 - 0.012 * v * Math.sin(u * 25) + 0.012 * Math.sin(v * 5.5) - 0.016 * v,
  ])
  // Enamel whistling kettle.
  const k = -6.413,
    h = y + 0.969
  add(
    turn(
      [
        [0.107, 0],
        [0.146, 0.021],
        [0.138, 0.116],
        [0.092, 0.183],
        [0.061, 0.19],
        [0, 0.19],
      ],
      24,
    ),
    jade,
    k,
    h,
    2.434,
  )
  pole(steel, k, h + 0.192, 2.434, 0.079, 0.011)
  pole(black, k, h + 0.212, 2.434, 0.027, 0.032)
  add(new TorusGeometry(0.132, 0.017, 6, 20, pi), black, k, h + 0.139, 2.434)
  add(
    new CylinderGeometry(0.026, 0.051, 0.159, 12).rotateZ(-0.93),
    steel,
    k + 0.16,
    h + 0.119,
    2.434,
  )
  // Wooden board, bread bin and ceramic utensil crock.
  block(oak, -5.262, y + 0.949, 2.467, 0.449, 0.03, 0.32, 0.08)
  cup(kit, -5.327, y + 0.965, 2.46, 0.51)
  add(
    new CylinderGeometry(0.185, 0.185, 0.464, 24, 1, false, 0, pi).rotateZ(
      pi / 2,
    ),
    enamel,
    -5.706,
    y + 0.94,
    2.677,
  )
  block(brass, -5.706, y + 1.024, 2.497, 0.148, 0.022, 0.037)
  pole(porcelain, -4.914, y + 1.05, 2.603, 0.087, 0.23)
  for (let i = -2; i < 3; i += 2) {
    const end = [
      -4.914 + 0.053 * i,
      y + 1.339 + 0.051 * Math.sin(i * 4.55),
      2.59 + 0.046 * Math.cos(i),
    ]
    rod(i === 2 ? steel : oak, [-4.914, y + 1.009, 2.61], end, 0.009)
    round(
      i === 2 ? steel : oak,
      end[0],
      end[1],
      end[2],
      i === 0 ? 0.019 : 0.032,
      0.054,
      0.015,
    )
  }
}

export function hallway({ add, block }: Kit) {
  // Timber picture rail and framed view on the long wall opposite the stairs.
  for (const h of [2.485, 2.539]) {
    block(oak, -2.887, y + h, 1.916, 3.412, 0.044, 0.069)
    block(oak, -1.44, y + h, 0.085, 1.34, 0.044, 0.069)
  }
  for (const x of [-3.305, -2.022]) {
    block(shadow, x, y + 1.824, 1.917, 1.023, 0.797, 0.059)
    block(oak, x, y + 1.824, 1.878, 0.986, 0.756, 0.042)
    block(brass, x, y + 1.824, 1.851, 0.926, 0.697, 0.019)
    block(porcelain, x, y + 1.824, 1.837, 0.896, 0.659, 0.014)
    const print = new PlaneGeometry(0.812, 0.563)
    const a = print.attributes.uv
    for (let i = 0; i < a.count; i++)
      a.setXY(i, 0.06 + a.getX(i) * 0.874, 0.114 + a.getY(i) * 0.782)
    add(
      print,
      [x < -3 ? 'lodge' : 'outside', 17, [0.91, 0.768, 0.606]],
      x,
      y + 1.824,
      1.825,
      pi,
    )
  }
  // Carved spandrels and a fanlight over the kitchen threshold.
  for (const side of [-1, 1]) {
    const z = 1 + side * 0.729
    block(oak, -4.58, y + 1.18, z, 0.254, 2.378, 0.124)
    for (const h of [0.161, 2.14, 2.268])
      block(oak, -4.58, y + h, z, 0.302, 0.093, 0.174)
    add(
      new TorusGeometry(0.26, 0.024, 6, 14, pi / 2).rotateZ(
        side === 1 ? pi : pi / 2,
      ),
      oak,
      -4.58,
      y + 2.326,
      z,
      pi / 2,
    )
  }
  block(oak, -4.58, y + 2.343, 1, 0.287, 0.099, 1.484)
  for (const side of [-1, 1]) {
    add(
      new PlaneGeometry(1.115, 0.322),
      ['cream', 32],
      -4.58 + side * 0.115,
      y + 2.92,
      1,
      (side * pi) / 2,
    )
    for (const h of [2.737, 3.11])
      block(oak, -4.58 + side * 0.125, y + h, 1, 0.058, 0.06, 1.255)
    for (const z of [0.413, 1, 1.587])
      block(oak, -4.58 + side * 0.126, y + 2.921, z, 0.053, 0.374, 0.054)
  }
}

// Box UVs retain their weave around softly compressed cushion corners.
function padded(w: number, h: number, d: number, r: number) {
  const g = new BoxGeometry(w, h, d, 6, 6, 6)
  const p = g.attributes.position
  const clamp = (n: number, b: number) => Math.max(-b + r, Math.min(b - r, n))
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const a = clamp(x, w / 2),
      b = clamp(y, h / 2),
      c = clamp(z, d / 2)
    const s = r / Math.hypot(x - a, y - b, z - c)
    p.setXYZ(i, a + (x - a) * s, b + (y - b) * s, c + (z - c) * s)
  }
  g.computeVertexNormals()
  return cloth(g, 'roses')
}
function floorLamp({ add, grid, pole }: Kit, x: number, z: number) {
  const glow: Surface = ['cream', 38, [1.423, 1.087, 0.692]]
  add(
    turn([
      [0, 0],
      [0.196, 0],
      [0.2, 0.032],
      [0.162, 0.054],
      [0.108, 0.066],
      [0.067, 0.109],
      [0.054, 0.214],
      [0.032, 0.244],
      [0.029, 1.28],
      [0.058, 1.34],
      [0.032, 1.43],
    ]),
    oak,
    x,
    y,
    z,
  )
  for (const h of [0.226, 1.299, 1.383]) pole(brass, x, y + h, z, 0.048, 0.023)
  pole(brass, x, y + 1.813, z, 0.033, 0.085, 0.024)
  function shade(u: number, v: number, rim = 0): [number, number, number] {
    const a = u * pi * 2
    const r =
      0.139 +
      rim +
      0.18 * v * v +
      0.009 * Math.sin(40 * a) +
      0.015 * v * Math.cos(10 * a)
    return [
      x + r * Math.cos(a),
      y + 1.786 - 0.363 * v + 0.027 * v * Math.cos(10 * a),
      z + r * Math.sin(a),
    ]
  }
  grid(glow, 160, 6, shade)
  for (const v of [0, 0.971])
    grid(oak, 160, 1, (u, t) => shade(u, v + t * 0.033, 0.004))
}

export function parlour(kit: Kit) {
  const { add, block, pole, grid, rod, round } = kit
  add(
    cloth(new PlaneGeometry(3.13, 2.532), 'rug').rotateX(-pi / 2),
    ['domestic', 17, [1.17, 1.1, 1.038]],
    -0.024,
    y + 0.007,
    3.602,
  )
  // Pull the sofa forward within its footprint to clear the lamp stand.
  const brocade: Surface = ['domestic', 17, [0.89, 0.928, 0.864]]
  for (const z of [2.753, 4.161])
    for (const x of [-1.835, -1.427])
      pole(oak, x, y + 0.089, z, 0.049, 0.173, 0.031)
  add(padded(0.617, 0.258, 1.796, 0.047), brocade, -1.62, y + 0.252, 3.422)
  for (const [i, z] of [2.946, 3.433, 3.92].entries()) {
    add(
      padded(0.533, 0.169, 0.491, 0.068).rotateZ(i === 1 ? 0.029 : -0.017),
      brocade,
      -1.522,
      y + 0.428,
      z,
    )
    add(
      padded(0.241, 0.635, 0.512, 0.116).rotateZ(0.128),
      brocade,
      -1.793,
      y + 0.753,
      z,
    )
    for (const h of [0.726, 0.909])
      round(shadow, -1.667 - (h - 0.711) * 0.123, y + h, z, 0.009, 0.013, 0.013)
    block(oak, -1.254, y + 0.408, z, 0.009, 0.01, 0.385)
  }
  for (const z of [2.659, 4.211]) {
    add(padded(0.672, 0.399, 0.195, 0.086), brocade, -1.588, y + 0.452, z)
    add(padded(0.683, 0.185, 0.21, 0.091), brocade, -1.594, y + 0.631, z)
  }
  floorLamp(kit, 1.491, 4.61)
  floorLamp(kit, -1.574, 4.611)

  // Heavy lined drapes. The narrow break between the panels catches daylight.
  const wine: Surface = ['rose', 17, [0.525, 0.232, 0.199], 3, 2]
  rod(brass, [-1.404, y + 2.81, 4.862], [1.176, y + 2.81, 4.862], 0.021)
  block(shadow, -0.116, y + 1.858, 4.984, 2.298, 1.881, 0.017)
  block(
    ['cream', 18, [0.983, 0.792, 0.544]],
    -0.12,
    y + 1.94,
    4.952,
    0.08,
    1.636,
    0.015,
  )
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++)
      add(
        new TorusGeometry(0.036, 0.007, 4, 10),
        brass,
        -0.12 + s * (0.042 + i * 0.141),
        y + 2.8,
        4.863,
        pi / 2,
      )
    grid(wine, 88, 12, (u, v) => {
      const a = 16 * pi * u + 0.24 * v * Math.sin(14 * u)
      const fold = 0.057 * Math.cos(a) + 0.012 * Math.sin(2 * a)
      return [
        -0.12 +
          s * (0.003 + 1.173 * u + 0.013 * v * v + 0.006 * Math.sin(v * 5)),
        y + 2.777 - 2.662 * v + 0.004 * v * Math.cos(a),
        4.843 + fold * (0.83 + 0.17 * v) - 0.037 * v * v,
      ]
    })
  }
  // Timber console TV. The original dark screen sits behind the proud bezel.
  for (const x of [1.434, 1.868])
    for (const z of [2.663, 3.416])
      pole(oak, x, y + 0.128, z, 0.042, 0.244, 0.026)
  block(oak, 1.664, y + 0.71, 3.047, 0.621, 1.009, 1.035)
  for (const h of [0.21, 1.223])
    block(oak, 1.649, y + h, 3.047, 0.665, 0.059, 1.077)
  block(shadow, 1.333, y + 0.794, 2.968, 0.043, 0.713, 0.819)
  block(black, 1.303, y + 0.794, 2.968, 0.028, 0.638, 0.752)
  block(shadow, 1.326, y + 0.782, 3.457, 0.056, 0.731, 0.16)
  for (const h of [0.709, 0.936]) {
    for (const [offset, r] of [
      [0.0, 0.065],
      [0.02, 0.055],
    ]) {
      add(
        new CylinderGeometry(r, r, 0.026, 18).rotateZ(pi / 2),
        offset ? black : brass,
        1.291 - offset,
        y + h,
        3.457,
      )
    }
    add(
      new BoxGeometry(0.014, 0.089, 0.017).rotateX(h > 0.8 ? 0.48 : -0.41),
      oak,
      1.249,
      y + h,
      3.457,
    )
  }
  for (let i = 0; i < 23; i++)
    block(shadow, 1.348, y + 0.332, 2.59 + i * 0.04, 0.019, 0.097, 0.015)
  for (const side of [-1, 1])
    rod(
      steel,
      [1.717, y + 1.284, 3.02],
      [1.745, y + 1.746, 3.02 + side * 0.337],
      0.006,
    )
  round(black, 1.717, y + 1.264, 3.02, 0.083, 0.055, 0.083)

  // Low table, bevelled edge, turned legs and a tea ring on the varnish.
  for (const x of [-1.08, -0.06])
    for (const z of [3.54, 4.02])
      add(
        turn(
          [
            [0.032, 0],
            [0.043, 0.018],
            [0.028, 0.05],
            [0.022, 0.218],
            [0.047, 0.27],
            [0.039, 0.311],
            [0.052, 0.335],
            [0.05, 0.421],
          ],
          12,
        ),
        oak,
        x,
        y + 0.008,
        z,
      )
  block(oak, -0.57, y + 0.409, 3.782, 1.108, 0.099, 0.548)
  block(shadow, -0.57, y + 0.463, 3.782, 1.203, 0.042, 0.662)
  block(oak, -0.57, y + 0.503, 3.782, 1.249, 0.044, 0.687)
  for (const z of [3.438, 4.126])
    rod(oak, [-1.193, y + 0.498, z], [0.053, y + 0.498, z], 0.023)
  for (const x of [-1.192, 0.052])
    rod(oak, [x, y + 0.498, 3.443], [x, y + 0.498, 4.121], 0.022)
  // Keep the handwriting and left-to-right orientation of the evidence image.
  const angle = pi - 0.09
  block(
    ['timber', 17, [0.657, 0.341, 0.298]],
    -0.58,
    y + 0.534,
    3.78,
    0.441,
    0.016,
    0.29,
    angle,
  )
  for (const side of [-1, 1]) {
    block(
      porcelain,
      -0.58 + side * 0.105,
      y + 0.557,
      3.78 + side * 0.009,
      0.21,
      0.031,
      0.261,
      angle,
    )
  }
  grid(['diary', 17, [1.07, 1.06, 1.04]], 32, 4, (u, v) => {
    const a = (u - 0.5) * 0.422,
      b = (v - 0.5) * 0.266
    const lift = 0.019 * Math.sin(pi * Math.pow(Math.abs(2 * u - 1), 0.61))
    return [
      -0.58 + Math.cos(angle) * a + Math.sin(angle) * b,
      y + 0.574 + lift,
      3.78 - Math.sin(angle) * a + Math.cos(angle) * b,
    ]
  })
  add(
    turn([
      [0, 0],
      [0.063, 0],
      [0.093, 0.016],
      [0.092, 0.021],
      [0.061, 0.01],
      [0, 0.01],
    ]),
    porcelain,
    -0.159,
    y + 0.526,
    3.734,
  )
  cup(kit, -0.16, y + 0.537, 3.733, -0.428)
  add(
    new TorusGeometry(0.036, 0.0014, 4, 24, 5.31).rotateX(pi / 2),
    oak,
    -0.224,
    y + 0.526,
    3.91,
  )
}
