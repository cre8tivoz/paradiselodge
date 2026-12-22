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
