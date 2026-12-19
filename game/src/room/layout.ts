// Metres. The door and chest are on the north wall at z=0.
const door = [-1.86, -1.8, 0, 0.92]
export const obstacles = [
  [-2.3, -1.86, -0.7, 0.03],
  [-0.96, 1.95, -0.7, 0.03], // north wall
  door, // open door leaf
  [-0.27, 1.29, 0.06, 0.69], // chest and projecting lip
  [0.36, 1.87, 2.62, 4.94], // bed
  [-0.18, 0.35, 4.36, 4.99], // bedside table
  [-2.3, -1.62, 3.38, 4.92], // wardrobe
  [-2.19, -1.638, 1.74, 2.26], // chair
  [1.65, 1.95, 0.25, 0.81], // curtains flanking the French doors
  [1.65, 1.95, 2.1, 2.66],
]
export interface Pose {
  x: number
  z: number
  yaw: number
  pitch: number
}
export const startPose: Pose = { x: -0.24, z: 3.24, yaw: -0.068, pitch: -0.176 }
export const bedside = { x: -0.78, z: 2.742, yaw: -2.154, pitch: -0.259 }
export const bedTarget = 3
export const eye = 1.46
export const targets = [
  [-1.58, 1.42, -0.57],
  [0.3, 1.195, 0.392],
  [0.77, 0.99, 0.532],
  [0.776, 0.819, 4.0],
]
export const clamp = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(max, x))
function clear(x: number, z: number) {
  const r = 0.185
  return !obstacles.some(
    ([a, b, c, d]) => Math.hypot(clamp(x, a, b) - x, clamp(z, c, d) - z) < r,
  )
}
export function move(p: Pose, side: number, forward: number) {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  const count = Math.max(1, Math.ceil(Math.hypot(side, forward) / 0.07))
  for (let n = 0; n < count; n++) {
    const x = clamp(p.x + (c * side - s * forward) / count, -2.08, 1.7)
    if (clear(x, p.z)) p.x = x
    const z = clamp(p.z + (-s * side - c * forward) / count, -0.14, 4.81)
    if (clear(p.x, z)) p.z = z
  }
}

// The player and the interaction targets are above the low furniture.
// Clip the line segment in plan against the tall solids, including both jambs.
const occluders = [door, [-2.3, -1.823, -0.1, 0.1], [-0.986, 1.95, -0.1, 0.1]]
export function hasSightLine(p: Pick<Pose, 'x' | 'z'>, id: number) {
  const [x, , z] = targets[id]
  return !occluders.some(([left, right, near, far]) => {
    let start = 0,
      end = 1
    function clip(from: number, to: number, min: number, max: number) {
      if (Math.abs(to - from) < 1e-8) return from >= min && from <= max
      const a = (min - from) / (to - from),
        b = (max - from) / (to - from)
      start = Math.max(start, Math.min(a, b))
      end = Math.min(end, Math.max(a, b))
      return start <= end
    }
    return clip(p.x, x, left, right) && clip(p.z, z, near, far)
  })
}
