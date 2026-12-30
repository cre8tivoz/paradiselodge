// Bake the cloth in bind space. Photograph UV islands can cut right through
// the collar. A brush in millimetres reaches both sides of each UV seam.
// Only the two blue shirts need colour work. Process the original YUV planes
// directly so converting colour spaces cannot shift the portraits.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'

const clamp = (x) => Math.max(0, Math.min(1, x))
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const ridge = (x) => Math.exp(-x * x)

function cloth(joey, x, y, z) {
  const r = Math.abs(x)
  const grain = 1.4 * Math.sin(x * 2.1 + z) * Math.sin(y * 2.4 + x)
  if (joey && r > 154 && y > 1274 && y < 1338) {
    // Sleeve hem. Below this line the original arm remains uncovered.
    const h = y - 1287 + 0.19 * (r - 212)
    const weight =
      smooth(h / 4) * smooth((46 - h) / 13) * smooth((r - 154) / 20)
    if (weight > 0)
      return [
        weight,
        176 +
          grain -
          28 * ridge((h - 2) / 2) -
          12 * ridge((h - 13) / 1.4) +
          7 * ridge((h - 10) / 3),
        136,
        124,
      ]
  }
  if (y < 1390 || y > 1545) return
  if (joey && r < 79 && z < 0) {
    // Roll of the open collar. Follow the two leaves up to the neck,
    // fading into the photographed shadow at the point of the fold.
    const t = clamp((y - 1420) / 96)
    const edge = r - (53 * t + 4 * Math.sin(t * Math.PI))
    const mask =
      smooth((y - 1416) / 14) * smooth((1514 - y) / 16) * smooth((-z - 11) / 20)
    const weight = mask * smooth((edge + 5) / 4) * smooth((20 - edge) / 10)
    if (weight > 0)
      return [
        weight,
        171 +
          grain -
          29 * ridge((edge + 2) / 2.3) -
          9 * ridge((edge - 4) / 1.3) +
          10 * ridge((edge - 9) / 5),
        138,
        122,
      ]
  }
  // Remove the discoloured patch over the seam, keeping the shoulder
  // epaulettes on Joey and the pleated back panel on Ken.
  const w =
    smooth((r - 62) / 28) *
    smooth((212 - r) / 49) *
    smooth((y - 1420) / 39) *
    smooth((1517 - y) / 20) *
    smooth((z + 24) / 39)
  if (w > 0)
    return [
      w * (joey ? 0.32 : 0.82),
      (joey ? 180 : 161) + grain + 4 * Math.sin(0.097 * y + z * 0.12),
      joey ? 136 : 139,
      124,
    ]
}

export function dress(id, image, vertices, uv, indices) {
  const joey = id === 'moretti'
  const width = 2048,
    height = joey ? 2048 : 1638,
    n = width * height
  const run = (args, input) =>
    execFileSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-threads',
        '1',
        '-i',
        'pipe:0',
        ...args,
        'pipe:1',
      ],
      { input, maxBuffer: 16 << 20 },
    )
  const src = run(['-pix_fmt', 'yuv420p', '-f', 'rawvideo'], image)
  assert.equal(src.length, n * 1.5)
  const dst = Buffer.from(src)
  const distance = new Float32Array(n).fill(9)
  const chart = vertices.map(({ p }, i) => ({
    p,
    u: (uv[2 * i] * width) / 65535 - 0.5,
    v: (uv[2 * i + 1] * height) / 65535 - 0.5,
  }))
  for (let k = 0; k < indices.length; k += 3) {
    const a = chart[indices[k]],
      b = chart[indices[k + 1]],
      c = chart[indices[k + 2]]
    if (
      Math.max(a.p.y, b.p.y, c.p.y) < 1270 ||
      Math.min(a.p.y, b.p.y, c.p.y) > 1550
    )
      continue
    const u = b.u - a.u,
      v = b.v - a.v,
      s = c.u - a.u,
      t = c.v - a.v
    const det = u * t - s * v
    if (Math.abs(det) < 0.00001) continue
    const bottom = Math.min(height - 1, Math.ceil(Math.max(a.v, b.v, c.v) + 3))
    const right = Math.min(width - 1, Math.ceil(Math.max(a.u, b.u, c.u) + 3))
    for (
      let y = Math.max(0, Math.floor(Math.min(a.v, b.v, c.v) - 3));
      y <= bottom;
      y++
    )
      for (
        let x = Math.max(0, Math.floor(Math.min(a.u, b.u, c.u) - 3));
        x <= right;
        x++
      ) {
        const i = y * width + x
        if (!distance[i]) continue
        // Extend the outer edge a few pixels for bilinear filtering.
        const j = ((x - a.u) * t - (y - a.v) * s) / det,
          l = ((y - a.v) * u - (x - a.u) * v) / det
        const sum = clamp(1 - j - l) + clamp(j) + clamp(l)
        const A = clamp(1 - j - l) / sum,
          B = clamp(j) / sum,
          C = clamp(l) / sum
        const d =
          (x - a.u - B * u - C * s) ** 2 + (y - a.v - B * v - C * t) ** 2
        if (d >= distance[i]) continue
        distance[i] = d
        const coord = (k) => A * a.p[k] + B * b.p[k] + C * c.p[k]
        const [w, Y, U, V] = cloth(
          joey,
          coord('x'),
          coord('y'),
          coord('z'),
        ) ?? [0, 0, 0, 0]
        const apply = (i, value) => {
          dst[i] = Math.round(src[i] + w * (value - src[i]))
        }
        apply(i, Y)
        if (!(x % 2 || y % 2)) {
          const q = n + (y * width) / 4 + x / 2
          apply(q, U)
          apply(q + n / 4, V)
        }
      }
  }
  return execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'yuv420p',
      '-s',
      width + 'x' + height,
      '-i',
      'pipe:0',
      '-c:v',
      'libwebp',
      '-quality',
      '89',
      '-compression_level',
      '5',
      '-f',
      'webp',
      'pipe:1',
    ],
    { input: dst, maxBuffer: 4 << 20 },
  )
}
