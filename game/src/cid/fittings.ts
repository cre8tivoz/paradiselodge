import * as T from 'three'
import { timber, type Finish } from './finishes.ts'

export interface Bench {
  box: (
    finish: Finish,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw?: number,
    radius?: number,
    rx?: number,
  ) => void
  cyl: (
    tint: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    top?: number,
    rx?: number,
  ) => void
  solid: (
    geometry: T.BufferGeometry,
    finish: Finish,
    x: number,
    y: number,
    z: number,
    ry?: number,
    rx?: number,
    rz?: number,
  ) => void
  wire: (col: number, r: number, ...points: number[][]) => void
}
const iron = 0x323936,
  brass = 0xb59256,
  ink = 0x202322,
  ivory = 0xdfdac4
const oak = timber(0xc3bcac)
const half = Math.PI / 2

// Keep all the props on the existing benches or within cabinet footprints.
export function intake({ box, cyl, solid }: Bench) {
  // Files and a ledge behind the grille. Leave the low transfer slot open.
  for (const y of [1.26, 1.62, 1.98])
    box(iron, -4.67, y, 0.52, 0.075, 0.034, 1.93)
  for (let i = 0; i < 17; i++) {
    const z = -0.36 + i * 0.109
    const h = 0.21 + ((i * 7) % 5) * 0.021
    box(
      [0x564637, 0x4f584d, 0x5c3331][i % 3],
      -4.663,
      1.64 + h / 2,
      z,
      0.052,
      h,
      0.095,
    )
    box(0x928368, -4.634, 1.78, z, 0.004, 0.074, 0.066)
  }
  for (let i = 0; i < 21; i++)
    box(0x787e74, -4.606, 1.612, -0.39 + i * 0.091, 0.022, 0.765, 0.014)
  for (const y of [1.245, 1.537, 1.945])
    box(iron, -4.59, y, 0.52, 0.031, 0.028, 1.93)
  for (const z of [-0.454, 1.494]) box(oak, -4.603, 1.566, z, 0.14, 1.18, 0.052)
  // Brass bell, stamp pad, turned handle and a pen.
  cyl(iron, -4.375, 1.039, -0.181, 0.103, 0.032, 0.092)
  solid(
    new T.SphereGeometry(0.083, 20, 8, 0, Math.PI * 2, 0, half),
    brass,
    -4.375,
    1.055,
    -0.181,
  )
  cyl(iron, -4.375, 1.146, -0.181, 0.009, 0.03)
  cyl(brass, -4.375, 1.165, -0.181, 0.023, 0.011)
  box(iron, -4.374, 1.045, 1.167, 0.138, 0.043, 0.23, 0, 0.008)
  box(0x502d38, -4.374, 1.068, 1.167, 0.123, 0.006, 0.216)
  box(oak, -4.374, 1.084, 1.17, 0.078, 0.033, 0.16, -0.12, 0.005)
  cyl(0x682413, -4.374, 1.14, 1.17, 0.021, 0.087, 0.035)
  solid(new T.SphereGeometry(0.036, 12, 7), 0x682413, -4.374, 1.182, 1.17)
  box(0x1c3456, -4.31, 1.09, 0.776, 0.016, 0.015, 0.192, -0.13, 0.004)
  for (const z of [-0.39, 0.52, 1.43])
    box(oak, -4.332, 0.51, z, 0.053, 0.87, 0.055)
  for (const y of [0.143, 0.885]) box(oak, -4.332, y, 0.52, 0.054, 0.049, 1.94)
  box(brass, -4.173, 0.985, 0.52, 0.009, 0.012, 2.18)
}

export function teaShelf({ box, cyl, solid, wire }: Bench) {
  // Small porcelain tiles and a power lead. The socket is set into the splashback.
  box(0x918676, -4.762, 1.194, -1.86, 0.046, 0.59, 1.72)
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 12; i++)
      box(
        [0xb9c3b3, 0xc2ccbb, 0xb6c2b7][(i * i + row) % 3],
        -4.736,
        0.986 + row * 0.144,
        -2.648 + i * 0.143,
        0.019,
        0.139,
        0.138,
      )
  box(ivory, -4.709, 1.148, -2.39, 0.035, 0.097, 0.17, 0, 0.009)
  box(iron, -4.66, 1.15, -2.423, 0.078, 0.069, 0.058, 0, 0.012)
  wire(
    ink,
    0.007,
    [-4.626, 1.15, -2.423],
    [-4.6, 0.947, -2.38],
    [-4.63, 0.93, -2.15],
    [-4.55, 0.943, -1.98],
  )
  box(oak, -4.608, 1.52, -1.86, 0.364, 0.042, 1.73)
  for (const z of [-2.55, -1.16]) {
    box(iron, -4.616, 1.482, z, 0.236, 0.029, 0.022)
    box(iron, -4.709, 1.403, z, 0.023, 0.174, 0.026)
    solid(
      new T.BoxGeometry(0.234, 0.022, 0.023),
      iron,
      -4.623,
      1.398,
      z,
      0,
      0,
      0.69,
    )
  }
  for (let i = 0; i < 5; i++) {
    const z = -2.48 + i * 0.174
    const glaze = [0x7a4830, ivory, 0x325050, 0xebe3c4, 0x325050][i]
    cyl(glaze, -4.565, 1.601, z, 0.053, 0.119, 0.045)
    cyl(glaze, -4.565, 1.669, z, 0.035, 0.016)
    solid(
      new T.TorusGeometry(0.037, 0.009, 6, 14),
      glaze,
      -4.565,
      1.606,
      z + 0.054,
      half,
    )
  }
  for (const z of [-1.308, -1.168]) {
    cyl(0x606863, -4.56, 1.631, z, 0.066, 0.18)
    cyl(brass, -4.56, 1.73, z, 0.07, 0.022)
  }
  for (const dz of [-0.193, 0.193])
    box(ink, -4.448, 1.36, -1.9 + dz, 0.169, 0.045, 0.091, 0, 0.014)
  cyl(ink, -4.173, 1.086, -1.9, 0.023, 0.101)
  box(0x971f11, -4.165, 1.152, -1.9, 0.081, 0.03, 0.034, 0, 0.008)
  for (let i = 0; i < 3; i++)
    cyl(ivory, -4.319, 0.926 + i * 0.02, -2.565, 0.089, 0.02, 0.116)
  box(iron, -4.137, 0.891, -1.86, 0.055, 0.022, 1.763)
}

export function recorder({ box, cyl }: Bench) {
  // Twin spools under a smoked cassette door. Controls face the interviewer.
  const x = 3.82,
    z = 2.21
  box(ink, x, 0.827, z, 0.325, 0.094, 0.241, 0, 0.011)
  box(0x6e7069, x, 0.873, z, 0.311, 0.012, 0.227)
  box(iron, x + 0.038, 0.88, z + 0.021, 0.182, 0.014, 0.128)
  box(0x181e21, x + 0.038, 0.888, z + 0.021, 0.158, 0.004, 0.09)
  for (const dx of [-0.038, 0.038]) {
    cyl(0x65392b, x + 0.038 + dx, 0.892, z + 0.021, 0.034, 0.005)
    cyl(ivory, x + 0.038 + dx, 0.895, z + 0.021, 0.019, 0.003)
    cyl(ink, x + 0.038 + dx, 0.897, z + 0.021, 0.009, 0.002)
  }
  for (let i = 0; i < 13; i++)
    box(ink, x - 0.104, 0.881, z - 0.036 + i * 0.01, 0.064, 0.004, 0.005)
  for (let i = 0; i < 6; i++)
    box(
      i === 5 ? 0x992519 : ink,
      x - 0.066 + i * 0.035,
      0.89,
      z - 0.083,
      0.031,
      0.025,
      0.048,
    )
  for (let i = 0; i < 2; i++)
    cyl(iron, x - 0.131 + i * 0.037, 0.889, z - 0.08, 0.014, 0.02)
  box(0x97876d, 3.344, 0.784, 2.148, 0.283, 0.01, 0.329, 0.13)
  box(iron, 3.363, 0.803, 2.273, 0.092, 0.012, 0.024, 0.13)
  box(0x1d3557, 3.563, 0.79, 2.142, 0.013, 0.013, 0.162, -0.26)
  // A high borrowed light on the corridor side, with a deep timber reveal.
  box(iron, 3.475, 2.4, 3.565, 2.47, 0.883, 0.061)
  for (let i = 0; i < 4; i++) {
    const x = 2.594 + i * 0.588
    box(0x879c98, x, 2.405, 3.525, 0.552, 0.758, 0.022)
    for (let j = 0; j < 8; j++)
      box(
        0x767b6a,
        x,
        2.76 - j * 0.085,
        3.471,
        0.561,
        0.019,
        0.081,
        0,
        0,
        -0.46,
      )
    box(oak, x - 0.29, 2.408, 3.46, 0.041, 0.822, 0.153)
  }
  for (const y of [1.994, 2.82]) box(oak, 3.47, y, 3.46, 2.46, 0.061, 0.172)
  box(oak, 4.652, 2.408, 3.46, 0.041, 0.822, 0.153)
  box(iron, 4.544, 1.49, 3.53, 0.02, 0.9, 0.032)
  box(ivory, 4.544, 1.108, 3.49, 0.12, 0.161, 0.061, 0, 0.01)
  box(0x777466, 4.544, 1.11, 3.454, 0.049, 0.072, 0.018)
  for (const x of [2.79, 4.03]) {
    box(iron, x, 0.13, 2.2, 0.029, 0.032, 0.44)
    for (const z of [1.98, 2.42]) box(ink, x, 0.032, z, 0.058, 0.062, 0.058)
  }
  box(iron, 3.41, 0.674, 2.2, 1.246, 0.077, 0.21)
}
