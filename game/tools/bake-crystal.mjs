// Run with Node 24 after changing the pose. A soft sky and the window
// occlude each other differently under the chin, the hand and the hair.
// Compute visibility here once rather than tracing it on a phone.
import { writeFileSync } from 'node:fs'
import { placeCrystal } from '../src/room/crystal.ts'

const vertices = [],
  triangles = []
placeCrystal((g, s, x, y, z) => {
  const base = vertices.length / 3
  g.translate(x - 1.025, y - 0.8, z - 3.79)
  vertices.push(...g.attributes.position.array)
  for (const idx of g.index.array) triangles.push(base + idx)
})
const n = vertices.length / 3
const size = 1024,
  scale = size / 2.1
const depth = new Float32Array(size * size)
const x = new Float32Array(n),
  y = new Float32Array(n),
  z = new Float32Array(n)
const light = new Float32Array(n)
let weight = 0
function expose(yaw, alt, energy) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    h = Math.sqrt(1 - alt * alt)
  for (let i = 0; i < n; i++) {
    const a = vertices[i * 3],
      b = vertices[i * 3 + 1],
      d = vertices[i * 3 + 2]
    x[i] = size / 2 + (a * c - d * s) * scale
    y[i] = size / 2 + ((a * s + d * c) * alt - b * h) * scale
    z[i] = (a * s + d * c) * h + b * alt
  }
  depth.fill(-2)
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i],
      b = triangles[i + 1],
      d = triangles[i + 2]
    const ab = x[b] - x[a],
      ad = x[d] - x[a],
      bb = y[b] - y[a],
      bd = y[d] - y[a]
    const det = ab * bd - ad * bb
    if (Math.abs(det) < 0.001) continue
    const minX = Math.ceil(Math.min(x[a], x[b], x[d])),
      maxX = Math.max(x[a], x[b], x[d])
    const minY = Math.ceil(Math.min(y[a], y[b], y[d])),
      maxY = Math.max(y[a], y[b], y[d])
    for (let j = minY; j <= maxY; j++)
      for (let k = minX; k <= maxX; k++) {
        const u = ((k - x[a]) * bd - (j - y[a]) * ad) / det
        const v = ((j - y[a]) * ab - (k - x[a]) * bb) / det
        if (u < 0 || v < 0 || u + v > 1) continue
        const idx = j * size + k
        depth[idx] = Math.max(
          depth[idx],
          z[a] + (z[b] - z[a]) * u + (z[d] - z[a]) * v,
        )
      }
  }
  for (let i = 0; i < n; i++) {
    const shadow = depth[Math.round(y[i]) * size + Math.round(x[i])] - z[i]
    light[i] += energy * Math.max(0, Math.min(1, (shadow - 0.0025) / 0.009))
  }
  weight += energy
}
for (let i = 0; i < 96; i++) expose(i * 2.399963, 0.07 + (0.93 * i) / 96, 1)
for (let i = 0; i < 16; i++)
  expose(2.54 + 0.18 * Math.sin(i * 2.4), 0.47 + 0.21 * Math.cos(i * 2.4), 2)
const bytes = Uint8Array.from(light, (value) =>
  Math.round(255 * (1 - (0.76 * value) / weight)),
)
writeFileSync(
  new URL('../public/room/crystal-light.bin', import.meta.url),
  bytes,
)
