import type { Site } from './progress.ts'
export type Point = { x: number; z: number }
export const points: Record<
  Site,
  { target: [number, number, number]; at: Point }
> = {
  hatch: { target: [-4.37, 1.435, 0.52], at: { x: -2.92, z: 0.52 } },
  coffee: { target: [-4.31, 1.15, -1.88], at: { x: -3.19, z: -1.87 } },
  desk: { target: [-0.33, 1.018, -1.96], at: { x: -0.33, z: -0.96 } },
  phone: { target: [0.44, 0.86, -1.83], at: { x: 0.58, z: -0.91 } },
  board: { target: [3.26, 1.65, -3.48], at: { x: 3.26, z: -2.18 } },
  guest: { target: [3.43, 1.37, 2.86], at: { x: 3.41, z: 0.8 } },
  exit: { target: [0.03, 1.45, 3.51], at: { x: 0, z: 2.22 } },
}
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z)
export const spawn = { x: -1.38, z: 1.8, yaw: -0.24, pitch: -0.095 }
// Bounds include clearance for the player. The interview bay has one open doorway.
const bounds = [
  [-1.66, -2.68, 1.12, -1.31],
  [-4.9, -3.65, -3.92, 1.85],
  [-3.97, -3.65, -1.88, -2.74],
  [-4.9, 2.68, -1.31, 3.65],
  [1.43, 2.67, 2.04, 3.67],
  [1.92, -0.49, 2.43, 3.62],
  [3.72, -0.49, 4.91, -0.08],
  [2.51, 1.75, 4.22, 2.65],
  [2.88, 2.46, 3.98, 3.62],
  [-2.81, -1.86, -2.02, -1.13],
  [1.12, -3.64, 1.94, -2.72],
]
export function open({ x, z }: Point) {
  return (
    Math.abs(x) < 4.54 &&
    Math.abs(z) < 3.34 &&
    !bounds.some(([l, t, r, b]) => x > l && x < r && z > t && z < b)
  )
}
export function visible(p: Point, site: Site) {
  const [x, , z] = points[site].target
  if ((site === 'desk' || site === 'phone') && p.z < -1.59) return false
  for (let i = 1; i < 60; i++) {
    const a = p.x + ((x - p.x) * i) / 60,
      b = p.z + ((z - p.z) * i) / 60
    if (
      (Math.abs(a - 2.18) < 0.09 && b > -0.29) ||
      (b > -0.37 && b < -0.21 && a > 2.18 && (a < 2.38 || a > 3.78))
    )
      return false
  }
  return true
}
export function clear(p: Point, q: Point) {
  const n = Math.ceil(distance(p, q) * 30)
  for (let i = 1; i <= n; i++)
    if (
      !open({ x: p.x + ((q.x - p.x) * i) / n, z: p.z + ((q.z - p.z) * i) / n })
    )
      return false
  return true
}
// Use a small visibility graph. Every guided segment goes through the same collision check as walking.
const joints = [
  [-3.4, -2.4],
  [-3.33, -0.63],
  [-1.85, -0.74],
  [-1.79, -2.85],
  [1.57, -1.08],
  [1.93, -0.8],
  [3.19, -0.95],
  [3.16, 0.36],
  [2.47, 1.3],
  [4.37, 1.51],
  [4.37, 2.98],
  [2.49, 3.03],
  [-1.67, 2.29],
  [1.3, 2.26],
  [0.62, -2.94],
].map(([x, z]) => ({ x, z }))
export function path(from: Point, to: Point) {
  const nodes = [from, to, ...joints],
    cost = nodes.map(() => Infinity),
    parent: number[] = [],
    seen = new Set<number>()
  cost[0] = 0
  while (true) {
    let i = -1
    for (let j = 0; j < nodes.length; j++)
      if (!seen.has(j) && cost[j] < (i === -1 ? Infinity : cost[i])) i = j
    if (i < 0) return []
    if (i === 1) break
    seen.add(i)
    for (let j = 1; j < nodes.length; j++) {
      const next = cost[i] + distance(nodes[i], nodes[j])
      if (next < cost[j] && clear(nodes[i], nodes[j])) {
        cost[j] = next
        parent[j] = i
      }
    }
  }
  const result: Point[] = []
  for (let i = 1; i; i = parent[i]) result.unshift(nodes[i])
  return result
}
