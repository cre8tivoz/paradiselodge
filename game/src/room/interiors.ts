import {
  BoxGeometry,
  CylinderGeometry,
  LatheGeometry,
  PlaneGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
} from 'three'
import type { Kit } from './verandah.ts'
import type { Surface } from './build.ts'
import { groundY as y } from './layout.ts'

const pi = Math.PI
const cedar: Surface = ['interiors', 17, [0.68, 0.72, 0.7]]
const walnut: Surface = ['timber', 17, [0.94, 0.78, 0.62]]
const ebonite: Surface = ['timber', 17, [0.28, 0.31, 0.35]]
const metal: Surface = ['cream', 31, [0.83, 0.65, 0.39]]
const runner: Surface = ['interiors', 17, [1.19, 1.18, 1.12]]
const ivory: Surface = ['cream', 17, [1.14, 1.12, 1.04]]

// Inset the four crops to prevent bleed between adjacent materials.
export function swatch(
  g: BufferGeometry,
  tile: 'runner' | 'cedar' | 'plaster' | 'paint',
  low = 0,
  high = 1,
) {
  const uv = g.attributes.uv
  const left = tile === 'cedar' || tile === 'paint' ? 0.512 : 0.012
  const bottom = tile === 'runner' || tile === 'cedar' ? 0.512 : 0.012
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      left + 0.476 * uv.getX(i),
      bottom + 0.476 * (low + (high - low) * uv.getY(i)),
    )
  return g
}

export function foyer(kit: Kit) {
  const { block, add, rod, pole } = kit
  for (let i = 0; i < 6; i++) {
    const g = new PlaneGeometry(1.12, 0.99).rotateX(-pi / 2).rotateY(-pi / 2)
    add(
      swatch(g, 'runner', i % 2, 1 - (i % 2)),
      runner,
      -3.675 + i * 0.99,
      y + 0.006,
      1,
    )
  }
  // Pressed tin squares below the existing slab. Stop at the stairwell.
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < (i < 6 ? 7 : 3); j++)
      add(
        swatch(new PlaneGeometry(0.64, 0.64).rotateX(pi / 2), 'plaster'),
        ['interiors', 17, [0.87, 0.85, 0.79]],
        1.67 - 0.64 * i,
        -0.177,
        1.67 - 0.64 * j,
      )
  for (const [x, z] of [
    [-2.9, 0.99],
    [0.52, 1],
    [0.35, -1.9],
  ]) {
    pole(walnut, x, y + 3.255, z, 0.176, 0.051, 0.127)
    pole(metal, x, y + 3.203, z, 0.081, 0.064, 0.041)
    for (const [h, r] of [
      [2.558, 0.138],
      [2.34, 0.164],
      [2.256, 0.082],
    ]) {
      add(
        new TorusGeometry(r, 0.006, 5, 24).rotateX(pi / 2),
        metal,
        x,
        y + h,
        z,
      )
    }
    pole(metal, x, y + 2.224, z, 0.031, 0.036, 0.012)
  }
  for (const x of [-0.74, 1.44]) {
    for (const d of [-1, 1]) {
      block(walnut, x, y + 1.24, d * 0.124, 0.131, 2.46, 0.039)
      block(cedarTrim, x, y + 1.24, d * 0.147, 0.073, 1.84, 0.013)
      for (const h of [0.18, 0.25, 2.206, 2.32])
        block(walnut, x, y + h, d * 0.12, 0.198, 0.052, 0.095)
    }
  }
  // A pair of stepped mouldings frames the existing reception sign.
  for (const h of [2.565, 2.958])
    block(walnut, 0.35, y + h, 0.127, 2.16, 0.043, 0.094)
  for (const h of [2.644, 2.877])
    block(metal, 0.35, y + h, 0.106, 1.12, 0.009, 0.019)
  rod(metal, [-0.19, y + 2.644, 0.106], [-0.19, y + 2.877, 0.106], 0.006)
  rod(metal, [0.89, y + 2.644, 0.106], [0.89, y + 2.877, 0.106], 0.006)
}
const cedarTrim: Surface = ['timber', 17, [1.96, 1.49, 1.13]]

export function staircase({ block, add, rod, pole }: Kit) {
  const x = -2.91
  for (let i = 0; i < 20; i++) {
    const z = -0.1 - (i + 0.5) * 0.2375,
      h = y + (i + 1) * 0.173
    block(walnut, x, h - 0.095, z, 1.46, 0.19, 0.241)
    block(cedarTrim, x, h - 0.018, z + 0.118, 1.47, 0.041, 0.044)
    // One continuous weave folds over each nose. Reverse the UVs on
    // alternate lengths so the woven borders join at the back of a tread.
    const row = i % 3,
      rev = Math.floor(i / 3) % 2 === 1
    const v = (t: number) => (rev ? 1 - (row + t) / 3 : (row + t) / 3)
    add(
      swatch(new PlaneGeometry(0.89, 0.175), 'runner', v(0), v(0.41)),
      runner,
      x,
      h - 0.082,
      z + 0.143,
    )
    add(
      swatch(
        new PlaneGeometry(0.89, 0.242).rotateX(-pi / 2),
        'runner',
        v(0.41),
        v(1),
      ),
      runner,
      x,
      h + 0.006,
      z + 0.024,
    )
    rod(
      metal,
      [x - 0.492, h + 0.021, z - 0.079],
      [x + 0.492, h + 0.021, z - 0.079],
      0.009,
    )
    for (const side of [-1, 1]) {
      block(metal, x + side * 0.463, h + 0.015, z - 0.078, 0.032, 0.029, 0.037)
      block(ebonite, x + side * 0.64, h + 0.003, z - 0.079, 0.218, 0.006, 0.071)
    }
  }
  for (const s of [-1, 1]) {
    const rail = x + s * 0.596
    const z0 = -0.1,
      z1 = -4.85
    // Raking skirting and a continuous wallpaper drop through the well.
    const a = Math.atan2(-y, 4.75)
    for (const [h, t, w] of [
      [0.1, 0.41, 0.116],
      [0.322, 0.043, 0.146],
      [0.375, 0.021, 0.121],
    ]) {
      add(
        new BoxGeometry(w, t, 5.88).rotateX(a),
        h === 0.322 ? cedarTrim : walnut,
        x + s * 0.65,
        y / 2 + h,
        -2.475,
      )
    }
    for (const [h, r] of [
      [0.941, 0.022],
      [0.989, 0.044],
      [1.022, 0.024],
    ])
      rod(h === 1.022 ? cedarTrim : walnut, [rail, y + h, z0], [rail, h, z1], r)
    for (let i = 0; i < 20; i++) {
      const z = z0 - 0.2375 * (i + 0.5),
        base = y + (i + 1) * 0.173
      add(
        new LatheGeometry(
          [
            [0.025, 0],
            [0.025, 0.18],
            [0.036, 0.202],
            [0.019, 0.26],
            [0.017, 0.53],
            [0.034, 0.61],
            [0.023, 0.646],
            [0.027, 0.668],
            [0.023, 0.706],
            [0.023, 0.88],
          ].map(([r, h]) => new Vector2(r, h)),
          8,
        ),
        walnut,
        rail,
        base,
        z,
      )
      pole(metal, rail, base + 0.65, z, 0.03, 0.014)
    }
    for (const [h, z] of [
      [y, -0.077],
      [0, -4.875],
    ]) {
      block(walnut, rail, h + 0.51, z, 0.115, 1.02, 0.115)
      for (const height of [0.135, 0.216, 0.864, 1.016]) {
        block(cedarTrim, rail, h + height, z, 0.146, 0.04, 0.146)
        block(metal, rail, h + height + 0.023, z, 0.138, 0.009, 0.138)
      }
      add(
        new LatheGeometry(
          [
            [0.066, 0],
            [0.04, 0.039],
            [0.081, 0.091],
            [0.087, 0.13],
            [0.069, 0.167],
            [0.028, 0.193],
            [0, 0.206],
          ].map(([r, t]) => new Vector2(r, t)),
          16,
        ),
        cedarTrim,
        rail,
        h + 1.04,
        z,
      )
    }
  }
  // Leadlight facing the first-floor landing, clear of the turn.
  const z = -6.068
  block(walnut, x, 1.8, z, 0.989, 1.88, 0.119)
  add(new PlaneGeometry(0.818, 1.616), ['cream', 32], x, 1.8, z + 0.066)
  for (const d of [-1, 1]) {
    block(cedarTrim, x + d * 0.435, 1.8, z + 0.081, 0.052, 1.79, 0.082)
    block(walnut, x, 1.8 + d * 0.84, z + 0.086, 0.934, 0.065, 0.085)
    block(ebonite, x + d * 0.286, 1.8, z + 0.078, 0.012, 1.625, 0.024)
  }
  for (const h of [1.124, 1.8, 2.476])
    block(walnut, x, h, z + 0.08, 0.815, h === 1.8 ? 0.045 : 0.013, 0.032)
  block(cedarTrim, x, 0.917, z + 0.092, 1.062, 0.061, 0.216)
}

export function reception({ block, rod, add, pole, round }: Kit) {
  // The counter surface is level with the register, phone and bell.
  add(
    swatch(new BoxGeometry(3.025, 0.033, 0.782), 'cedar'),
    cedar,
    0.42,
    y + 1.071,
    -2.04,
  )
  for (const [h, w, t] of [
    [0.064, 0.042, 0.116],
    [0.119, 0.026, 0.082],
    [0.892, 0.029, 0.082],
    [1.013, 0.034, 0.133],
    [1.063, 0.026, 0.139],
  ]) {
    block(
      h === 0.119 || h === 1.013 ? walnut : cedarTrim,
      0.42,
      y + h,
      -1.71,
      2.99,
      w,
      t,
    )
  }
  for (let i = -2; i <= 2; i++) {
    const x = 0.42 + i * 0.553
    add(
      swatch(new BoxGeometry(0.401, 0.668, 0.012), 'cedar', 0.06, 0.93),
      ['interiors', 17, [0.62, 0.59, 0.55]],
      x,
      y + 0.51,
      -1.625,
    )
    for (const s of [-1, 1]) {
      block(cedarTrim, x + s * 0.208, y + 0.51, -1.614, 0.021, 0.706, 0.028)
      block(cedarTrim, x, y + 0.51 + s * 0.343, -1.614, 0.414, 0.02, 0.028)
    }
  }
  // Slots are dark at the back. Each key hangs from its own hook.
  for (const h of [1.006, 2.72, 2.774])
    block(cedarTrim, 0.45, y + h, -3.171, 2.714, 0.051, 0.196)
  for (let i = 0; i < 35; i++) {
    const x = -0.665 + (i % 7) * 0.37,
      h = y + 1.04 + Math.floor(i / 7) * 0.34
    block(cedarTrim, x, h + 0.136, -3.257, 0.333, 0.299, 0.033)
    block(walnut, x, h - 0.024, -3.124, 0.339, 0.023, 0.039)
    if (i % 3 === 1 || i === 0 || i === 24 || i === 12 || i === 13) continue
    const dx = 0.017 * Math.sin(i * 5)
    rod(metal, [x, h + 0.258, -3.254], [x, h + 0.258, -3.124], 0.006)
    add(new TorusGeometry(0.028, 0.004, 5, 16), metal, x, h + 0.234, -3.145)
    const tag: Surface = [
      'cream',
      17,
      i % 4 === 0
        ? [0.73, 0.24, 0.12]
        : i % 4 === 1
          ? [0.19, 0.39, 0.32]
          : [0.91, 0.72, 0.43],
    ]
    add(
      new BoxGeometry(0.043, 0.091, 0.009).rotateZ(-dx * 8),
      tag,
      x - dx * 0.7,
      h + 0.164,
      -3.153,
    )
    add(
      new TorusGeometry(0.014, 0.0045, 5, 12),
      metal,
      x + 0.015,
      h + 0.193,
      -3.126,
    )
    block(metal, x + 0.015, h + 0.147, -3.126, 0.008, 0.069, 0.007)
    block(metal, x + 0.022, h + 0.122, -3.126, 0.019, 0.013, 0.007)
  }
  // Black desk phone with a moulded cradle, keypad and coiled cord.
  const phone = -0.682
  const phoneBody: Surface = ['timber', 17, [0.71, 0.68, 0.63]]
  block(phoneBody, phone, y + 1.124, -1.964, 0.278, 0.073, 0.222)
  add(
    new BoxGeometry(0.261, 0.051, 0.202).rotateX(0.21),
    phoneBody,
    phone,
    y + 1.156,
    -1.967,
  )
  for (let row = 0; row < 4; row++)
    for (let col = -1; col <= 1; col++)
      block(
        ['cream', 17, [0.39, 0.36, 0.31]],
        phone + col * 0.029,
        y + 1.17 + 0.005 * row,
        -1.887 - 0.022 * row,
        0.022,
        0.013,
        0.016,
      )
  for (const s of [-1, 1]) {
    pole(phoneBody, phone + s * 0.118, y + 1.208, -2.024, 0.041, 0.053, 0.049)
    round(phoneBody, phone + s * 0.118, y + 1.235, -2.024, 0.044, 0.028, 0.04)
  }
  rod(
    phoneBody,
    [phone - 0.127, y + 1.246, -2.024],
    [phone + 0.127, y + 1.246, -2.024],
    0.021,
  )
  for (let i = 0; i < 30; i++)
    add(
      new TorusGeometry(0.013, 0.0034, 4, 8).rotateY(0.41),
      ebonite,
      phone - 0.154 - 0.037 * Math.sin(i * 0.116),
      y + 1.102 + 0.14 * Math.exp(-i * 0.27),
      -2.025 + i * 0.006,
    )
  // Green-shaded brass reading lamp beside the open ledger.
  const lx = 1.562,
    lz = -2.074
  pole(walnut, lx, y + 1.104, lz, 0.112, 0.034, 0.134)
  pole(metal, lx, y + 1.129, lz, 0.065, 0.033, 0.109)
  pole(metal, lx, y + 1.245, lz, 0.014, 0.21, 0.024)
  for (const s of [-1, 1]) {
    rod(metal, [lx, y + 1.317, lz], [lx + s * 0.167, y + 1.364, lz], 0.009)
    pole(metal, lx + s * 0.167, y + 1.4, lz, 0.008, 0.089)
    round(metal, lx + s * 0.167, y + 1.446, lz, 0.016)
  }
  const shade: Surface = ['cream', 33]
  add(
    new CylinderGeometry(0.106, 0.106, 0.305, 24, 1, true, 0, pi).rotateZ(
      pi / 2,
    ),
    shade,
    lx,
    y + 1.417,
    lz,
  )
  for (const s of [-1, 1]) {
    add(
      new CylinderGeometry(0.106, 0.106, 0.007, 24, 1, false, 0, pi).rotateZ(
        pi / 2,
      ),
      shade,
      lx + s * 0.151,
      y + 1.417,
      lz,
    )
    rod(
      metal,
      [lx - 0.153, y + 1.417, lz + s * 0.105],
      [lx + 0.153, y + 1.417, lz + s * 0.105],
      0.004,
    )
  }
  round(['cream', 18], lx, y + 1.426, lz, 0.112, 0.036, 0.041)
  // Folded spine and dog-eared leaves. No invented guest entries.
  for (const s of [-1, 1])
    add(
      new BoxGeometry(0.235, 0.008, 0.313).rotateZ(0.043 * s),
      ivory,
      1.018 + s * 0.12,
      y + 1.146,
      -1.976 + s * 0.019,
      -0.16,
    )
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const line = new BoxGeometry(0.197, 0.001, 0.0016).rotateZ(s * 0.043)
      add(
        line,
        ['timber', 17, [1.3, 1.4, 1.41]],
        1.018 - 0.004 * (i - 4) + s * 0.12,
        y + 1.1506,
        -2.08 + i * 0.026 + s * 0.019,
        -0.16,
      )
    }
  rod(ebonite, [0.963, y + 1.162, -1.977], [1.121, y + 1.162, -2.019], 0.006)
  rod(metal, [0.952, y + 1.162, -1.974], [0.969, y + 1.162, -1.979], 0.004)
}
