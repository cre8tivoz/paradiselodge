export type Point = { x: number; z: number }
export const spawn = { x: 0.55, z: 7.1, yaw: 0.065, pitch: -0.045 }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const at = (x: number, z: number) => ({ x, z })
// Overlapping walkable rectangles. The overlap at each transition is wide
// enough for both the automatic route and a player sliding along an edge.
const areas = [
  [-4, 4.36, 4.7, 7.2],
  [2.05, 2.9, 3.22, 5.25],
  [1.77, -11.7, 3.41, 3.6],
  [-2.96, -16.55, 3.41, -10.55],
]
export function open({ x, z }: Point) {
  return areas.some(([l, t, r, b]) => x >= l && x <= r && z >= t && z <= b)
}
export const gate = at(-1.48, -16.51)
export function route(p: Point) {
  const via: Point[] = []
  if (p.z >= 4.36) via.push(at(2.5, 4.64))
  if (p.z > 3.6) via.push(at(2.55, 3.5))
  if (p.z > -10.55) via.push(at(2.52, -10.97))
  if (p.z > -11.7 && p.x > 1.5) via.push(at(1.62, -12.1))
  if (p.z > -14.5) via.push(at(-1.18, -14.6))
  return [...via, gate]
}
// Distance along Rakov's route, in metres. He checks behind him at
// the two blind corners so the player can always see the escape.
export function lead(p: Point) {
  if (p.z > 5.9 || (p.z >= 4.36 && (p.x < 0.6 || p.x > 4))) return 0
  if (p.z > -7.6) return Math.min(13.25, 8.6 - p.z)
  if (p.z > -11) return 16.2
  return 25
}
export function phase(p: Point) {
  return p.z > 5.9
    ? 'street'
    : p.z > -9
      ? 'passage'
      : p.z > -14
        ? 'yard'
        : 'fence'
}

// The low panel faces north in the set. Right is positive X (negative yaw).
export const laneView = { yaw: 0.34, pitch: -0.04 }
export const custodyView = { yaw: -0.865, pitch: -0.51 }
export function inSight(yaw: number, pitch: number, aspect: number) {
  return (
    Math.abs(yaw - custodyView.yaw) < (aspect < 0.8 ? 0.15 : 0.32) &&
    Math.abs(pitch - custodyView.pitch) < 0.205
  )
}
