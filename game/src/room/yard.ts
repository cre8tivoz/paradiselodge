import { BoxGeometry, PlaneGeometry } from 'three'
import { groundY as y } from './layout.ts'
import type { Surface } from './build.ts'
import type { Kit } from './verandah.ts'

// The yard photograph supplies distant rooflines. Everything between the
// treads and the kitchen wall has depth when Miller walks past it.
export function rearGarden({ add, block, pole, rod }: Kit) {
  const pi = Math.PI
  const coping: Surface = ['cream', 19, [0.68, 0.61, 0.48]]
  const iron: Surface = ['timber', 19, [0.48, 0.59, 0.51]]
  const oxide: Surface = ['timber', 19, [1.44, 1.12, 0.85], 3, 1]
  const render: Surface = ['cream', 19, [0.74, 0.61, 0.48], 2, 2]
  function horizon(
    x: number,
    z: number,
    width: number,
    angle: number,
    left: number,
    right: number,
  ) {
    const plane = new PlaneGeometry(width, 9.45)
    const uv = plane.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        left + (right - left) * uv.getX(i),
        0.485 + 0.514 * uv.getY(i),
      )
    add(plane, ['yard', 25], x, y + 4.7, z, angle)
  }
  horizon(-10.59, -4.65, 13.75, 0, 0.08, 0.94)

  horizon(-13.3, 13.25, 8.1, pi, 0.31, 0.015)
  // Layer the near tree in front of the join between the street and lane.
  const bark: Surface = ['timber', 19, [0.82, 0.73, 0.64], 2, 5]
  rod(bark, [-14.07, y, 12.09], [-13.67, 1.79, 11.72], 0.213)
  for (const [i, x, z, h] of [
    [1, -12.25, 11.38, 1.85],
    [2, -14.48, 10.6, 2.84],
    [3, -13.65, 11.47, 3.51],
    [4, -13.02, 10.77, 2.42],
    [5, -12.53, 11.77, 4.03],
    [6, -13.38, 11.2, 4.39],
  ]) {
    rod(bark, [-13.8, -0.12, 11.81], [x, h, z], 0.079)
    for (const a of [-0.21, 1.31])
      add(
        new PlaneGeometry(3.52, 3.07).rotateZ(i * 0.16),
        ['yard', 28],
        x,
        h,
        z,
        a,
      )
  }
  // Return the side fence to the rear, in front of the panorama join.
  for (let i = 0; i < 16; i++)
    block(
      oxide,
      -15.43 + 0.155 * i,
      y + 1.037,
      11.82,
      0.152,
      2.1 + 0.043 * Math.sin(i * 3.7),
      0.036,
    )
  for (const h of [0.28, 1.65])
    block(oxide, -9.86, y + h, 11.749, 11.05, 0.111, 0.077)
  for (const x of [-14.83, -12.54, -10.27, -8.04, -5.4]) {
    block(iron, x, y + 1.065, 11.68, 0.11, 2.19, 0.14)
    block(oxide, x, y + 2.18, 11.68, 0.133, 0.051, 0.18)
  }

  // Weathered lean-to over the kitchen, clear of the stair stringer.
  const slope = 0.17
  add(
    new BoxGeometry(3.66, 0.09, 11.31).rotateZ(slope),
    iron,
    -5.91,
    0.345,
    -0.545,
  )
  for (let i = 0; i < 85; i++) {
    const z = -6.3 + i * 0.135
    add(
      new BoxGeometry(3.65, 0.035, 0.038).rotateZ(slope),
      oxide,
      -5.91,
      0.405,
      z,
    )
  }
  block(iron, -7.644, -0.04, -0.56, 0.19, 0.206, 11.32)
  block(coping, -7.591, -0.19, -0.56, 0.065, 0.085, 11.33)
  block(render, -7.57, y + 1.708, -2.9, 0.042, 3.426, 6.58)
  block(render, -7.57, y + 1.708, 3.44, 0.042, 3.426, 3.38)
  block(render, -7.57, y + 2.91, 1.067, 0.042, 1.017, 1.37)
  block(render, -5.94, y + 1.757, 5.211, 3.41, 3.52, 0.034)
  for (const z of [0.331, 1.755])
    block(iron, -7.603, y + 1.226, z, 0.11, 2.452, 0.13)
  block(iron, -7.601, y + 2.425, 1.04, 0.114, 0.104, 1.586)
  for (const z of [-2.79, 4.864]) {
    pole(iron, -7.693, y + 1.708, z, 0.064, 3.42)
    for (const h of [0.14, 1.51, 2.97])
      pole(oxide, -7.693, y + h, z, 0.079, 0.055)
  }
  // Corrugations, flashing, timber battens and wire on the chook run.
  for (let i = 0; i < 34; i++) {
    const z = -2.886 + 0.147 * i
    block(oxide, -12.625, y + 2.347, z, 3.165, 0.035, 0.038)
  }
  for (const x of [-11.079, -14.177])
    block(iron, x, y + 2.3, -0.46, 0.067, 0.17, 5.09)
  for (let i = 0; i < 46; i++)
    block(iron, -11.24 + i * 0.034, y + 0.68, 2.233, 0.002, 1.271, 0.002)
  for (const x of [-11.289, -9.816]) {
    rod(
      oxide,
      [x, y + 0.935, 2.186],
      [x + (x < -11 ? 0.39 : -0.39), y + 1.321, 2.186],
      0.033,
    )
  }
  // A few weeds break the flat join between the fence, shed and dry lawn.
  // One indexed batch of tapered blades, deterministic between visits.
  let seed = 9765
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  const grass: Surface[] = [
    ['cream', 19, [0.44, 0.41, 0.19]],
    ['cream', 19, [0.69, 0.53, 0.29]],
    ['cream', 19, [0.29, 0.33, 0.13]],
  ]
  for (let i = 0; i < 233; i++) {
    const x =
      i < 87
        ? -15.22 + rand() * 0.44
        : i < 152
          ? -15.2 + rand() * 7.4
          : i < 193
            ? -14.31 + rand() * 4.63
            : -7.74 - rand() * 0.33
    const z =
      i < 87
        ? -0.3 + rand() * 11.98
        : i < 152
          ? 11.26 + rand() * 0.45
          : i < 193
            ? 2.18 + rand() * 0.31
            : -2.7 + rand() * 7.85
    if (
      (x < -14.7 && Math.abs(z - 6) < 1.1) ||
      (x > -8.1 && Math.abs(z - 1) < 1.13) ||
      (Math.abs(x + 11.8) < 0.5 && z < 3)
    )
      continue
    const size = 0.06 + 0.21 * rand()
    for (let j = 0; j < 9; j++) {
      const a = rand() * 2 * pi,
        w = 0.004 + 0.008 * rand(),
        h = size * (0.4 + 0.6 * rand())
      const blade = new PlaneGeometry(1, 1, 1, 2)
      const pos = blade.attributes.position
      for (let k = 0; k < 6; k++) {
        const t = pos.getY(k) + 0.5
        pos.setXYZ(
          k,
          pos.getX(k) * w * (1.01 - t),
          t * h - t * t * h * 0.18,
          t * t * h * 0.69,
        )
      }
      blade.computeVertexNormals()
      add(
        blade,
        grass[Math.floor(rand() * 3)],
        x + rand() * 0.13,
        y - 0.013,
        z + rand() * 0.13,
        a,
      )
    }
  }
}
