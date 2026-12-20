import {
  SRGBColorSpace,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Texture,
  type Scene,
} from 'three'
import type { Kit } from './verandah.ts'
import type { Surface } from './build.ts'
import { groundY as y, clamp, type Position } from './layout.ts'
const pi = Math.PI
const wood: Surface = ['timber', 17, [1.45, 1.23, 1.03]],
  dark: Surface = ['timber', 17, [0.65, 0.56, 0.54]]
const brass: Surface = ['cream', 17, [0.86, 0.56, 0.24]],
  ivory: Surface = ['cream', 17, [0.96, 0.88, 0.75]]
const plaster: Surface = ['cream', 17, [0.72, 0.64, 0.53], 3, 2],
  enamel: Surface = ['cream', 17, [0.43, 0.54, 0.49]]
const red: Surface = ['rose', 17, [0.71, 0.51, 0.47], 2, 2],
  glow: Surface = ['cream', 18, [1.52, 1.12, 0.66]]
const zinc: Surface = ['marble', 19, [0.59, 0.65, 0.65]],
  paling: Surface = ['timber', 19, [1.57, 1.47, 1.26]]
const stone: Surface = ['marble', 20, [0.93, 0.94, 0.97], 2, 1]
export function lettering() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const labels = [
    'POLICE LINE   •   DO NOT CROSS',
    'ROSIE LODGE  •  MANAGER',
    '1 A',
    'NO SMOKING',
    'MAHONEY’S',
    'RECEPTION',
    'PARLOUR',
    'KITCHEN',
  ]
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  labels.forEach((label, i) => {
    ctx.fillStyle = i === 0 ? '#ffd400' : i === 3 ? '#eee1c2' : '#332119'
    ctx.fillRect(0, i * 64, 1024, 64)
    ctx.font = 'bold 48px ' + (i === 0 ? 'sans-serif' : 'Georgia')
    ctx.fillStyle = i === 0 ? '#111317' : i === 3 ? '#8e3026' : '#efcc8b'
    ctx.save()
    ctx.translate(512, i * 64 + 33)
    ctx.scale((i === 0 ? 790 : 890) / ctx.measureText(label).width, 1)
    ctx.fillText(label, 0, 0)
    ctx.restore()
    if (i === 0) {
      for (const y of [3, 57]) ctx.fillRect(0, y, 1024, 4)
      for (const x of [0, 913]) {
        for (let j = 0; j < 3; j++) {
          ctx.save()
          ctx.translate(x + j * 32 + 18, 7)
          ctx.transform(1, 0, -0.36, 1, 0, 0)
          ctx.fillRect(0, 0, 17, 50)
          ctx.restore()
        }
      }
    }
  })
  return new CanvasTexture(canvas)
}
function patch(
  w: number,
  h: number,
  u: number,
  v: number,
  du: number,
  dv: number,
) {
  const g = new PlaneGeometry(w, h),
    uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, u + du * uv.getX(i), 1 - v - dv * (1 - uv.getY(i)))
  return g
}
export function buildChapter({ add, block, pole, round, rod, grid }: Kit) {
  const sign = (
    i: number,
    x: number,
    h: number,
    z: number,
    w: number,
    t: number,
    angle = 0,
    kind = 17,
  ) => add(patch(w, t, 0, i / 8, 1, 0.125), ['signs', kind], x, h, z, angle)
  const floor = (
    s: Surface,
    x: number,
    h: number,
    z: number,
    w: number,
    d: number,
  ) => add(new PlaneGeometry(w, d).rotateX(-pi / 2), s, x, h, z)
  // A projected frontage cut around a real entrance. X is the outward normal.
  function facade(a: number, b: number, top: number, bottom: number) {
    const k = 0.041
    add(
      patch(
        (b - a) * k,
        (bottom - top) * k,
        a / 850,
        top / 478,
        (b - a) / 850,
        (bottom - top) / 478,
      ),
      ['lodge', 20],
      4.025,
      y + (310 - (top + bottom) / 2) * k,
      1 + (540 - (a + b) / 2) * k,
      pi / 2,
    )
  }
  facade(0, 519, 0, 478)
  facade(561, 850, 0, 478)
  facade(519, 561, 0, 250)
  const street = y - 2.55
  floor(['marble', 20, [0.39, 0.38, 0.365], 7, 12], 12, street, 1, 9.5, 22)
  floor(
    ['marble', 20, [0.273, 0.285, 0.294], 9, 15],
    21.5,
    street - 0.006,
    1,
    9.6,
    22,
  )
  block(stone, 16.567, street - 0.038, 1, 0.26, 0.08, 22)
  for (const z of [-6, -3, 0, 3, 6, 9])
    block(['timber', 20], 15.2, street + 0.002, z, 2.81, 0.004, 0.017)
  block(stone, 13.822, street - 0.036, 1, 0.15, 0.079, 22)
  for (let j = 0; j < 17; j++) {
    const x = 4 + (j + 0.5) * 0.33,
      h = y - j * 0.15
    block(stone, x, h - 0.083, 1, 0.332, 0.16, 3.25)
    block(stone, x + 0.15, h - 0.019, 1, 0.088, 0.042, 3.31)
    for (const z of [-0.76, 2.76])
      block(stone, x, h + 0.31, z, 0.334, 0.98, 0.28)
  }
  for (const z of [-0.76, 2.76]) {
    add(
      new BoxGeometry(6.21, 0.14, 0.395).rotateZ(-Math.atan2(0.15, 0.33)),
      stone,
      6.805,
      y - 0.36,
      z,
    )
    for (const [h, w, t] of [
      [0.8, 0.54, 1.6],
      [0.12, 0.68, 0.24],
      [1.61, 0.73, 0.14],
      [1.82, 0.51, 0.28],
      [2, 0.62, 0.1],
    ])
      block(stone, 9.68, street + h, z, w, t, w)
    for (let j = 0; j < 20; j++)
      pole(
        ['timber', 20],
        9.72,
        street + 0.69,
        z + Math.sign(z) * (0.41 + j * 0.19),
        0.018,
        1.35,
      )
    block(
      ['timber', 20],
      9.72,
      street + 1.31,
      z + Math.sign(z) * 2,
      0.045,
      0.057,
      4,
    )
  }
  // Front porch, return views of the street and parked Commodore.
  const frame: Surface = ['timber', 20, [0.97, 0.76, 0.64]]
  const bevel: Surface = ['timber', 20, [1.85, 1.31, 0.87]]
  for (const z of [-0.01, 2.01]) {
    block(frame, 3, y + 1.3, z, 2, 2.6, 0.27)
    const face = z < 0 ? 0.135 : 1.865
    for (const x of [2.27, 3.07, 3.868]) {
      block(bevel, x, y + 1.193, face, 0.085, 2.39, 0.056)
      for (const h of [0.157, 0.885, 2.08, 2.32])
        block(frame, x, y + h, face, 0.129, 0.076, 0.089)
    }
    for (const h of [0.139, 0.932, 2.111])
      block(bevel, 3, y + h, face, 2, 0.057, 0.035)
    block(frame, 4.054, y + 1.244, z, 0.16, 2.52, 0.226)
    block(bevel, 4.145, y + 1.18, z, 0.028, 2.36, 0.093)
    for (const h of [0.139, 2.305])
      block(bevel, 4.061, y + h, z, 0.225, 0.14, 0.306)
  }
  block(frame, 3, y + 2.5, 1, 2, 0.11, 2)
  block(frame, 4.057, y + 2.403, 1, 0.17, 0.201, 2.165)
  block(bevel, 4.148, y + 2.352, 1, 0.04, 0.033, 2.165)
  // Glazed fanlight over the vestibule, with its radial timber muntins.
  const hub = [4.124, y + 2.474, 1]
  for (let i = 0; i <= 10; i++) {
    const a = (pi * i) / 10
    const spoke = [
      4.124,
      y + 2.474 + 0.866 * Math.sin(a),
      1 + 0.902 * Math.cos(a),
    ]
    rod(frame, hub, spoke, 0.018)
    const end = a + pi / 10
    if (i < 10)
      rod(
        bevel,
        spoke,
        [4.124, y + 2.474 + 0.866 * Math.sin(end), 1 + 0.902 * Math.cos(end)],
        0.047,
      )
  }
  floor(stone, 3.025, y, 1, 2.04, 1.9)
  floor(['rug', 20, [0.57, 0.46, 0.31]], 3.249, y + 0.005, 1, 0.735, 1.165)
  // A continuous street panorama avoids hard corners behind the parked car.
  grid(['street', 20], 80, 4, (u, v) => {
    const a = (u - 0.5) * pi
    return [
      14.65 + 9.15 * Math.cos(a),
      street + 10.29 - 10.76 * v,
      1 + 9.15 * Math.sin(a),
    ]
  })
  for (const z of [-8.15, 10.15])
    add(
      new PlaneGeometry(10.7, 10.76),
      ['street', 20, [0.84, 0.84, 0.84], 0.34, 1],
      9.32,
      street + 4.91,
      z,
    )
  // The shell below the bedroom has a central spine. Leave both ends open.
  floor(
    ['floor', 17, [0.84, 0.69, 0.58], 4.4, 4.3],
    -2.68,
    y,
    -0.55,
    9.54,
    11.3,
  )
  const wall = (
    x: number,
    z: number,
    length: number,
    across = false,
    base = y,
    high = 3.36,
  ) => {
    const angle = across ? pi / 2 : 0
    block(
      ['paper', 17, [0.92, 0.82, 0.66], length / 1.58, high / 1.58],
      x,
      base + high / 2,
      z,
      length,
      high,
      0.12,
      angle,
    )
    for (const [h, t, d] of [
      [0.09, 0.18, 0.205],
      [0.55, 0.81, 0.14],
      [0.98, 0.11, 0.175],
      [1.06, 0.038, 0.22],
      [high - 0.11, 0.14, 0.19],
      [high - 0.23, 0.05, 0.27],
    ]) {
      block(wood, x, base + h, z, length, t, d, angle)
    }
    for (let j = 0.2; j < length; j += 0.46) {
      const a = j - length / 2
      block(
        dark,
        x + (across ? 0 : a),
        base + 0.55,
        z + (across ? a : 0),
        0.041,
        0.72,
        0.165,
        angle,
      )
    }
  }
  for (const x of [-7.42, 2.02]) {
    wall(x, -2.9, 6.58, true)
    wall(x, 3.43, 3.36, true)
    block(wood, x, y + 2.86, 1.07, 0.185, 0.98, 1.43)
    for (const z of [0.34, 1.72]) block(wood, x, y + 1.21, z, 0.21, 2.42, 0.13)
  }
  wall(-2.68, 5.08, 9.51)
  wall(-2.68, -6.19, 9.5)
  for (const z of [-0.89, 2.99]) wall(-5.98, z, 2.83)
  for (const z of [-0.27, 2.27]) wall(-4.58, z, 1.24, true)
  block(wood, -4.58, y + 2.86, 1, 0.21, 1, 1.38)
  wall(-3.66, -2.51, 5.04, true)
  wall(-2.17, -2.54, 5.12, true)
  wall(-1.47, 0, 1.4)
  wall(1.76, 0, 0.51)
  wall(-3.87, 0, 0.5)
  wall(-2.87, 2, 3.47)
  wall(1.43, 2, 1.18)
  wall(-2, 3.57, 3.01, true)
  for (const [x, z, w] of [
    [0.35, 0, 2.18],
    [-0.15, 2, 1.97],
    [-2.91, 0, 1.48],
  ]) {
    block(wood, x, y + 2.94, z, w, 0.84, 0.19)
    block(dark, x, y + 2.49, z, w + 0.13, 0.12, 0.23)
    for (const a of [-1, 1]) {
      const dx = x + (a * w) / 2
      block(wood, dx, y + 1.23, z, 0.157, 2.46, 0.24)
      for (const h of [0.22, 2.28, 2.38])
        block(brass, dx, y + h, z, 0.191, 0.036, 0.28)
    }
  }
  sign(5, 0.35, y + 2.76, 0.108, 1.04, 0.166)
  sign(6, -0.15, y + 2.76, 1.892, 0.88, 0.166, pi)
  sign(7, -4.46, y + 2.57, 1, 0.81, 0.135, pi / 2)
  // Ceiling surrounds the open well. The landing turns to face Room 1A.
  for (const [x, z, w, d] of [
    [-0.06, -0.54, 4.22, 11.24],
    [-5.54, -0.54, 3.78, 11.24],
    [-2.91, 2.54, 1.5, 5.08],
    [-2.91, -5.51, 1.5, 1.31],
  ]) {
    block(plaster, x, -0.086, z, w, 0.157, d)
  }
  floor(['rug', 17, [1, 0.72, 0.63], 1, 4], -1.2, y + 0.005, 1, 5.94, 1.13)
  for (const z of [0.48, 0.55, 1.45, 1.52])
    block(brass, -1.2, y + 0.009, z, 5.9, 0.003, 0.015)
  for (let i = 0; i < 20; i++) {
    const z = -0.1 - (i + 0.5) * 0.2375,
      h = y + (i + 1) * 0.173
    block(wood, -2.91, h - 0.095, z, 1.46, 0.19, 0.241)
    block(wood, -2.91, h - 0.018, z + 0.118, 1.51, 0.041, 0.044)
    block(
      ['rug', 17, [1.1, 0.67, 0.58]],
      -2.91,
      h - 0.092,
      z,
      0.86,
      0.192,
      0.253,
    )
  }
  for (const x of [-3.55, -2.27])
    rod(wood, [x, y + 1, 0.01], [x, 0.99, -4.86], 0.049)
  floor(
    ['floor', 17, [0.87, 0.74, 0.58], 1, 3],
    -1.38,
    -0.004,
    -3.05,
    1.61,
    6.1,
  )
  floor(wood, -2.94, 0, -5.51, 1.52, 1.34)
  wall(-3.69, -3.11, 6.22, true, 0)
  // Recess the end grain and wainscot behind the bedroom wallpaper.
  wall(-0.63, -3.12, 6.16, true, 0)
  wall(-2.15, -3.07, 3.84, true, 0)
  wall(-2.16, -6.17, 3.15, false, 0)
  wall(-2.88, -0.16, 1.49, false, 0)
  wall(-2.13, -0.56, 1.04, true, 0)
  block(plaster, -2.16, 3.22, -3.15, 3.15, 0.14, 6.22)
  sign(2, -0.793, 1.59, -0.114, 0.244, 0.156, pi)
  // Lamp pools in the shader use these same centres.
  function lamp(x: number, z: number, base = y, pendant = true) {
    if (pendant) {
      pole(dark, x, base + 2.974, z, 0.018, 0.762)
      pole(brass, x, base + 2.601, z, 0.086, 0.125)
      round(glow, x, base + 2.44, z, 0.179, 0.205, 0.179)
    } else {
      pole(wood, x, base + 0.78, z, 0.038, 1.56)
      pole(wood, x, base + 0.045, z, 0.202, 0.09)
      pole(glow, x, base + 1.59, z, 0.168, 0.374, 0.334)
      pole(brass, x, base + 1.394, z, 0.343, 0.018)
      round(brass, x, base + 1.84, z, 0.05)
    }
  }
  lamp(-1.4, -3.8, 0)
  lamp(-2.92, -5.5, 0)
  lamp(-2.9, 0.99)
  lamp(0.52, 1)
  lamp(-6.14, 1)
  lamp(0.35, -1.9)
  lamp(1.49, 4.61, y, false)
  lamp(-1.54, 4.54, y, false)
  // Reception counter, brass keys, open register, phone and pigeonholes.
  block(wood, 0.42, y + 0.51, -2.04, 2.94, 1.023, 0.69)
  block(wood, 0.42, y + 1.043, -2.04, 3.02, 0.087, 0.772)
  for (let i = -2; i <= 2; i++) {
    block(dark, 0.42 + i * 0.553, y + 0.508, -1.678, 0.486, 0.791, 0.039)
    block(wood, 0.42 + i * 0.553, y + 0.512, -1.646, 0.433, 0.724, 0.036)
  }
  for (const h of [0.124, 0.942, 1.045])
    block(brass, 0.42, y + h, -1.645, 2.939, 0.016, 0.022)
  block(dark, 0.045, y + 1.151, -1.949, 0.54, 0.117, 0.04)
  sign(1, 0.045, y + 1.151, -1.926, 0.521, 0.098)
  block(dark, 0.45, y + 1.855, -3.35, 2.61, 1.755, 0.16)
  for (let i = 0; i < 8; i++)
    block(wood, -0.845 + i * 0.37, y + 1.855, -3.218, 0.032, 1.75, 0.151)
  for (let i = 0; i < 6; i++)
    block(wood, 0.45, y + 1.004 + i * 0.34, -3.214, 2.61, 0.033, 0.155)
  for (let i = 0; i < 35; i++)
    if (i % 3 !== 1) {
      const x = -0.665 + (i % 7) * 0.37,
        h = y + 1.253 + Math.floor(i / 7) * 0.34
      pole(brass, x, h, -3.112, 0.013, 0.124)
      round(brass, x, h + 0.073, -3.11, 0.031)
      block(brass, x + 0.02, h - 0.065, -3.111, 0.042, 0.023, 0.014)
    }
  // Folded mail, key tags, brass bell and a register with a pen.
  for (const [col, row] of [
    [0, 2],
    [1, 4],
    [2, 3],
    [5, 2],
    [6, 4],
    [4, 1],
  ]) {
    const x = -0.665 + col * 0.37,
      h = y + 1.044 + row * 0.34
    for (let i = 0; i <= col % 3; i++)
      add(
        new BoxGeometry(0.27, 0.132, 0.011)
          .rotateX(-0.23)
          .rotateZ(0.056 * i - 0.08),
        ivory,
        x,
        h + 0.064,
        -3.173 + 0.019 * i,
      )
    block(brass, x, h + 0.095, -3.096, 0.058, 0.035, 0.008)
  }
  for (const [r, h, t] of [
    [0.088, 1.099, 0.021],
    [0.073, 1.114, 0.01],
    [0.008, 1.178, 0.03],
    [0.022, 1.196, 0.009],
  ])
    pole(brass, 0.698, y + h, -1.866, r, t)
  round(brass, 0.698, y + 1.129, -1.866, 0.071, 0.046, 0.071)
  block(dark, -0.69, y + 1.149, -1.954, 0.331, 0.121, 0.241)
  rod(dark, [-0.872, y + 1.264, -1.994], [-0.516, y + 1.264, -1.994], 0.037)
  for (const x of [-0.84, -0.55]) round(dark, x, y + 1.232, -1.994, 0.061)
  block(ivory, 1.018, y + 1.114, -1.976, 0.495, 0.052, 0.321, -0.16)
  block(dark, 1.018, y + 1.091, -1.976, 0.518, 0.009, 0.339, -0.16)
  for (let i = 0; i < 10; i++)
    block(
      ['timber', 17, [2.57, 2.21, 1.74]],
      1.018 - 0.0041 * (i - 5),
      y + 1.141,
      -2.104 + i * 0.026,
      0.454,
      0.001,
      0.002,
      -0.16,
    )
  rod(dark, [0.967, y + 1.151, -1.957], [1.151, y + 1.151, -2.041], 0.007)
  sign(3, 1.409, y + 1.54, -3.081, 0.551, 0.162)
  // Parlour. Facing the door from the kitchen it is on the right.
  floor(
    ['rug', 17, [1.1, 0.81, 0.64], 2, 2],
    -0.025,
    y + 0.004,
    3.62,
    3.1,
    2.44,
  )
  block(red, -1.65, y + 0.25, 3.69, 0.626, 0.51, 2.12)
  block(red, -1.871, y + 0.699, 3.69, 0.206, 0.81, 2.1)
  for (const z of [2.71, 4.66])
    round(red, -1.585, y + 0.538, z, 0.337, 0.224, 0.113)
  for (const z of [3.18, 3.69, 4.2]) {
    round(red, -1.542, y + 0.491, z, 0.295, 0.091, 0.311)
    round(red, -1.769, y + 0.788, z, 0.151, 0.364, 0.302)
  }
  for (let i = 0; i < 24; i++)
    pole(
      ['rose', 17, [0.54, 0.216, 0.19]],
      -1.27 + i * 0.094,
      y + 1.85,
      4.943 + 0.05 * Math.sin(i * 2),
      0.077,
      1.96,
    )
  block(wood, -0.57, y + 0.479, 3.782, 1.258, 0.092, 0.698)
  for (const x of [-1.08, -0.06])
    for (const z of [3.54, 4.02])
      pole(wood, x, y + 0.228, z, 0.051, 0.456, 0.029)
  block(ivory, -0.58, y + 0.555, 3.78, 0.392, 0.051, 0.248, -0.09)
  add(
    new PlaneGeometry(0.398, 0.25).rotateX(-pi / 2),
    ['diary', 17],
    -0.58,
    y + 0.584,
    3.78,
    pi - 0.09,
  )
  pole(brass, -0.146, y + 0.549, 3.72, 0.107, 0.045)
  block(wood, 1.664, y + 0.639, 3.047, 0.652, 1.28, 1.05)
  block(dark, 1.321, y + 0.816, 3.047, 0.061, 0.67, 0.933)
  add(
    patch(0.796, 0.549, 0.139, 0.34, 0.108, 0.202),
    ['parlour', 17],
    1.282,
    y + 0.814,
    3.06,
    -pi / 2,
  )
  for (const z of [4.22]) {
    block(wood, 1.91, y + 1.84, z, 0.078, 0.654, 0.76)
    add(
      patch(0.64, 0.54, 0.679, 0.139, 0.291, 0.701),
      ['parlour', 17],
      1.866,
      y + 1.84,
      z,
      -pi / 2,
    )
  }
  // The open back door rests against the kitchen wall, clear of the passage.
  block(enamel, -6.76, y + 1.18, 0.265, 1.23, 2.36, 0.068)
  for (const h of [0.57, 1.73]) {
    block(ivory, -6.76, y + h, 0.307, 1.06, 1.023, 0.03)
    block(enamel, -6.76, y + h, 0.329, 0.957, 0.93, 0.024)
  }
  round(brass, -6.248, y + 1.04, 0.395, 0.045)
  sign(7, -7.612, y + 2.58, 1, 0.898, 0.146, -pi / 2)
  // The kitchen has a clear path down its centre.
  for (const z of [-0.49, 2.625]) {
    block(enamel, -5.986, y + 0.434, z, 2.624, 0.876, 0.681)
    block(ivory, -5.986, y + 0.897, z, 2.681, 0.073, 0.724)
    for (let i = 0; i < 4; i++) {
      const x = -6.966 + i * 0.649,
        s = z < 0 ? 1 : -1
      block(ivory, x, y + 0.447, z + s * 0.36, 0.616, 0.762, 0.037)
      block(enamel, x, y + 0.447, z + s * 0.389, 0.56, 0.704, 0.02)
      round(brass, x + 0.207, y + 0.714, z + s * 0.419, 0.024)
    }
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 13; i++)
        block(
          (i + j) % 2 ? ivory : enamel,
          -7.19 + i * 0.202,
          y + 1.042 + j * 0.2,
          z + (z < 0 ? -0.303 : 0.29),
          0.197,
          0.196,
          0.034,
        )
  }
  block(dark, -6.21, y + 0.946, -0.49, 0.792, 0.031, 0.493)
  pole(zinc, -6.21, y + 1.117, -0.689, 0.024, 0.38)
  rod(zinc, [-6.21, y + 1.3, -0.69], [-6.21, y + 1.3, -0.42], 0.023)
  for (const x of [-6.89, -6.54])
    for (const z of [2.49, 2.78]) pole(dark, x, y + 0.948, z, 0.134, 0.037)
  pole(wood, -5.131, y + 1.097, 2.55, 0.092, 0.307)
  pole(brass, -5.131, y + 1.26, 2.55, 0.092, 0.034)
  // Room clues at the French threshold and on the travel pile.
  block(
    ['cream', 6, [0.75, 0.54, 0.29]],
    1.09,
    0.998,
    0.49,
    0.061,
    0.069,
    0.024,
  )
  block(['timber', 4], 1.09, 1.018, 0.49, 0.063, 0.005, 0.025)
  sign(4, 1.09, 0.994, 0.503, 0.057, 0.014, 0, 7)
  for (let j = 0; j < 6; j++)
    round(
      ['timber', 4, [0.5, 0.47, 0.41]],
      1.933 + j * 0.021,
      0.041,
      1.51,
      0.006,
      0.0019,
      0.058 - j * 0.004,
    )
  // Timber shed, corrugated roof, rusted hasp and the adjoining chook run.
  const rust: Surface = ['timber', 19, [1.49, 0.81, 0.49]]
  block(zinc, -12.78, y + 1.123, -0.454, 2.86, 2.25, 4.791)
  for (let i = 0; i < 47; i++)
    pole(zinc, -14.184 + i * 0.061, y + 1.119, 1.947, 0.022, 2.23)
  for (let i = 0; i < 77; i++)
    pole(zinc, -11.337, y + 1.119, -2.811 + i * 0.061, 0.022, 2.23)
  block(rust, -13.06, y + 1.014, 1.984, 1.02, 2.02, 0.066)
  for (const x of [-13.61, -12.52])
    block(paling, x, y + 1.08, 2.038, 0.073, 2.131, 0.093)
  for (const h of [0.168, 1.82])
    block(paling, -13.05, y + h, 2.039, 1.039, 0.103, 0.079)
  rod(paling, [-13.52, y + 0.19, 2.056], [-12.55, y + 1.78, 2.056], 0.043)
  block(zinc, -12.626, y + 0.948, 2.106, 0.26, 0.048, 0.03)
  block(zinc, -12.78, y + 2.287, -0.455, 3.14, 0.094, 5.03)
  for (const x of [-11.309, -9.756])
    for (const z of [-1.42, 2.228])
      block(paling, x, y + 0.685, z, 0.091, 1.385, 0.091)
  for (const h of [0.074, 0.647, 1.343])
    block(paling, -10.525, y + h, 2.229, 1.642, 0.087, 0.087)
  for (let i = 0; i < 19; i++)
    block(zinc, -11.29 + i * 0.085, y + 0.696, 2.227, 0.006, 1.306, 0.006)
  for (let i = 0; i < 15; i++)
    block(zinc, -10.532, y + 0.126 + i * 0.084, 2.226, 1.531, 0.006, 0.006)
  for (let i = 0; i < 17; i++)
    block(rust, -10.525, y + 1.43, -1.525 + i * 0.244, 1.911, 0.068, 0.227)
  for (let i = 0; i < 11; i++)
    block(paling, -9.76, y + 0.664, -1.283 + i * 0.327, 0.079, 1.287, 0.285)
  for (let i = 0; i < 72; i++)
    block(
      paling,
      -15.355 + i * 0.111,
      y + 0.959,
      -3.03,
      0.107,
      1.945 + 0.063 * Math.sin(i),
      0.075,
    )
  // A bricklayer's hammer, head at the top, leaning against the sheet metal.
  const steel: Surface = ['marble', 23, [0.38, 0.37, 0.35]],
    stain: Surface = ['timber', 23, [0.87, 0.19, 0.1]]
  rod(
    ['timber', 23, [2.23, 1.54, 0.862]],
    [-11.71, y + 0.032, 2.263],
    [-11.84, y + 0.512, 2.03],
    0.026,
  )
  block(steel, -11.865, y + 0.49, 2.048, 0.238, 0.073, 0.071)
  block(steel, -11.746, y + 0.49, 2.048, 0.054, 0.089, 0.084)
  add(
    new BoxGeometry(0.123, 0.04, 0.06).rotateZ(0.346),
    steel,
    -12.028,
    y + 0.466,
    2.048,
  )
  for (let j = 0; j < 7; j++)
    round(
      stain,
      -11.733 - j * 0.012,
      y + 0.504 - 0.013 * Math.sin(4 * j),
      2.092,
      0.009,
      0.011,
      0.003,
    )
  rod(stain, [-11.828, y + 0.415, 2.099], [-11.793, y + 0.36, 2.132], 0.011)
}
// Jointed photographic stand-ins for the two uniforms. The tape endpoints
// follow the hands in world space as Miller and Moretti pass underneath.
export function cast(scene: Scene, atlas: Texture, labels: Texture) {
  atlas.colorSpace = SRGBColorSpace
  const actors: Mesh[] = []
  const street = y - 2.55,
    scale = 0.00277
  function part(g: BufferGeometry, map = atlas) {
    const m = new Mesh(
      g,
      new MeshBasicMaterial({ map, alphaTest: 0.43, side: DoubleSide }),
    )
    scene.add(m)
    actors.push(m)
    return m
  }
  function figure(
    rect: number[],
    pivot: number[],
    x: number,
    h: number,
    z: number,
  ) {
    const [a, b, c, d] = rect
    const g = patch(
      (c - a) * scale,
      (d - b) * scale,
      a / 2172,
      b / 724,
      (c - a) / 2172,
      (d - b) / 724,
    )
    g.translate(
      ((a + c) / 2 - pivot[0]) * scale,
      (pivot[1] - (b + d) / 2) * scale,
      0,
    )
    const m = part(g)
    m.position.set(x, h, z)
    m.rotation.order = 'YXZ'
    m.rotation.y = pi / 2
    return m
  }
  const joints = [-1, 1].map((side) => {
    const left = side > 0,
      px = left ? 428 : 1042,
      py = 134
    const z = 1 + side * 0.974
    figure(
      left ? [160, 0, 431, 724] : [1038, 0, 1290, 724],
      [px, py],
      10.78,
      street + (720 - py) * scale,
      z,
    )
    const arm = figure(
      left ? [427, 0, 600, 211] : [876, 0, 1043, 199],
      [px, py],
      10.785,
      street + (720 - py) * scale,
      z,
    )
    return { arm, side }
  })
  const ribbon = new PlaneGeometry(1, 0.108, 32, 1)
  const { position, uv } = ribbon.attributes
  for (let i = 0; i < position.count; i++) {
    const t = uv.getX(i),
      sag = Math.sin(pi * t)
    uv.setY(i, 0.878 + uv.getY(i) * 0.119)
    position.setY(i, position.getY(i) - sag * 0.048 + 0.003 * Math.sin(42 * t))
    position.setZ(i, sag * (0.014 * Math.sin(22 * t) + position.getY(i) * 0.18))
  }
  const tape = part(ribbon, labels)
  tape.rotation.y = pi / 2
  const sash = part(new BoxGeometry(0.06, 0.94, 1.34), labels)
  sash.material.map = null
  sash.material.color.setHex(0x968675)
  const rim = part(new BoxGeometry(0.056, 0.068, 1.34), labels)
  rim.material.map = null
  rim.material.color.setHex(0x262225)
  return (p: Position, show: boolean, departing: boolean) => {
    for (const a of actors) a.visible = show
    if (!show) return
    const lift = departing
      ? clamp((p.x - 7.35) / 1.98, 0, 1)
      : clamp((14.52 - p.x) / 2.49, 0, 1)
    const angle = 1.38 * (1 - lift ** 2 * (3 - 2 * lift))
    for (const { arm, side } of joints) arm.rotation.z = -side * angle
    const half = 0.974 - scale * (132 * Math.cos(angle) + 103 * Math.sin(angle))
    tape.scale.x = (p.x < 10.792 ? -1 : 1) * (half * 2 + 0.055)
    tape.position.set(
      10.792,
      street + (586 + 103 * Math.cos(angle) - 132 * Math.sin(angle)) * scale,
      1,
    )
    const travel = Math.max(0, 16.64 - p.x)
    // The driver's door swings shut as the camera rises from the seat.
    const open = departing ? 0 : 1.24 * clamp(1 - travel / 0.99, 0, 1)
    for (const m of [sash, rim]) {
      m.visible = open > 0.01
      m.rotation.y = -open
      m.position.set(
        16.696 - 0.67 * Math.sin(open),
        street + (m === sash ? 0.553 : 1.025),
        0.28 + 0.67 * Math.cos(open),
      )
    }
  }
}
