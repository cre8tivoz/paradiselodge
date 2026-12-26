// Coordinates in metres. +X points towards Grey Street. Coming from the
// kitchen, -Z is Miller's left (stairs and reception), +Z is the parlour.
export type Level = 'upper' | 'ground' | 'rear' | 'inner'
export interface Position {
  x: number
  z: number
  level?: Level
}
export interface Pose extends Position {
  yaw: number
  pitch: number
}
export const groundY = -3.46,
  eye = 1.46
export const clamp = (v: number, a: number, b: number) =>
  Math.max(a, Math.min(b, v))
export const bedTarget = 3,
  doors = 4,
  corner = 5,
  landing = 6,
  gate = 7,
  returnDoor = 8,
  tape = 9,
  entry = 10,
  reception = 11,
  stairs = 12,
  roomDoor = 13,
  down = 14,
  hammer = 15,
  kitchen = 16,
  hall = 17,
  parlour = 18,
  rosie = 19,
  diary = 20,
  lighter = 21,
  sill = 22,
  coop = 23,
  exitSteps = 24,
  car = 25
export const targets = [
  [-1.72, 1.42, -0.57],
  [0.3, 1.195, 0.392],
  [0.77, 0.99, 0.532],
  [0.776, 0.819, 4],
  [1.96, 1.2, 1.48],
  [3.18, 0.96, 6],
  [-4.3, 0.54, 5.99],
  [-15.32, -2.32, 5.99],
  [2.08, 1.22, 1.48],
  [10.8, -4.79, 1],
  [3.98, -2.13, 1],
  [0.46, -2.32, -2.62],
  [-2.91, -1.36, -1.22],
  [-1.38, 1.32, -0.01],
  // At handrail height the marker clears the touch caption in both orientations.
  [-6.3, -0.48, 5.99],
  [-11.82, -3.02, 2.08],
  [-7.35, -2.14, 1],
  [-4.57, -2.19, 1],
  [-0.18, -2.14, 2.02],
  [0.74, -2.33, 4.31],
  [-0.58, -2.91, 3.78],
  [1.09, 0.996, 0.49],
  [1.914, 0.053, 1.51],
  [-11.42, -2.63, 2.21],
  [8.8, -4.18, 1],
  [16.74, -5.11, 0.59],
]
export const startPose: Pose = {
  x: -0.24,
  z: 3.24,
  yaw: -0.068,
  pitch: -0.176,
  level: 'upper',
}
export const bedside: Pose = {
  x: -0.78,
  z: 2.742,
  yaw: -2.154,
  pitch: -0.259,
  level: 'upper',
}
export function height(p: Position) {
  switch (p.level) {
    case 'ground':
      return groundY - clamp((p.x - 4) / 5.61, 0, 1) * 2.55
    case 'rear':
      return -0.04 - clamp((-p.x - 4.3) / 5.073, 0, 1) * 3.42
    case 'inner':
      return groundY * (1 - clamp((-p.z - 0.1) / 4.75, 0, 1))
    default:
      return onDeck(p) ? -0.04 : 0
  }
}
function view(
  id: number,
  x: number,
  z: number,
  level: Level = 'upper',
  pitch?: number,
): Pose {
  const [a, b, c] = targets[id]
  return {
    x,
    z,
    level,
    yaw: Math.atan2(x - a, z - c),
    pitch:
      pitch ??
      Math.atan2(b - eye - height({ x, z, level }), Math.hypot(a - x, c - z)),
  }
}
export const viewpoints: Record<number, Pose> = {
  0: view(0, -1.26, 1.74),
  1: startPose,
  2: view(2, 0.26, 1.77),
  3: bedside,
  // Lift Miller's gaze from the print without turning to walk back into 1A.
  [doors]: view(doors, 0.96, 1.48),
  5: view(5, 3.28, 2.65),
  6: view(6, 3.21, 6),
  7: view(7, -12.41, 5.99, 'ground'),
  8: view(8, 3.48, 1.48),
  9: { x: 15.55, z: 1.14, level: 'ground', yaw: 1.585, pitch: 0.217 },
  10: view(10, 8.48, 1, 'ground', 0.26),
  11: view(11, 0.35, -0.84, 'ground', -0.092),
  12: view(12, -2.9, 1.08, 'ground', 0.29),
  13: view(13, -1.4, -2.23),
  14: view(14, -3.8, 5.99, 'upper', -0.54),
  15: view(15, -11.25, 3.64, 'ground', -0.48),
  // The direct line from the gate clears the shed and meets the kitchen aisle.
  [kitchen]: view(kitchen, -8.27, 1, 'ground'),
  17: view(17, -6.86, 1, 'ground', -0.07),
  18: view(18, -1.05, 1, 'ground', -0.09),
  19: view(19, -0.04, 2.63, 'ground', -0.11),
  20: view(20, -0.65, 2.64, 'ground'),
  21: view(21, 0.85, 1.43),
  22: view(22, 0.96, 1.48),
  24: view(24, 4.46, 1, 'ground', -0.34),
  // Stay on the centreline of the steps, between the two constables.
  [car]: view(car, 12.6, 1, 'ground'),
  23: view(23, -10.45, 5.99, 'ground', -0.19),
}
export function onDeck(p: Position) {
  return (p.level ?? 'upper') === 'upper' && (p.x > 2.05 || p.z > 5.13)
}
export function location(p: Position) {
  if (p.level === 'rear') return 'Back stairs'
  if (p.level === 'inner') return 'Main stairs'
  if (p.level !== 'ground')
    return onDeck(p) ? 'Verandah' : p.z < 0 ? 'First floor' : 'Room 1A'
  if (p.x > 9.61) return 'Grey Street'
  if (p.x > 2.08) return 'Front steps'
  if (p.x < -7.36) return 'Backyard'
  if (p.x < -4.6) return 'Kitchen'
  if (p.z < 0 && p.x > -2) return 'Reception'
  if (p.z > 2) return 'Parlour'
  return p.x < -1.44 ? 'Hallway' : 'Foyer'
}
const door = [-1.86, -1.8, 0, 0.92]
const walls = [
  [-5, -2.3, 0, 5.13],
  [1.95, 2.05, -6, 0.49],
  [1.95, 2.05, 2.47, 5.13],
  [-2.3, 2.05, 5.05, 5.13],
]
const leaves = [
  [2.01, 3.01, 0.45, 0.77],
  [2.01, 3.01, 2.19, 2.51],
]
export const obstacles = [
  // Projecting sill and apron below the leadlight on the landing.
  [-3.441, -2.379, -6.17, -5.868],
  ...walls,
  ...leaves,
  ...[-2.1, 3.88].map((z) => [2.05, 2.26, z - 0.68, z + 0.68]),
  ...[0.67, -1.48, -3.38].map((x) => [x - 0.68, x + 0.68, 5.13, 5.34]),
  [-2.3, -1.86, -0.1, 0.03],
  [-0.96, 1.95, -0.1, 0.03],
  door,
  [-0.27, 1.29, 0.06, 0.69],
  [0.36, 1.87, 2.62, 4.94],
  [-0.18, 0.35, 4.36, 4.99],
  [-2.3, -1.62, 3.38, 4.92],
  [-2.19, -1.638, 1.74, 2.26],
  [1.65, 1.95, 0.25, 0.81],
  [1.65, 1.95, 2.1, 2.66],
]
export const portico = { x: 4.16, offset: 1.41, baseRadius: 0.263 }
const cameraRadius = 0.185
const furniture = [
  [-7.4, -4.63, -1, 0.01],
  [-7.38, -6.13, 0.12, 0.34],
  [-7.4, -4.63, 2.1, 3],
  [-1.1, 1.92, -3.9, -1.69],
  [-1.21, 0.08, 3.42, 4.88],
  [-1.93, -1.36, 2.6, 4.92],
  [0.36, 1.94, 3.91, 5.1],
  [1.29, 2.07, 2.47, 3.74],
  [-14.2, -11.34, -2.94, 1.96],
  [-11.34, -9.68, -1.5, 2.3],
  [-9.17, -7.34, 5.14, 6.83],
  [-12.02, -11.62, 1.92, 2.23],
  [10.54, 11.06, -0.95, -0.22],
  [10.54, 11.06, 2.22, 2.95],
  // The widest stone cap on each gatepost and the fence beyond it.
  ...[-0.96, 2.96].map((z) => [9.307, 10.053, z - 0.373, z + 0.373]),
  [9.666, 9.774, -2.5, -1.28],
  [9.666, 9.774, 3.28, 4.5],
]
function hits(x: number, z: number, boxes: number[][]) {
  return boxes.some(
    ([a, b, c, d]) =>
      (x - clamp(x, a, b)) ** 2 + (z - clamp(z, c, d)) ** 2 < cameraRadius ** 2,
  )
}
// Insets include the camera radius. The two flights have distinct levels
// so a player under the landing can't jump onto the floor above.
function pass(level: Level, x: number, z: number): Level | undefined {
  const inside = (a: number, b: number, c: number, d: number) =>
    x >= a && x <= b && z >= c && z <= d
  const back = z >= 5.49 && z <= 6.49
  // Leave shoulder clearance between the newels on the main stair.
  const front = Math.abs(x + 2.91) <= 0.35
  if (level === 'rear') {
    if (!back) return
    return x >= -4.3 ? 'upper' : x <= -9.373 ? 'ground' : 'rear'
  }
  if (level === 'inner') {
    if (!front) return
    return z >= -0.1 ? 'ground' : z <= -4.85 ? 'upper' : 'inner'
  }
  if (level === 'upper') {
    if (back && x < -4.3) return 'rear'
    if (front && z > -4.85 && z < -4.65) return 'inner'
    if (
      (inside(-2.1, 3.49, -0.2, 4.87) ||
        inside(2.23, 3.49, -3.62, 6.62) ||
        inside(-4.3, 3.49, 5.32, 6.62) ||
        inside(-1.99, -0.79, -6.04, 0.05) ||
        inside(-3.48, -0.79, -6.04, -5.22) ||
        (front && z >= -5.22 && z <= -4.85)) &&
      !hits(x, z, obstacles)
    )
      return level
    return
  }
  if (front && z < -0.1 && z > -0.3) return 'inner'
  if (back && x > -9.373 && x < -9.2) return 'rear'
  // The inner columns overlap the top tread. Mirror about the stair centre
  // so the camera can slide along either round base.
  if (
    (x - portico.x) ** 2 + (Math.abs(z - 1) - portico.offset) ** 2 <
    (portico.baseRadius + cameraRadius) ** 2
  )
    return
  if (
    (inside(9.61, 16.66, -2.35, 4.35) ||
      inside(4, 9.62, -0.28, 2.28) ||
      inside(1.69, 4.1, 0.37, 1.63) ||
      inside(-4.39, 1.81, 0.24, 1.76) ||
      (front && z >= -0.1 && z <= 0.66) ||
      inside(-0.88, 1.73, -1.52, -0.24) ||
      inside(-0.44, 1.31, -0.35, 0.42) ||
      inside(-1.62, 1.66, 2.25, 4.74) ||
      inside(-0.91, 0.56, 1.65, 2.41) ||
      inside(-7.13, -4.79, -0.57, 2.51) ||
      inside(-7.94, -4.09, 0.41, 1.59) ||
      inside(-15.05, -7.61, -2.71, 11.39)) &&
    !hits(x, z, furniture)
  )
    return level
}
export function move(p: Pose, side: number, forward: number) {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  const count = Math.max(1, Math.ceil(Math.hypot(side, forward) / 0.045))
  for (let n = 0; n < count; n++) {
    const x = p.x + (c * side - s * forward) / count,
      z = p.z + (-s * side - c * forward) / count
    const a = pass(p.level ?? 'upper', x, p.z)
    if (a) {
      p.x = x
      p.level = a
    }
    const b = pass(p.level ?? 'upper', p.x, z)
    if (b) {
      p.z = z
      p.level = b
    }
  }
}
const occluders = [
  ...walls,
  ...leaves,
  door,
  [-2.3, -1.823, -0.1, 0.1],
  [-0.986, 1.95, -0.1, 0.1],
]
export function hasSightLine(p: Position, id: number) {
  const zone = location(p)
  if (id === 0)
    return zone === 'Room 1A' || zone === 'First floor'
      ? clearLine(p, id)
      : false
  if (id === car) return zone === 'Grey Street'
  if (id === exitSteps) return zone === 'Front steps' || zone === 'Foyer'
  if (id === roomDoor) return zone === 'First floor'
  if (id === returnDoor || id === corner || id === landing || id === down) {
    if (!onDeck(p)) return false
    if (id === corner && p.z > 5.45) return false
    if (id === landing && (p.z < 5.38 || p.x <= -2.6)) return false
    if (id === down && p.x > -2.6) return false
    return clearLine(p, id)
  }
  if (id === coop) return zone === 'Backyard' && p.z > 4.2
  if (id === gate || id === hammer || id === kitchen)
    return (
      zone === 'Backyard' &&
      (id !== hammer || (p.z > 2.26 && p.z < 6.92)) &&
      (id !== kitchen || (p.z < 5.2 && p.x > -11.38))
    )
  if (id === tape) return zone === 'Grey Street' && p.x > 11.28
  if (id === entry)
    return zone === 'Front steps' || (zone === 'Grey Street' && p.x <= 11.28)
  if (id === reception)
    return zone === 'Reception' || (zone === 'Foyer' && p.x > -0.91)
  if (id === stairs)
    return zone === 'Hallway' || zone === 'Foyer' || zone === 'Main stairs'
  if (id === hall) return zone === 'Kitchen'
  if (id === parlour) return zone === 'Foyer' || zone === 'Hallway'
  if (id === rosie || id === diary) return zone === 'Parlour'
  return zone === 'Room 1A' && clearLine(p, id)
}
function clearLine(p: Position, id: number) {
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
export function distance(a: Position, b: Position) {
  return Math.hypot(a.x - b.x, a.z - b.z)
}
// Only join waypoints when the entire segment is walkable, including any
// change of level. Manual steering uses the same collision function.
function visible(a: Position, b: Position) {
  let level = a.level ?? 'upper'
  const n = Math.max(1, Math.ceil(distance(a, b) / 0.04))
  for (let i = 1; i <= n; i++) {
    const l = pass(
      level,
      a.x + ((b.x - a.x) * i) / n,
      a.z + ((b.z - a.z) * i) / n,
    )
    if (!l) return false
    level = l
  }
  return level === (b.level ?? 'upper')
}
function nodes(level: Level, points: number[][]): Position[] {
  return points.map(([x, z]) => ({ x, z, level }))
}
const links = [
  ...nodes('ground', [
    [-10.65, -2.22],
    [-8.34, -2.22],
    [1.04, 2.27],
    [11.65, -1.68],
    [11.65, 3.6],
    // Recover the guided route from either side of the stone piers,
    // including the gap between a pier and the constable in front of it.
    [10.3, -1.68],
    [10.3, 3.68],
    [10.3, 1],
    [16, 1],
    [10, 1],
    [4, 1],
    [1.1, 1],
    [0.42, 1],
    [0.42, -0.52],
    [-0.24, 1],
    [-0.23, 2.63],
    [-1.1, 2.65],
    [0.8, 3.2],
    [-2.92, 1],
    [-2.92, 0],
    [-4, 1],
    [-5.1, 1],
    [-6.8, 1],
    [-8.27, 1],
    [-8.27, 3.48],
    [-9.77, 3.51],
    [-10.15, 6],
    [-11.69, 3.55],
    [-14.74, 3.45],
    [-14.77, -1],
    [-14.72, 9],
    [-10, 8],
    [-8.25, 8],
  ]),
  ...nodes('inner', [
    [-2.92, -0.34],
    [-2.92, -4.61],
  ]),
  ...nodes('upper', [
    [3.26, -3.34],
    [-2.15, 6.07],
    [-0.43, 6.07],
    [-2.05, 0.81],
    [-2.04, 1.38],
    [-1.33, 1.42],
    [-2.92, -5.44],
    [-1.41, -5.44],
    [-1.41, -0.42],
    [-1.4, 1.36],
    [-0.36, 1.42],
    [-0.43, 3.2],
    [-0.7, 4.1],
    [0.88, 1.48],
    [2.68, 1.48],
    [3.33, 1.48],
    [3.33, -1.3],
    [3.3, 3.12],
    [3.25, 6],
    [2.63, 6],
    [-3.87, 6],
  ]),
  ...nodes('rear', [
    [-4.55, 6],
    [-9.12, 6],
  ]),
]
const edges = links.map((a, i) =>
  links.flatMap((b, j) => (i !== j && visible(a, b) ? [j] : [])),
)
export function pathTo(p: Position, goal: Position): Position[] {
  if (visible(p, goal)) return [goal]
  const costs = links.map((a) => (visible(p, a) ? distance(a, p) : Infinity))
  const prev = links.map(() => -1),
    done = new Set<number>()
  let last = -1,
    total = Infinity
  while (done.size < links.length) {
    let i = -1
    for (let j = 0; j < links.length; j++)
      if (!done.has(j) && (i < 0 || costs[j] < costs[i])) i = j
    if (costs[i] >= total) break
    done.add(i)
    const cost = costs[i] + distance(links[i], goal)
    if (cost < total && visible(links[i], goal)) {
      total = cost
      last = i
    }
    for (const j of edges[i]) {
      const d = costs[i] + distance(links[i], links[j])
      if (d < costs[j]) {
        costs[j] = d
        prev[j] = i
      }
    }
  }
  if (last < 0) return []
  const result = [goal]
  for (let i = last; i !== -1; i = prev[i]) result.unshift(links[i])
  return result
}

// Guided movement samples the same walkable segments checked by visible().
// Split the route once so even slow frames cross each stair boundary in order.
export function stepsTo(from: Position, to: Position) {
  const steps: Position[] = []
  let a = from,
    level = from.level ?? 'upper'
  for (const b of pathTo(from, to)) {
    const n = Math.max(1, Math.ceil(distance(a, b) / 0.04))
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n,
        z = a.z + ((b.z - a.z) * i) / n
      const next = pass(level, x, z)
      if (!next) return []
      steps.push({ x, z, level: next })
      level = next
    }
    a = b
  }
  return steps
}
export const route = [
  tape,
  entry,
  reception,
  stairs,
  roomDoor,
  bedTarget,
  1,
  2,
  lighter,
  sill,
  doors,
  corner,
  landing,
  down,
  coop,
  hammer,
  gate,
  kitchen,
  hall,
  parlour,
  rosie,
  diary,
  exitSteps,
  car,
]
export function inReach(p: Position, id: number) {
  const [x, , z] = targets[id]
  return (
    hasSightLine(p, id) &&
    distance(p, { x, z }) <=
      (id === car
        ? 4.55
        : id === hammer
          ? 2.18
          : id === gate
            ? 3.25
            : id === reception
              ? 3.05
              : 3.55)
  )
}
