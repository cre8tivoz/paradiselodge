// node game/tools/bake-moretti.mjs from the repo root, with ffmpeg on PATH.
// Project the three views once so the runtime needs only one UV and sampler.
import { execFileSync } from 'node:child_process'
import { sections, smooth, surface } from '../src/cid/moretti.ts'
const source = execFileSync(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-i',
    'archive/v1/images/characters/moretti-detail-sheet.jpg',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-',
  ],
  { maxBuffer: 4e6 },
)
const tex = Buffer.alloc(1024 * 1024 * 3)
const mix = (x, y, k) => x + (y - x) * k
function sample(x, y, k) {
  const i = (Math.floor(y) * 1264 + Math.floor(x)) * 3 + k
  const row = (j) => mix(source[j], source[j + 3], x % 1)
  return mix(row(i), row(i + 3792), y % 1)
}
for (let v = 0; v < 660; v++) {
  const h = Math.min(125, 125 - (v - 4) / 1.8)
  const idx = Math.max(
    1,
    sections.findIndex((row) => row[0] >= h),
  )
  const l = sections[idx - 1],
    r = sections[idx]
  const section = l.map((n, i) => mix(n, r[i], (h - l[0]) / (r[0] - l[0])))
  for (let u = 0; u < 1024; u++) {
    const a = ((u + 0.5) / 512 - 1) * Math.PI,
      side = Math.abs(a)
    const { x, y, z } = surface(a, section)
    // Front landmarks in the detail sheet. Avoid baking the ears a second time.
    const jaw = smooth((-h - 66) / 48) * smooth((h + 150) / 30)
    const neck = smooth((-h - 105) / 35)
    const frontX =
      1041 + Math.sign(x) * Math.min(111 - 20 * neck, Math.abs(x) * 1.71)
    const frontY =
      244 - Math.min(106, y) * 1.78 - 14 * jaw * smooth((side - 0.35) / 0.7)
    const profileX = Math.min(680, Math.max(618, 649 + z * 0.44))
    const profileY = Math.max(48, 89 - y * 0.464)

    const blend = smooth((side - 0.77) / 0.65)
    const rear = smooth((side - 1.6) / 0.53)
    const crown = smooth((y - 84) / 34)
    const fade = smooth((-h - 157) / 25)
    for (let k = 0; k < 3; k++) {
      const throatY = 478 + (frontY - 478) * 0.59
      const front = sample(
        frontX,
        Math.min(mix(frontY, throatY, fade), 607 - Math.abs(x) * 1.62 * fade),
        k,
      )
      const behindEar =
        smooth((profileX - 644) / 6) *
        smooth((119 - profileY) / 6) *
        smooth((profileY - 83) / 7) *
        smooth((675 - profileX) / 8)
      const temple =
        mix(
          sample(profileX, Math.min(profileY, 139), k),
          sample(643, Math.min(profileY, 139), k),
          behindEar,
        ) * 0.91
      const back =
        sample(241 + x * 0.3, Math.min(132, Math.max(48, 88 - y * 0.42)), k) *
        0.93
      let value = mix(front, mix(temple, back, rear), blend)
      value = mix(
        value,
        sample(1040 + Math.sin(a) * 70, 80 + z * 0.35, k),
        crown,
      )
      value = mix(
        value,
        sample(1041 + x * 0.65, 494 + Math.min(42, (-h - 145) * 0.48), k) *
          0.88,
        neck * blend,
      )
      const grain = Math.sin(u * 348.83 + v * 413.65) * 419.8
      tex[(v * 1024 + u) * 3 + k] = Math.round(
        Math.max(
          0,
          Math.min(255, value + (grain - Math.floor(grain) - 0.5) * 7 * blend),
        ),
      )
    }
  }
}
// The helix and lobe are modelled separately, with their own projection.
for (let y = 0; y < 105; y++)
  for (let x = 0; x < 64; x++)
    for (let k = 0; k < 3; k++)
      tex[((661 + y) * 1024 + x) * 3 + k] = sample(
        647 + x * 0.32,
        86 + y * 0.31,
        k,
      )
for (let y = 0; y < 240; y++)
  source.copy(
    tex,
    ((672 + y) * 1024 + 800) * 3,
    ((428 + y) * 1264 + 829) * 3,
    ((428 + y) * 1264 + 1045) * 3,
  )
const full = execFileSync(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-i',
    'archive/v1/images/characters/moretti-sheet.png',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-',
  ],
  { maxBuffer: 6e6 },
)
for (let y = 0; y < 340; y++) {
  full.copy(
    tex,
    ((672 + y) * 1024 + 80) * 3,
    ((137 + y) * 1536 + 120) * 3,
    ((137 + y) * 1536 + 470) * 3,
  )
  source.copy(
    tex,
    ((672 + y) * 1024 + 440) * 3,
    ((100 + y) * 1264 + 65) * 3,
    ((100 + y) * 1264 + 415) * 3,
  )
}
// Isolate the iris from the frontal detail sheet. Extend the visible arc
// under the lids, retaining the source pupil colour and catchlight.
for (let y = -26; y <= 26; y++)
  for (let x = -35; x <= 35; x++) {
    const r = Math.hypot(x * 0.86, y)
    const iris = 1 - smooth((r - 8.5) / 1.6)
    for (let k = 0; k < 3; k++) {
      const sclera = [199, 175, 161][k] - 2.6 * Math.abs(x)
      const pigment = sample(988 + x * 0.96, 244 + y * (y < 0 ? 0.66 : 0.81), k)
      tex[((850 + y) * 1024 + 36 + x) * 3 + k] = mix(sclera, pigment, iris)
    }
  }
// Rectify the embroidered shield from the approved doorway portrait.
// Corners of the lettering and the tip are measured in the 1672px frame.
// Pack a panel with cloth gutters so the patch follows the moving sleeve.
const portrait = execFileSync(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-i',
    'game/public/art/moretti.webp',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-',
  ],
  { maxBuffer: 5e6 },
)
for (let y = 0; y < 208; y++)
  for (let x = 0; x < 208; x++) {
    const u = (x - 51) / 106,
      v = (y - 41) / 123
    const edge = (u - 0.5) ** 2
    const sx = 262 + 67 + 114 * u - v * (66 + 22 * u) + 12 * v * v
    const sy = 650 + 42 + 29 * u - 19 * (1 - 4 * edge) + v * (194 - 28 * u)
    const cx = Math.round(Math.max(280, Math.min(450, sx)))
    const cy = Math.round(Math.max(655, Math.min(876, sy)))
    const idx = 3 * (cy * 1672 + cx)
    // The photographed embroidery curves away from the camera at the left.
    // Keep only the shield, excluding the dark shirt and shadow around it.
    const lower = smooth((v - 0.43) / 0.62)
    const left = 0.009 - 0.1 * Math.sin(v * 3.14) + 0.34 * lower * lower
    const right = 1.02 - 0.038 * v - 0.55 * lower ** 1.26
    const mask = smooth(
      Math.min(u - left, right - u, v + 0.014, 0.992 - v) / 0.014,
    )
    for (let k = 0; k < 3; k++) {
      const cloth = sample(845 + (x % 60) * 0.3, 602 + y * 0.24, k)
      const gold = smooth(
        (0.028 - Math.min(u - left, right - u, v + 0.014, 0.992 - v)) / 0.014,
      )
      const thread = mix(
        portrait[idx + k] * 2.4 + [0, 9, 27][k],
        [204, 151, 53][k],
        gold,
      )
      tex[((798 + y) * 1024 + 804 + x) * 3 + k] = Math.min(
        255,
        mix(cloth, thread, mask),
      )
    }
  }
execFileSync(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-s',
    '1024x1024',
    '-i',
    '-',
    '-quality',
    '90',
    'game/public/chapter/joey.webp',
  ],
  { input: tex },
)
