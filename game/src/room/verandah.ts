import { weathered } from './outbuildings.ts'
import { rearGarden } from './yard.ts'
import {
  BoxGeometry,
  PlaneGeometry,
  SphereGeometry,
  type BufferGeometry,
} from 'three'
import type { Surface } from './build.ts'

type Point = [number, number, number]
export interface Kit {
  rod(s: Surface, a: number[], b: number[], r: number): void
  round(
    s: Surface,
    x: number,
    y: number,
    z: number,
    r: number,
    h?: number,
    d?: number,
  ): void
  add(g: BufferGeometry, s: Surface, ...args: [...Point, number?]): void
  block(s: Surface, ...args: [...Point, number, number, number, number?]): void
  pole(s: Surface, ...args: [...Point, number, number, number?]): void
  grid(
    s: Surface,
    cols: number,
    rows: number,
    point: (u: number, v: number) => Point,
  ): void
}

const iron: Surface = ['timber', 15, [0.48, 0.5, 0.46]]
const timber: Surface = ['timber', 15, [1.39, 1.26, 1.13]]
const render: Surface = ['cream', 15, [0.94, 0.82, 0.69]]
const trim: Surface = ['cream', 15, [1.04, 0.97, 0.81]]
const green: Surface = ['timber', 15, [0.67, 0.82, 0.69]]
const pi = Math.PI

export function verandah(kit: Kit) {
  const { add, block, pole, grid } = kit
  rearGarden(kit)
  // Continue the front panorama around the return. Split the rear plate at
  // the foot of the fence so the path recedes on the ground under the stairs.
  grid(['street', 10], 64, 10, (u, v) => {
    const a = -pi / 2 + u * 4.65
    // Straighten the last stretch so the terrace row joins the yard behind
    // the trees rather than repeating at the corner of the verandah.
    const tail = Math.max(0, a - pi / 2)
    return [
      1.95 + 11.5 * (Math.cos(Math.min(a, pi / 2)) - tail),
      7.19 - 10.65 * v - Math.min(1, tail) * 1.84 * v,
      1.48 + 11.5 * Math.sin(Math.min(a, pi / 2)),
    ]
  })
  const rear = new PlaneGeometry(19, 6.39)
  const path = new PlaneGeometry(19, 8.04, 1, 16)
    .rotateX(-pi / 2)
    .rotateY(pi / 2)
  for (const g of [rear, path]) {
    const uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i)
      if (g === rear) uv.setXY(i, u, 0.403 + 0.597 * v)
      else uv.setXY(i, 1 - u, 0.403 * v)
    }
  }
  // Continue the sky above the horizon without repeating roofs.
  add(new PlaneGeometry(23, 5.5), ['cream', 27], -15.42, 5.66, 5.97, -pi / 2)
  add(rear, ['yard', 26], -15.4, -0.265, 5.97, -pi / 2)
  // Continue the far edge into the return fence.
  block(green, -8.7, -2.44, 11.9, 8.95, 2.1, 0.125)
  for (let j = 0; j < 58; j++)
    block(
      timber,
      -13.08 + j * 0.157,
      -2.44,
      11.82,
      0.153,
      2.12 + 0.05 * Math.cos(j * 6.9),
      0.027,
    )
  for (const x of [-11.6, -9.13, -6.8, -4.46])
    block(green, x, -2.4, 11.728, 0.13, 2.21, 0.15)
  add(path, ['yard', 24], -11.38, -3.465, 5.97)
  // Surrounds under the street and above the roofline.
  add(
    new PlaneGeometry(38, 32).rotateX(-pi / 2),
    ['rug', 16, [0.76, 0.83, 0.63], 12, 10],
    2,
    -3.47,
    1,
  )
  add(new PlaneGeometry(39, 35).rotateX(pi / 2), ['cream', 16], 1, 7.16, 1)
  // Keep the exterior skin clear of the wallpaper even at oblique angles.
  block(render, -4.14, 1.51, 0.58, 0.3, 3.14, 9.04)
  for (const [z, d] of [
    [-1.76, 4.41],
    [3.8, 2.57],
  ])
    block(render, 2.025, 1.51, z, 0.05, 3.14, d)
  block(render, 2.025, 2.945, 1.48, 0.05, 0.43, 2.1)
  block(['cream', 15, render[2], 3, 3], -1.12, 1.51, 5.1, 6.34, 3.14, 0.06)
  // Return the house at the blind end of the front run.
  block(render, 2.96, 1.5, -3.94, 1.98, 3.26, 0.16)
  // Run narrow boards with their grain along the walk. Stagger joins and
  // reverse the grain at the mitre. The slab beneath reads through the gaps.
  function boards(
    front: boolean,
    count: number,
    length: number,
    depth: number,
  ) {
    const width = depth / count
    for (let j = 0; j < count; j++) {
      const offset = (j + 0.5) * width - depth / 2
      const start = (j % 10) / 10
      const parts = front ? 5 : 3
      for (let i = 0; i < parts; i++) {
        const span = length / parts
        const t = (i + 0.5) * span - length / 2
        const plank = weathered(
          new PlaneGeometry(width - 0.003, span - 0.004),
          'boards',
          start,
          start + 0.099,
        )
        const fade = 1.04 + 0.142 * Math.cos(j * 23.13 + i * 1.5)
        add(
          plank.rotateX(-pi / 2),
          ['weathering', 15, [fade, 0.94 * fade, 0.841 * fade]],
          front ? 2.92 + offset : -1.175 + t,
          -0.04,
          front ? 1.48 + t : 6.018 + offset,
          front ? 0 : pi / 2,
        )
      }
    }
  }
  boards(true, 14, 11, 1.945)
  boards(false, 14, 6.25, 1.91)
  block(timber, 2.92, -0.154, 1.48, 1.94, 0.21, 11)
  block(timber, -1.175, -0.154, 6.018, 6.25, 0.21, 1.91)
  block(['timber', 15, timber[2], 1, 8], 2.93, 3.14, 1.48, 1.99, 0.12, 11)
  block(['timber', 15, timber[2], 5, 1], -1.175, 3.14, 6.018, 6.25, 0.12, 1.91)
  // Exposed rafters and flaking edge boards under the awning.
  for (let i = 0; i < 12; i++)
    block(green, 2.92, 3.019, -3.73 + 0.943 * i, 1.83, 0.117, 0.061)
  for (let i = 0; i < 9; i++)
    block(green, -4.12 + 0.91 * i, 3.019, 6.018, 0.061, 0.117, 1.82)
  for (const z of [-2.1, 3.88]) facade(2.05, z, pi / 2)
  for (const x of [0.67, -1.48, -3.38]) facade(x, 5.13, 0)
  // Recessed sashes with projecting stone sills, mouldings and reflected trees.
  function facade(x: number, z: number, yaw: number) {
    function at(u: number, y: number, d: number): Point {
      return [
        x + u * Math.cos(yaw) + d * Math.sin(yaw),
        y,
        z - u * Math.sin(yaw) + d * Math.cos(yaw),
      ]
    }
    function piece(
      s: Surface,
      u: number,
      y: number,
      d: number,
      w: number,
      h: number,
      th: number,
    ) {
      block(s, ...at(u, y, d), w, h, th, yaw)
    }
    for (const side of [-1, 1]) {
      add(
        weathered(
          new BoxGeometry(0.095, 2.035, 0.038),
          'paint',
          side > 0 ? 0.55 : 0.218,
          side > 0 ? 0.64 : 0.311,
        ),
        ['weathering', 15, [0.89, 0.857, 0.79]],
        ...at(side * 0.554, 1.547, 0.094),
        yaw,
      )
    }
    piece(iron, 0, 1.55, 0.012, 1.04, 1.99, 0.022)
    const pane = new PlaneGeometry(0.9, 1.84),
      uv = pane.getAttribute('uv')
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        0.48 + 0.14 * Math.cos(x + z) + uv.getX(i) * 0.093,
        0.24 + uv.getY(i) * 0.72,
      )
    add(pane, ['street', 15, [0.39, 0.46, 0.49]], ...at(0, 1.55, 0.027), yaw)
    for (const side of [-1, 1]) {
      piece(render, side * 0.571, 1.56, 0.049, 0.132, 2.12, 0.101)
      piece(trim, side * 0.627, 1.56, 0.104, 0.032, 2.12, 0.036)
      piece(green, side * 0.48, 1.55, 0.048, 0.063, 1.98, 0.056)
      piece(green, side * 0.452, 1.55, 0.066, 0.018, 1.98, 0.043)
      piece(trim, side * 0.39, 0.42, 0.071, 0.133, 0.218, 0.15)
    }
    for (const y of [0.6, 1.55, 2.49])
      piece(green, 0, y, 0.056, 0.95, 0.074, 0.062)
    piece(green, 0, 1.55, 0.048, 0.026, 1.9, 0.033)
    for (const [y, w, h, d] of [
      [0.54, 1.36, 0.092, 0.21],
      [0.475, 1.28, 0.052, 0.16],
      [2.586, 1.31, 0.126, 0.134],
      [2.671, 1.396, 0.05, 0.191],
      [2.718, 1.46, 0.053, 0.226],
    ])
      piece(trim, 0, y, d * 0.5, w, h, d)
  }
  for (const [h, w, d] of [
    [0.065, 0.2, 0.06],
    [0.18, 0.033, 0.08],
    [2.965, 0.13, 0.12],
    [2.88, 0.042, 0.16],
  ]) {
    block(trim, 2.05, h, -1.73, d, w, 4.29)
    block(trim, 2.05, h, 3.82, d, w, 2.59)
    block(trim, -1.12, h, 5.14, 6.34, w, d)
  }
  for (let j = 0; j < 10; j++) {
    block(render, 2.06, 0.12 + 0.3 * j, 5.125, 0.158, 0.294, 0.134)
  }
  // Bays share a post at the corner. Cast-iron scrolls are open geometry,
  // including the smaller pairs hanging from the roof beam.
  function run(front: boolean, count: number) {
    const length = front ? 10.8 : 8.038,
      span = length / count
    function point(t: number, h: number, d = 0): Point {
      return front ? [3.738 + d, h, 6.88 - t] : [3.738 - t, h, 6.88 + d]
    }
    function bar(
      s: Surface,
      t: number,
      h: number,
      w: number,
      height: number,
      d: number,
    ) {
      block(s, ...point(t, h), front ? d : w, height, front ? w : d)
    }
    function curl(t: number, h: number, sx: number, sy: number) {
      grid(iron, 13, 3, (u, v) => {
        const a = 5.67 * u,
          r = 0.081 + 0.919 * u,
          q = v * pi * 2
        return point(
          t + sx * (r + 0.069 * Math.sin(q)) * Math.sin(a),
          h + sy * (r + 0.059 * Math.sin(q)) * Math.cos(a),
          0.009 * Math.cos(q),
        )
      })
    }
    for (const y of [0.085, 0.21, 0.853, 0.983, 2.86, 2.68])
      bar(iron, length / 2, y, length, 0.033, 0.044)
    bar(iron, length / 2, 1.025, length, 0.06, 0.091)
    bar(green, length / 2, 2.99, length, 0.22, 0.18)
    bar(iron, length / 2, 2.872, length, 0.043, 0.205)
    for (let j = 0; j <= count; j++) {
      const t = j * span
      if (j || front) {
        pole(iron, ...point(t, 1.514), 0.039, 3.14, 0.058)
        for (const y of [0.11, 0.32, 0.956, 1.102, 2.61, 2.73, 2.91])
          pole(iron, ...point(t, y), 0.077, 0.058)
        for (const y of [0.203, 2.75])
          pole(iron, ...point(t, y), 0.061, 0.18, 0.068)
      }
      for (const side of [-1, 1]) {
        if ((!j && side < 0) || (j === count && side > 0)) continue
        curl(t + side * 0.183, 2.513, -side * 0.228, -0.31)
        curl(t + side * 0.377, 2.574, -side * 0.172, -0.145)
      }
    }
    const bays = count * (front ? 6 : 5)
    for (let j = 0; j < bays; j++) {
      const t = ((j + 0.5) * length) / bays
      bar(iron, t, 0.53, 0.022, 0.88, 0.023)
      for (const y of [0.154, 0.535, 0.915, 2.775])
        add(
          new SphereGeometry(1, 6, 4).scale(0.034, 0.047, 0.034),
          iron,
          ...point(t, y),
        )
      for (const side of [-1, 1]) {
        for (const a of [-1, 1])
          curl(t + side * 0.075, 0.535 + a * 0.166, side * 0.118, a * 0.166)
        curl(t + side * 0.066, 2.766, side * 0.108, 0.101)
      }
    }
  }
  run(true, 6)
  run(false, 5)
  // Match the walkable incline in layout.ts.
  const rise = 0.18,
    going = 0.267,
    steps = 19
  for (let i = 1; i <= steps; i++) {
    const x = -4.3 - (i - 0.5) * going,
      y = -0.04 - i * rise
    block(timber, x, y - 0.04, 5.99, 0.282, 0.074, 1.67)
    const offset = (i % 8) * 0.1
    add(
      weathered(
        new PlaneGeometry(0.277, 1.67),
        'boards',
        offset,
        offset + 0.2,
      ).rotateX(-pi / 2),
      ['weathering', 15, [1.22, 1.06, 0.89]],
      x,
      y,
      5.99,
    )
    block(green, x + 0.133, y + 0.054, 5.99, 0.035, 0.14, 1.59)
    block(timber, x - 0.135, y - 0.024, 5.99, 0.017, 0.042, 1.67)
    for (const z of [5.316, 6.755])
      add(
        weathered(
          new BoxGeometry(0.054, 1.066, 0.056),
          'paint',
          offset,
          offset + 0.094,
        ),
        ['weathering', 15, [0.68, 0.657, 0.587]],
        x,
        y + 0.476,
        z,
      )
  }
  const angle = Math.atan2(rise, going)
  for (const z of [5.316, 6.755]) {
    for (const y of [-0.224, 0.066, 0.89]) {
      add(
        new BoxGeometry(
          steps * Math.hypot(rise, going),
          y > 0 ? 0.082 : 0.23,
          0.107,
        ).rotateZ(angle),
        timber,
        -4.3 - (steps * going) / 2,
        y - (steps * rise) / 2,
        z,
      )
    }
    for (const i of [0, steps]) {
      const x = -4.3 - i * going,
        y = -0.04 - i * rise
      block(green, x, y + 0.42, z, 0.15, 1.24, 0.15)
      block(timber, x, y + 1.047, z, 0.19, 0.062, 0.19)
      add(new SphereGeometry(0.08, 12, 8), timber, x, y + 1.131, z)
    }
  }
}
