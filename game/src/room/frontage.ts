import {
  BoxGeometry,
  CylinderGeometry,
  PlaneGeometry,
  SphereGeometry,
  type BufferGeometry,
} from 'three'
import type { Kit } from './verandah.ts'
import type { Surface } from './build.ts'
import { groundY, portico } from './layout.ts'

const street = groundY - 2.55
const pi = Math.PI
// Coordinates on the approved 850 x 478 composition. Each exposed face of
// the gateposts uses the actual weathered render rather than a stretched tread.
function stoneMap(
  g: BufferGeometry,
  l: number,
  t: number,
  w: number,
  h: number,
) {
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      (l + w * uv.getX(i)) / 850,
      1 - (t + h * (1 - uv.getY(i))) / 478,
    )
  return g
}

export function frontage({ add, block }: Kit) {
  const stone: Surface = ['marble', 20, [0.63, 0.54, 0.47], 4, 2]
  const iron: Surface = ['timber', 20, [0.49, 0.42, 0.38]]
  const rust: Surface = ['timber', 20, [1.48, 1.1, 0.82]]
  const plaster: Surface = ['lodge', 20, [1.21, 1.16, 1.12]]
  const shaft = (
    x: number,
    y: number,
    z: number,
    rt: number,
    rb: number,
    h: number,
    s: Surface = iron,
    n = 8,
  ) => add(new CylinderGeometry(rt, rb, h, n), s, x, street + y, z)

  // Extend the dusk sky above the roof and the edges of the street.
  // The distant hemisphere shares the upper edge colour with both panoramas.
  const sky = new SphereGeometry(25, 28, 10, 0, 2 * pi, 0, pi * 0.5)
  add(sky, ['lodge', 30], 12, 1.9, 1)
  // Real depth for the portico and ironwork. Project from the first stop on
  // Grey Street, so the original cracks stay registered round each column.
  function project(
    g: BufferGeometry,
    x: number,
    h: number,
    z: number,
    light = 1,
  ) {
    const p = g.attributes.position,
      uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) {
      const k = (15.55 - 4.025) / (15.55 - x - p.getX(i))
      const a = 1.14 + (z + p.getZ(i) - 1.14) * k
      const b = -1.09 + (h + p.getY(i) + 1.09) * k
      uv.setXY(i, (540 + (1 - a) / 0.041) / 850, 1 - (310 - b / 0.041) / 478)
    }
    add(g, ['lodge', 20, [light, light, light]], x, groundY + h, z)
  }
  for (const side of [-1, 1]) {
    for (const d of [portico.offset, 1.91]) {
      const z = 1 + d * side
      project(new CylinderGeometry(0.195, 0.229, 3.39, 20), portico.x, 1.64, z)
      for (const [h, r, t] of [
        [0.15, portico.baseRadius - 0.013, 0.24],
        [0.31, 0.244, 0.08],
        [3.21, 0.237, 0.09],
        [3.31, 0.27, 0.12],
        [3.44, 0.315, 0.15],
      ]) {
        project(
          new CylinderGeometry(r, r + 0.013, t, 16),
          portico.x,
          h,
          z,
          h < 0.3 ? 0.68 : 1.07,
        )
      }
    }
    for (const [h, w, depth] of [
      [0.27, 0.58, 0.52],
      [3.55, 0.81, 0.58],
      [3.68, 0.88, 0.61],
    ]) {
      project(new BoxGeometry(depth, 0.12, w), 4.13, h, 1 + side * 1.68, 0.87)
    }
  }
  // Cast-iron supports and projecting lips beneath the two balconies.
  for (const z of [-2.23, -4.68, -7.09, -9.25]) {
    project(new CylinderGeometry(0.083, 0.087, 6.45, 10), 4.17, 3.67, z)
    for (const base of [3.38, 6.85]) {
      project(
        new CylinderGeometry(0.158, 0.079, 0.38, 10),
        4.17,
        base - 0.13,
        z,
      )
      project(
        new CylinderGeometry(0.168, 0.18, 0.086, 10),
        4.17,
        base + 0.022,
        z,
      )
    }
  }
  for (const h of [3.39, 6.88])
    project(new BoxGeometry(0.47, 0.22, 7.28), 4.24, h, -5.58)
  project(new BoxGeometry(0.39, 0.17, 5.64), 4.21, 3.84, 1, 0.7)
  project(new BoxGeometry(0.324, 1.18, 4.39), 4.36, 4.28, 1, 1.07)
  for (const h of [3.69, 4.87])
    project(new BoxGeometry(0.52, 0.058, 4.57), 4.33, h, 1, 0.75)

  for (let j = 0; j < 17; j++) {
    const x = 4 + (j + 0.5) * 0.33,
      h = groundY - j * 0.15
    const row = 312 + j * 7.4
    const width = 121 + j * 1.56
    // Offset the stone samples along the flight so the same veins do not
    // repeat on adjacent risers. Corners darken at the wall in the shader.
    const slab = new BoxGeometry(0.334, 0.156, 3.25)
    const uv = slab.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i)
      uv.setXY(
        i,
        (540 + (u - 0.5) * width) / 850,
        1 - (row + 3.7 * (1 - v) + (i < 4 ? 2 : -2)) / 478,
      )
    }
    add(slab, ['lodge', 20, [1.28, 1.34, 1.39]], x, h - 0.079, 1)
    const lip = stoneMap(
      new BoxGeometry(0.071, 0.032, 3.29),
      542 - width / 2,
      row - 1,
      width,
      2.6,
    )
    add(lip, ['lodge', 20, [1.35, 1.33, 1.25]], x + 0.15, h - 0.015, 1)
    for (const side of [-1, 1]) {
      const z = 1 + side * 1.76
      const face = stoneMap(
        new BoxGeometry(0.334, 1.03, 0.28),
        352 + 3 * (j % 3),
        338 + (j % 5) * 7,
        20,
        65,
      )
      add(face, plaster, x, h + 0.3, z)
    }
  }
  for (const side of [-1, 1]) {
    const wall = 1 + side * 1.76,
      z = 1 + side * 1.96
    for (const [offset, w, h] of [
      [-0.15, 0.34, 0.064],
      [-0.084, 0.37, 0.09],
      [0, 0.414, 0.091],
      [0.065, 0.38, 0.054],
    ]) {
      const cap = new BoxGeometry(6.2, h, w).rotateZ(-Math.atan2(0.15, 0.33))
      add(cap, stone, 6.805, groundY - 0.36 + offset, wall)
    }
    for (const [h, w, t, v, dy] of [
      [0.14, 0.68, 0.28, 424, 28],
      [0.308, 0.64, 0.055, 416, 8],
      [0.369, 0.595, 0.077, 409, 9],
      [0.997, 0.54, 1.189, 337, 80],
      [1.6, 0.576, 0.065, 330, 8],
      [1.671, 0.649, 0.092, 323, 11],
      [1.746, 0.711, 0.076, 313, 8],
      [1.806, 0.746, 0.047, 309, 5],
      [1.871, 0.56, 0.091, 300, 8],
      [1.949, 0.434, 0.075, 295, 8],
      [2.014, 0.285, 0.067, 290, 5],
    ]) {
      const cube = stoneMap(
        new BoxGeometry(w, t, w),
        side > 0 ? 351 : 663,
        v,
        38,
        dy,
      )
      add(cube, plaster, 9.68, street + h, z)
    }
    add(
      stoneMap(new CylinderGeometry(0.119, 0.16, 0.119, 16), 352, 330, 34, 8),
      plaster,
      9.68,
      street + 2.096,
      z,
    )
    add(
      stoneMap(new SphereGeometry(0.155, 18, 12), 352, 342, 37, 32),
      plaster,
      9.68,
      street + 2.24,
      z,
    )
    for (let j = 0; j < 45; j++) {
      const d = z + side * (0.43 + j * 0.146)
      const height = 1.38 + 0.014 * Math.sin(j * 16)
      shaft(9.72, height / 2, d, 0.015, 0.021, height)
      shaft(9.72, height + 0.034, d, 0.039, 0.024, 0.079, rust, 5)
      shaft(9.72, height + 0.155, d, 0.001, 0.049, 0.174, rust, 5)
      if (j % 7 === 6) shaft(9.72, 0.67, d, 0.046, 0.054, 1.34)
    }
    for (const h of [0.19, 1.14, 1.334])
      block(iron, 9.72, street + h, z + side * 3.6, 0.056, 0.046, 6.56)
    // Garden below the stairs and layers of roses behind the railings.
    block(
      ['timber', 20, [0.63, 0.59, 0.47], 6, 5],
      6.8,
      street - 0.061,
      1 + 5.55 * side,
      5.78,
      0.102,
      7.33,
    )
    for (const [x, d, w, h, a] of [
      [4.95, 4.14, 4.66, 4.21, 0.04],
      [5.53, 5.24, 3.48, 4.78, 0.07],
      [5.36, 6.32, 4.94, 4.39, -0.22],
      [6.47, 3.65, 3.32, 3.18, 0.22],
      [6.69, 5.92, 4.21, 3.43, -0.24],
      [7.62, 2.99, 2.01, 2.24, 0.26],
      [7.81, 7.47, 4.75, 2.51, -0.39],
      [8.32, 4.8, 3.16, 2.18, 0.01],
      [8.88, 3.21, 2.35, 1.77, -0.22],
      [9.13, 5.88, 3.45, 1.4, 0.31],
      [9.21, 3.97, 2.76, 1.03, -0.32],
    ]) {
      const g = new PlaneGeometry(w, h * (side > 0 ? 1.05 : 0.96), 7, 3)
      const pos = g.attributes.position
      for (let i = 0; i < pos.count; i++)
        pos.setZ(
          i,
          0.24 * Math.sin(2.4 * pos.getX(i) + d) + pos.getY(i) * 0.105,
        )
      if (side < 0 !== (Math.floor(x) % 2 === 0)) g.scale(-1, 1, 1)
      add(
        g,
        ['hedge', 29],
        x,
        street + h / 2 - 0.068,
        1 + side * d,
        pi / 2 + side * a,
      )
    }
  }
}
