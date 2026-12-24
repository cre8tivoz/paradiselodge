// Node 24 + ffmpeg, from the repo root. Offline UV projection only.
// The historical files stay out of the build and the browser.
import { execFileSync } from 'node:child_process'
import { likeness } from '../src/cid/likeness.ts'
import { sections, smooth } from '../src/cid/moretti.ts'
const dir = 'archive/v1/images/characters/'
const load = (file) =>
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-i',
      file.startsWith('game/') ? file : dir + file,
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-',
    ],
    { maxBuffer: 6e6 },
  )
const mix = (a, b, t) => a + (b - a) * t
const clamp = (a, l, h) => Math.max(l, Math.min(h, a))
// Front eye centre, interocular half distance, chin, ear, rear and
// side landmarks on the 1264px sheet. Body centre and y limits on full sheet.
for (const [
  name,
  cx,
  cy,
  iris,
  chin,
  ear,
  earY,
  back,
  profile,
  profileY,
  sign,
  width,
  body,
  top,
  belt,
] of [
  ['mark', 1045, 228, 59, 477, 904, 270, 236, 641, 76, -1, 1536, 294, 171, 426],
  [
    'victor',
    1053,
    283,
    70,
    538,
    889,
    326,
    224,
    657,
    84,
    1,
    1694,
    305,
    165,
    426,
  ],
  [
    'sterling',
    1038,
    228,
    52,
    407,
    916,
    278,
    281,
    664,
    77,
    1,
    1536,
    351,
    169,
    448,
  ],
]) {
  if (process.argv.includes('--stewart') && name !== 'sterling') continue
  const tex = Buffer.alloc(1024 * 1024 * 3)
  const detail = load(name + '-detail-sheet.jpg'),
    full = load(name + '-sheet.png')
  const sample = (x, y, k) => {
    x = clamp(x, 0, 1262)
    y = clamp(y, 0, 846)
    const i = 3 * (Math.floor(y) * 1264 + Math.floor(x)) + k
    const row = (j) => mix(detail[j], detail[j + 3], x % 1)
    return mix(row(i), row(i + 3792), y % 1)
  }
  const ken = name === 'sterling',
    mark = name === 'mark'
  // The daytime close-up is the expression Miller sees across the bar.
  // Correct the camera roll and the slight turn using the eyes, alae,
  // lip seam and chin. Keep the side views for the temples and ears.
  const bar = ken && load('game/public/pub/05.webp')
  function publican(x, y, k) {
    const lips = smooth((-y - 43) / 22)
    const nose = Math.exp(-(((y + 35) / 21) ** 2) - (x / 23) ** 2)
    const u =
      475 +
      299 +
      11 * lips -
      2 * nose +
      2 * smooth(y / 55) +
      x * (1.48 - 0.065 * lips)
    const v =
      195 - y * (y > 0 ? 1.78 : 1.41) - 0.17 * x + 9 * smooth((-y - 73) / 33)
    const i = (Math.floor(v) * 1672 + Math.floor(u)) * 3 + k
    const scan = (j) => mix(bar[j], bar[j + 3], u % 1)
    // Lift the shadow side before applying the room's directional light.
    return (
      mix(scan(i), scan(i + 5016), v % 1) *
      (1.26 - 0.0033 * x) *
      [0.94, 1.055, 1.11][k]
    )
  }
  const surface = likeness(ken ? 'stewart' : name)
  // Photo rows at the brow, hairline and swept crown, then nose, lip
  // and underjaw. The beard extends well below Mark's bottom lip.
  const rows = mark
    ? [191, 94, 45, 309, 358, 454]
    : ken
      ? [194, 96, 37, 293, 331, 404]
      : [239, 132, 62, 390, 436, 527]
  const landmark = [-109, -65, -42, 0, 18, 62, 90]
  const photo = [rows[5], rows[4], rows[3], cy, rows[0], rows[1], rows[2]]
  function project(y) {
    const i = Math.max(
      1,
      landmark.findIndex((p) => p >= Math.min(90, y)),
    )
    return mix(
      photo[i - 1],
      photo[i],
      clamp((y - landmark[i - 1]) / (landmark[i] - landmark[i - 1]), 0, 1),
    )
  }
  for (let v = 0; v < 660; v++) {
    const h = Math.min(125, 125 - (v - 4) / 1.8)
    const i = Math.max(
      1,
      sections.findIndex((r) => r[0] >= h),
    )
    const l = sections[i - 1],
      r = sections[i]
    const row = l.map((p, j) => mix(p, r[j], (h - l[0]) / (r[0] - l[0])))
    for (let u = 0; u < 1024; u++) {
      const a = ((u + 0.5) / 512 - 1) * Math.PI,
        side = Math.abs(a)
      const { x, y, z } = surface(a, row)
      const neck =
        smooth((-h - 104) / 19) +
        smooth((side - 1.1) / 0.6) *
          smooth((-h - 79) / 24) *
          (1 - smooth((-h - 104) / 19))
      const fy = project(y)
      const jaw = smooth((-y - 30) / 72)
      const fx =
        cx + ((x * iris) / 31) * (1 + (mark ? 0.12 : ken ? 0.04 : 0) * jaw)
      // Turn towards the side photograph before the edge of the face.
      // No repeated border texel across the underside of a cheek.
      const py = clamp(
        profileY - y * 0.426,
        ken ? 24 : mark ? 34 : 42,
        profileY + (mark ? 47 : 36),
      )
      const px =
        profile + sign * clamp((z - 12) * 0.426, -34, ken ? 27 : mark ? 29 : 18)
      // The actual ear is a separate surface. Exclude the photographed
      // lobe here while preserving the hairline above and jaw beneath.
      const earMask =
        smooth((14 - Math.abs(px - profile)) / 6) *
        smooth((py - profileY + 7) / 6) *
        smooth((profileY + 30 - py) / 6)
      const rear = smooth((side - 1.55) / 0.54)
      const blend = smooth((side - 0.66 + 0.14 * jaw) / 0.64)
      const crown = smooth((y - 75) / 28)
      const hairTop = ken ? 24 : mark ? 29 : 46
      const hairRadius = ken ? 151 : mark ? 145 : 165
      // Follow the photographed arc into the temples and keep the grey
      // studio surround outside the projection, even at the parting.
      const hx = Math.sin(a * 1.15) * hairRadius
      const hy = hairTop + hairRadius * (1 - Math.abs(Math.cos(a * 1.15))) + 12
      const scalp = smooth((y - 6) / 42)
      const hairX = mix(fx, cx + hx + (ken ? 0.25 : 0.12) * (y - 48), scalp)
      const hairY = mix(fy, Math.max(hy + (89 - y) * 0.33, fy), scalp)
      // Fill the gap between the receding frontal hairline and sideburn
      // with a strip from each man's own side view, above the ear.
      const temples =
        smooth((side - 0.71) / 0.34) *
        (1 - smooth((side - 1.25) / 0.32)) *
        smooth((y - 11 - 33 * (1 - smooth((side - 0.84) / 0.42))) / 20) *
        (1 - crown)
      const sweep = (1.35 - side) * 32 - (y - 50) * 0.12
      for (let k = 0; k < 3; k++) {
        const temple = mix(
          sample(px, py, k),
          sample(profile - sign * 13, py, k),
          earMask,
        )
        const nape = sample(
          back + x * 0.33,
          clamp(profileY - y * 0.45, ken ? 30 : mark ? 35 : 41, profileY + 39),
          k,
        )
        let colour = mix(
          sample(hairX, hairY, k),
          mix(temple, nape, rear),
          blend,
        )
        colour = mix(
          colour,
          sample(
            profile - sign * (sweep - (ken ? 8 : 0)),
            clamp(profileY - y * 0.38, ken ? 34 : mark ? 37 : 48, profileY - 6),
            k,
          ),
          temples * 0.93,
        )
        colour = mix(
          colour,
          sample(
            cx + x * 1.17 + (ken ? 0.34 : 0.1) * (z + 60),
            hairTop + 12 + x * x * 0.006 + (z + 65) * 0.25,
            k,
          ),
          crown,
        )
        colour = mix(
          colour,
          sample(cx + x * 0.84, chin + 34 + clamp(-h - 122, 0, 61) * 0.57, k) *
            0.9,
          Math.max(
            neck,
            smooth((-h - 108) / 10),
            smooth((-y - 62) / 36) * smooth((side - 0.38) / 0.55),
          ),
        )
        if (ken) {
          const face =
            smooth((1.31 - side) / 0.54) *
            smooth((y + 120) / 21) *
            smooth((76 - y) / 32)
          if (face > 0) colour = mix(colour, publican(x, y, k), face)
          colour *= 1 - 0.23 * smooth((y - 47) / 40)
        }
        tex[(v * 1024 + u) * 3 + k] = clamp(colour, 0, 255)
      }
    }
  }
  for (let y = -48; y <= 48; y++)
    for (let x = -30; x <= 30; x++)
      for (let k = 0; k < 3; k++)
        tex[((716 + y) * 1024 + 32 + x) * 3 + k] = sample(
          ear + x * (ken ? 0.29 : mark ? 0.4 : 0.52),
          earY + y * (ken ? 0.78 : 0.97),
          k,
        )
  for (let y = -26; y <= 26; y++)
    for (let x = -35; x <= 35; x++)
      for (let k = 0; k < 3; k++) {
        const pupil = sample(cx - iris + x, cy + y * 0.71, k)
        tex[((850 + y) * 1024 + 36 + x) * 3 + k] = mix(
          [199, 175, 161][k] - 2.6 * Math.abs(x),
          pupil,
          1 - smooth((Math.hypot(x * 0.86, y) - 8.5) / 1.6),
        )
      }
  // Front and back panels share a 340px vertical range. Leave padding
  // around each for mipmapping. The right strip is a clean sleeve sample.
  for (let y = 0; y < 340; y++) {
    const row = Math.round(top + ((belt - top) * (y - 38)) / 260)
    const src = (row * width + body - 180) * 3
    full.copy(tex, ((672 + y) * 1024 + 80) * 3, src, src + 360 * 3)
    const backRow = clamp(
      Math.round((mark ? 132 : ken ? 132 : 146) + y * 0.78),
      0,
      845,
    )
    const start = (backRow * 1264 + back - 149) * 3
    detail.copy(tex, ((672 + y) * 1024 + 452) * 3, start, start + 298 * 3)
    const sleeve =
      (Math.round((mark ? 234 : ken ? 245 : 224) + y * (mark ? 0.105 : 0.47)) *
        width +
        body -
        (mark ? 116 : ken ? 132 : 119) -
        Math.round(y * (mark ? 0.032 : ken ? 0.122 : 0.062))) *
      3
    full.copy(tex, ((672 + y) * 1024 + 800) * 3, sleeve, sleeve + 32 * 3)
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
      'game/public/chapter/' + (ken ? 'stewart' : name) + '.webp',
    ],
    { input: tex },
  )
}
if (process.argv.includes('--stewart')) process.exit(0)
// Small strip along the side view of the knitted sleeve.
execFileSync('ffmpeg', [
  '-loglevel',
  'error',
  '-y',
  '-i',
  'game/public/chapter/rosie-sheet.webp',
  '-vf',
  'crop=82:278:1158:244',
  '-quality',
  '94',
  'game/public/chapter/knit.webp',
])
