export type Point = { x: number; z: number }
export const door = { x: -0.5, z: -4.54 }
export const bar = { x: -2.58, z: -0.54 }
export const spawn = { x: -0.25, z: 5.92, yaw: 0.04, pitch: -0.08 }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
// The centre of every row is clear, including through the open street door.
export function open({ x, z }: Point) {
  if (z > 5.96 || z < -3.82) return false
  // Align the left edge of the doorway with the first stool. A held
  // forward input can slide past it without getting trapped at the jamb.
  if (z > 3.5) return x >= -0.65 && x < 0.31
  if (x < -1.04 || x > 3.17) return false
  if (z > -2.66 && z < 3.05 && x > 0.68) return false
  if (
    x < -0.65 &&
    [3.27, 1.88, -1.92, -3.05].some((at) => Math.abs(z - at) < 0.51)
  )
    return false
  return x < 0.31 || z > -2.61
}
export function route(p: Point, chase: boolean) {
  const way: Point[] = []
  if (Math.abs(p.x + 0.25) > 0.02) way.push({ x: -0.25, z: p.z })
  way.push({ x: -0.25, z: chase ? -3.29 : 0.37 })
  return way
}
