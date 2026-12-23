import {
  BoxGeometry,
  CylinderGeometry,
  PlaneGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three'
import { groundY as y } from './layout.ts'
import type { Surface } from './build.ts'
import type { Kit } from './verandah.ts'

const pi = Math.PI
const rust: Surface = ['timber', 19, [0.51, 0.47, 0.41]]
const zinc: Surface = ['marble', 19, [0.46, 0.46, 0.42]]
const wood: Surface = ['weathering', 19, [0.86, 0.76, 0.68]]
const paint: Surface = ['weathering', 19, [0.62, 0.66, 0.57]]
const metal: Surface = ['weathering', 19, [1.1, 1.146, 1.18]]

// Each material has its own inset in the same sheet. Reverse alternate
// panels so long runs meet at the same marks in the grain.
export function weathered(
  g: BufferGeometry,
  tile: 'zinc' | 'boards' | 'paint' | 'litter',
  start = 0,
  end = 1,
) {
  const uv = g.attributes.uv
  const l = tile === 'boards' || tile === 'litter' ? 0.511 : 0.011
  const b = tile === 'zinc' || tile === 'boards' ? 0.511 : 0.011
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      l + 0.478 * (start + (end - start) * uv.getX(i)),
      b + 0.478 * uv.getY(i),
    )
  return g
}

export function shed({ add, block, pole, rod }: Kit) {
  // Shallow corrugations share vertices along each face. Keep the front
  // inside the hammer head, including the high points of the sheet.
  function sheet(
    x: number,
    z: number,
    width: number,
    angle: number,
    reverse: boolean,
  ) {
    const panel = new PlaneGeometry(width, 2.38, 54)
    const pos = panel.attributes.position
    for (let i = 0; i < pos.count; i++)
      pos.setZ(i, 0.012 * Math.cos(((i % 55) * pi) / 3))
    panel.computeVertexNormals()
    add(
      weathered(panel, 'zinc', +reverse, +!reverse),
      metal,
      x,
      y + 1.165,
      z,
      angle,
    )
  }
  block(rust, -12.78, y + 1.12, -0.455, 2.81, 2.25, 4.75)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++)
      sheet(
        -13.5 + j * 1.44,
        -0.455 + side * 2.406,
        1.44,
        side > 0 ? 0 : pi,
        !!j,
      )
    for (let j = 0; j < 3; j++)
      sheet(
        -12.78 + side * 1.44,
        -2.055 + j * 1.6,
        1.6,
        (side * pi) / 2,
        j === 1,
      )
    for (const z of [-2.855, 1.946])
      block(zinc, -12.78 + side * 1.44, y + 1.121, z, 0.054, 2.26, 0.064)
  }
  for (const h of [0.21, 1.13, 2.08])
    for (let i = 0; i < 9; i++)
      add(
        new CylinderGeometry(0.009, 0.011, 0.035, 6).rotateX(pi / 2),
        rust,
        -14.06 + 0.32 * i,
        y + h,
        1.958,
      )
  // Lean-to roof and folded edge.
  const slope = -0.087
  for (let i = 0; i < 3; i++) {
    const roof = new PlaneGeometry(1.75, 3.23, 36)
    const pos = roof.attributes.position
    for (let j = 0; j < pos.count; j++)
      pos.setZ(j, 0.013 * Math.cos(((j % 37) * pi) / 2))
    roof.computeVertexNormals()
    add(
      weathered(roof, 'zinc', i % 2, 1 - (i % 2))
        .rotateX(-pi / 2)
        .rotateY(pi / 2)
        .rotateZ(slope),
      metal,
      -12.78,
      y + 2.417,
      -2.2 + i * 1.75,
    )
  }
  for (const side of [-1, 1]) {
    block(
      rust,
      -12.78 + side * 1.576,
      y + 2.311 - side * 0.136,
      -0.45,
      0.072,
      0.222,
      5.19,
    )
    add(
      new BoxGeometry(3.23, 0.13, 0.064).rotateZ(slope),
      zinc,
      -12.78,
      y + 2.383,
      -0.45 + side * 2.618,
    )
  }
  add(
    new BoxGeometry(2.78, 0.31, 4.745).rotateZ(slope),
    rust,
    -12.78,
    y + 2.234,
    -0.455,
  )
  // Ledged door, strap hinges, hasp and a loose ring pull.
  block(rust, -13.055, y + 1.025, 1.984, 1.139, 2.088, 0.026)
  add(
    weathered(new BoxGeometry(1.013, 2.012, 0.036), 'boards'),
    ['weathering', 19, [0.94, 0.776, 0.616]],
    -13.055,
    y + 1.025,
    2.011,
  )
  for (const x of [-13.61, -12.5])
    add(
      weathered(new BoxGeometry(0.095, 2.139, 0.096), 'paint', 0.31, 0.39),
      paint,
      x,
      y + 1.063,
      2.034,
    )
  const cedar: Surface = ['timber', 19, [1.28, 1.13, 0.92]]
  add(
    new BoxGeometry(0.093, 1.819, 0.054).rotateZ(-0.52),
    cedar,
    -13.055,
    y + 1.002,
    2.061,
  )
  for (const h of [0.197, 1.81]) {
    block(cedar, -13.055, y + h, 2.067, 0.998, 0.129, 0.075)
    block(rust, -13.37, y + h, 2.116, 0.451, 0.054, 0.022)
    pole(zinc, -13.56, y + h, 2.124, 0.021, 0.109)
    for (let i = 0; i < 3; i++)
      block(zinc, -13.48 + i * 0.14, y + h, 2.13, 0.016, 0.016, 0.012)
  }
  block(rust, -12.596, y + 1.002, 2.089, 0.276, 0.064, 0.03)
  block(zinc, -12.547, y + 1.003, 2.118, 0.059, 0.084, 0.029)
  add(new TorusGeometry(0.046, 0.008, 5, 16), zinc, -12.675, y + 0.954, 2.119)
  // Low, dark pen behind the wire. Litter, roost, nesting boxes and a
  // galvanised poultry drinker are entirely within the existing footprint.
  const litter: Surface = ['weathering', 19, [0.84, 0.79, 0.73]]
  for (let i = 0; i < 2; i++)
    add(
      weathered(new PlaneGeometry(1.57, 1.86), 'litter', i, 1 - i).rotateX(
        -pi / 2,
      ),
      litter,
      -10.546,
      y + 0.019,
      -0.555 + 1.86 * i,
    )
  for (const x of [-11.289, -9.756]) {
    for (const z of [-1.42, 2.228])
      block(cedar, x, y + 0.694, z, 0.092, 1.396, 0.091)
    for (const h of [0.084, 1.31])
      block(cedar, x, y + h, 0.39, 0.106, 0.102, 3.735)
    add(
      new BoxGeometry(0.071, 0.61, 0.062).rotateZ(x < -11 ? -0.77 : 0.77),
      cedar,
      x + (x < -11 ? 0.212 : -0.212),
      y + 1.09,
      2.191,
    )
  }
  for (const h of [0.082, 0.663, 1.321])
    block(cedar, -10.525, y + h, 2.23, 1.642, 0.094, 0.093)
  for (const z of [-0.496, 1.454])
    add(
      weathered(new BoxGeometry(1.95, 0.051, 1.845), 'zinc').rotateY(pi / 2),
      metal,
      -10.525,
      y + 1.412,
      z,
    )
  for (let i = 0; i < 2; i++)
    add(
      weathered(new BoxGeometry(1.85, 1.32, 0.051), 'boards', i, 1 - i),
      wood,
      -9.736,
      y + 0.67,
      -0.55 + i * 1.85,
      pi / 2,
    )
  add(
    weathered(new BoxGeometry(1.537, 1.325, 0.05), 'boards'),
    wood,
    -10.53,
    y + 0.662,
    -1.41,
  )
  block(rust, -10.53, y + 0.335, -0.741, 1.474, 0.652, 0.084)
  for (const h of [0.14, 0.66])
    block(cedar, -10.53, y + h, -0.44, 1.46, 0.06, 0.654)
  for (const x of [-11.22, -10.76, -10.3, -9.84])
    block(cedar, x, y + 0.41, -0.44, 0.043, 0.53, 0.626)
  rod(cedar, [-11.27, y + 0.56, 0.49], [-9.784, y + 0.56, 0.49], 0.043)
  const x = -10.17,
    z = 1.67
  pole(rust, x, y + 0.077, z, 0.204, 0.084)
  pole(zinc, x, y + 0.104, z, 0.212, 0.024)
  pole(zinc, x, y + 0.29, z, 0.124, 0.372, 0.146)
  pole(zinc, x, y + 0.499, z, 0.057, 0.052, 0.135)
  add(new TorusGeometry(0.048, 0.006, 4, 12), rust, x, y + 0.536, z)
  add(new PlaneGeometry(1.54, 1.256), ['marble', 34], -10.524, y + 0.696, 2.248)
}

// Cut through the photographic gate in the boundary wall. The leaf swings
// out into the lane, past the yard's walking limit even at the hinge.
export function laneGate({ add, block, pole }: Kit) {
  const left = 6.803,
    right = 5.51
  const yaw = 2.47
  for (const [z, w] of [
    [7.646, 1.56],
    [5.077, 0.788],
  ]) {
    add(
      weathered(new BoxGeometry(w, 2.013, 0.038), 'boards', 0, w / 1.56),
      wood,
      -15.349,
      y + 1.003,
      z,
      pi / 2,
    )
    for (const h of [0.294, 1.119, 1.865])
      block(woodRail, -15.302, y + h, z, 0.064, 0.073, w)
  }
  for (const z of [left, right]) {
    add(
      weathered(new BoxGeometry(0.179, 2.29, 0.164), 'boards', 0.1, 0.21),
      wood,
      -15.36,
      y + 1.14,
      z,
    )
    block(rust, -15.36, y + 2.29, z, 0.2, 0.044, 0.185)
  }
  for (const [z, scale, yaw] of [
    [5.24, 1.86, 1.51],
    [7.29, 1.37, 1.81],
    [7.86, 1.77, 0.97],
  ]) {
    add(
      new PlaneGeometry(scale, 1.09).rotateZ(pi),
      ['hedge', 35],
      -15.115,
      y + 2.312,
      z,
      yaw,
    )
  }
  block(woodRail, -15.372, y + 2.135, 6.156, 0.142, 0.125, 1.345)
  function leaf(
    g: BufferGeometry,
    s: Surface,
    u: number,
    h: number,
    depth = 0,
  ) {
    add(
      g,
      s,
      -15.355 + Math.cos(yaw) * u + Math.sin(yaw) * depth,
      y + h,
      left - 0.105 - Math.sin(yaw) * u + Math.cos(yaw) * depth,
      yaw,
    )
  }
  for (let i = 0; i < 8; i++) {
    const height = 1.888 + 0.028 * Math.sin(4.1 * i)
    leaf(
      weathered(
        new BoxGeometry(0.133, height, 0.051),
        'boards',
        i / 10,
        (i + 1) / 10,
      ),
      wood,
      i * 0.137 + 0.069,
      0.07 + height / 2,
    )
  }
  leaf(
    new BoxGeometry(0.098, 1.672, 0.052).rotateZ(-0.549),
    woodRail,
    0.546,
    0.98,
    0.054,
  )
  for (const h of [0.204, 1.763]) {
    leaf(new BoxGeometry(1.09, 0.115, 0.077), woodRail, 0.544, h, 0.073)
    leaf(new BoxGeometry(0.456, 0.061, 0.018), rust, 0.178, h, 0.114)
    for (const u of [0.061, 0.204, 0.349, 0.994])
      leaf(
        new CylinderGeometry(0.014, 0.014, 0.022, 6).rotateX(pi / 2),
        zinc,
        u,
        h,
        0.125,
      )
    pole(rust, -15.294, y + h, left - 0.098, 0.024, 0.142)
  }
  leaf(new BoxGeometry(0.172, 0.06, 0.026), rust, 1.029, 1.044, 0.056)
  leaf(new TorusGeometry(0.049, 0.008, 5, 15), rust, 1.033, 1.002, 0.085)
  // Across the gap the opposite wall and dusty lane recede independently.
  for (let j = 0; j < 5; j++) {
    const g = new PlaneGeometry(3.14, 3.53)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        0.243 + 0.16 * (j % 2 ? 1 - uv.getX(i) : uv.getX(i)),
        0.426 + 0.204 * uv.getY(i),
      )
    add(
      g,
      ['yard', 19, [1.05, 1.09, 1.14]],
      -19.36,
      y + 1.753,
      0.08 + j * 3.14,
      pi / 2,
    )
    block(woodRail, -19.34, y + 3.522, 0.08 + j * 3.14, 0.214, 0.09, 3.142)
  }
  for (let i = 0; i < 5; i++) {
    const g = new PlaneGeometry(4.08, 3.63)
    const uv = g.attributes.uv
    for (let k = 0; k < uv.count; k++)
      uv.setXY(
        k,
        0.315 + 0.21 * uv.getX(k),
        0.039 + 0.303 * (i % 2 ? uv.getY(k) : 1 - uv.getY(k)),
      )
    add(
      g.rotateX(-pi / 2),
      ['yard', 19, [0.81, 0.94, 1.24]],
      -17.42,
      y - 0.007,
      6 + (i - 2) * 3.63,
    )
  }
  for (const z of [5.04, 7.15]) {
    block(rust, -17.43, y + 0.004, z, 4.04, 0.018, 0.064)
  }
}
const woodRail: Surface = ['timber', 19, [1.34, 1.31, 1.22]]
