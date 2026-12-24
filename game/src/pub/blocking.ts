import { bar, door } from './layout.ts'
export const splitAt = 2.95
export const escapeAt = 3.1
export const ease = (v: number) => {
  const t = Math.min(1, Math.max(0, v))
  return t * t * (3 - 2 * t)
}
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const seat = { x: -0.45, z: 0.4 }
export const confrontation = { x: 2.21, z: -1.59 }
export const bearing = Math.atan2(
  seat.x - confrontation.x,
  seat.z - confrontation.z,
)
// Positions in metres along the men's line and perpendicular to it.
export function atPool(side: number, depth: number) {
  return {
    x: confrontation.x + Math.cos(bearing) * side - Math.sin(bearing) * depth,
    z: confrontation.z - Math.sin(bearing) * side - Math.cos(bearing) * depth,
  }
}
// The only way out is behind the counter, then left around the end.
export function escape(t: number) {
  const progress = Math.max(0, t - 0.67)
  const u = Math.min(1, progress / 2.35)
  const metres =
    ((u < 0.15
      ? (u * u) / 0.3
      : u > 0.85
        ? 0.85 - (1 - u) ** 2 / 0.3
        : u - 0.075) /
      0.85) *
    5.77
  const corner = Math.min(Math.PI / 2, Math.max(0, (metres - 3.37) / 0.63))
  const x =
    bar.x +
    0.63 * (1 - Math.cos(corner)) +
    Math.max(0, metres - 3.37 - (0.63 * Math.PI) / 2)
  const z = bar.z - Math.min(3.37, metres) - 0.63 * Math.sin(corner)
  const lock = ease((progress - 1.89) / 0.46)
  return {
    x,
    z,
    yaw: -1.94 * (1 - ease((t - 0.58) / 0.47)) - corner + lock * 1.72,
    metres,
    lock,
    speed: ease(u / 0.135) * (1 - ease((u - 0.81) / 0.19)),
  }
}
export function intervention(t: number) {
  const u = Math.max(0, Math.min(1, (t - 0.65) / 1.66))
  const split = ease((t - 1.99) / 0.8)
  const stride =
    (u < 0.14
      ? (u * u) / 0.28
      : u > 0.86
        ? 0.86 - (1 - u) ** 2 / 0.28
        : u - 0.07) / 0.86
  const body = atPool(0, -0.365)
  const x = mix(0.05, body.x, stride ** 3.12) + 0.74 * (1 - ease(stride / 0.39))
  const z = mix(2.78, body.z, stride)
  return {
    x,
    z,
    yaw: mix(0.66, bearing, ease((stride - 0.12) / 0.69)),
    metres: stride * 4.67,
    split,
    speed: ease(u / 0.14) * (1 - ease((u - 0.76) / 0.24)),
  }
}
export const latch = { x: door.x - 0.34, z: -5.07 }

// Both runners take 1.06 m steps. Each ankle travels backwards relative
// to the hip at ground speed during stance, then folds under for recovery.
export const stepLength = 1.06
export function footfall(metres: number, leg: number) {
  const cycle = stepLength * 2
  const phase = (metres / cycle + leg * 0.5) % 1
  const contact = 0.34
  const u = Math.max(0, (phase - contact) / (1 - contact))
  const lift = Math.sin(Math.PI * u)
  return {
    forward: cycle * (contact / 2 - phase + ease(u)),
    rise: 0.19 * lift * lift * (1 + 0.35 * Math.cos(Math.PI * u)),
    toe: -0.34 * lift * (1 + 0.72 * Math.cos(Math.PI * u)),
  }
}
