// Node 24 + ffmpeg, from the repo root. Offline UV projection only.
// The historical files stay out of the build and the browser.
import { execFileSync } from 'node:child_process'
import { sections, surface, smooth } from '../src/cid/moretti.ts'
const dir = 'archive/v1/images/characters/'
const load = (file) =>
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-i',
      dir + file,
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
  ['mark', 1045, 228, 59, 477, 910, 274, 236, 641, 76, -1, 1536, 294, 171, 426],
  [
    'victor',
    1053,
    283,
    70,
    538,
    891,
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
    913,
    268,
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
      // Narrow the frontal projection below the cheek so it cannot sample
      // the grey background either side of the jaw.
      const limit = iris * (1.9 - 0.64 * smooth((-y - 24) / 68))
      const fx = cx + clamp((x * iris) / 31, -limit, limit)
      const fy =
        cy -
        (y > 0
          ? (y * (cy - (ken ? 28 : mark ? 29 : 48))) / 114
          : (y * (chin - cy)) / 111)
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
      const blend = smooth((side - 0.68) / 0.61)
      const crown = smooth((y - 85) / 30)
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
        let colour = mix(sample(fx, fy, k), mix(temple, nape, rear), blend)
        colour = mix(
          colour,
          sample(
            cx + 55 * Math.sin(a),
            (ken ? 49 : mark ? 57 : 78) + z * 0.28,
            k,
          ),
          crown,
        )
        colour = mix(
          colour,
          sample(cx + x * 0.84, chin + 34 + clamp(-h - 122, 0, 61) * 0.57, k) *
            0.9,
          neck,
        )
        tex[(v * 1024 + u) * 3 + k] = colour
      }
    }
  }
  for (let y = -48; y <= 48; y++)
    for (let x = -30; x <= 30; x++)
      for (let k = 0; k < 3; k++)
        tex[((716 + y) * 1024 + 32 + x) * 3 + k] = sample(
          ear + x * (mark ? 0.46 : 0.58),
          earY + y * 1.12,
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
