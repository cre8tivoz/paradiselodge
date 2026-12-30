import { smooth, surface } from './moretti.ts'

type Subject = 'mark' | 'stewart' | 'victor'

// Cross sections in mm. Keep the shared lid topology, but fit each outline
// independently. Each triple is temple radius, front and rear depth.
// The last few rings roll back over the crown instead of extending the brow.
const contours = [
  // height    Mark         Ken          Rakov
  [-125, 68, 74, 75, 70, 81, 75, 56, 70, 75],
  [-111, 61, 105, 78, 64, 96, 78, 51, 101, 78],
  [-97, 59, 111, 80, 66, 107, 80, 51, 106, 80],
  [-81, 60, 108, 82, 70, 104, 82, 54, 103, 82],
  [-63, 64, 106, 85, 74, 102, 85, 58, 102, 85],
  [-42, 68, 100, 90, 76, 100, 90, 63, 98, 90],
  [-21, 73, 101, 96, 78, 102, 96, 69, 101, 96],
  [0, 75, 98, 102, 79, 99, 102, 71, 98, 102],
  [18, 76, 105, 107, 80, 105, 107, 71, 106, 105],
  [34, 78, 102, 109, 81, 100, 110, 71, 102, 106],
  [54, 78, 97, 108, 81, 94, 109, 70, 95, 102],
  [70, 76, 93, 105, 80, 87, 106, 66, 86, 94],
  [85, 70, 85, 97, 74, 79, 98, 60, 73, 85],
  [97, 60, 74, 86, 63, 69, 89, 52, 62, 73],
  [110, 46, 55, 68, 53, 57, 72, 40, 44, 56],
  [119, 30, 34, 47, 35, 32, 50, 26, 25, 38],
  [124, 13, 10, 25, 14, 6, 27, 11, 5, 22],
  [125, 0, -8, 8, 0, -11, 11, 0, -8, 8],
]

const bell = (t: number) => Math.exp(-t * t)
export function likeness(role: Subject) {
  const mark = role === 'mark',
    ken = role === 'stewart'
  const offset = mark ? 1 : ken ? 4 : 7
  function fit([h, w, f, b]: number[]) {
    if (h < -125) return [h, w * (mark ? 1.1 : ken ? 1.13 : 0.91), f, b]
    const i = Math.max(
      1,
      contours.findIndex((row) => row[0] >= h),
    )
    const lo = contours[i - 1],
      hi = contours[i]
    const t = (h - lo[0]) / (hi[0] - lo[0])
    // Match slopes between cheek and jaw sections. A linear radius
    // change makes a specular ridge run from the mouth to the ear.
    const at = (j: number) => {
      const slope = (a: number[], b: number[]) => (b[j] - a[j]) / (b[0] - a[0])
      const prev = contours[i - 2] ?? lo,
        next = contours[i + 1] ?? hi
      const span = hi[0] - lo[0]
      const a = slope(prev, hi) * span - (hi[j] - lo[j])
      const b = hi[j] - lo[j] - slope(lo, next) * span
      return lo[j] + t * (hi[j] - lo[j]) + t * (1 - t) * (a * (1 - t) + b * t)
    }
    return [h, at(offset), at(offset + 1), at(offset + 2)]
  }
  return (a: number, row: number[]) => {
    const h = row[0],
      p = surface(a, fit(row))
    const r = Math.abs(p.x),
      front = smooth((-p.z - 16) / 48)
    const cheek = bell((h + 38) / 30) * bell((r - 43) / 23)
    const nose = bell((h + 34) / 16) * bell(r / 14)
    const beard = bell((h + 86) / 30) * bell(r / 34)
    const jaw = smooth((-h - 28) / 80) * smooth((h + 130) / 20)
    // Lip relief belongs to the mouth, not the whole cross section.
    const lip = (h >= -76 && h <= -49 ? row[2] - 102 : 0) * bell(r / 22)
    p.z -= front * lip
    p.z -=
      front *
      (mark ? 4 * beard : ken ? 4 * cheek - 3 * nose : 5 * nose - 4 * cheek)
    // Curve the lower face away from the collar before the throat widens.
    p.x *= 1 - 0.12 * smooth((-h - 90) / 42) * smooth((h + 185) / 36)
    p.z *= 1 - 0.45 * smooth((-h - 154) / 50) * front
    p.y += mark ? -4 * beard * front : ken ? 2 * jaw : 0
    if (mark) {
      const throat = bell((h + 139) / 34)
      // Draw the underside of the beard up to the jaw angle. Carry
      // the skull back into the tie while leaving the brow and lips fixed.
      p.y += 13 * smooth((p.z + 96) / 60) * bell((h + 98) / 32)
      p.z += front * throat * 22
      const rear = smooth((p.z - 7) / 55)
      p.z += rear * (11 * bell((h - 25) / 59) - 8 * bell((h + 91) / 39))
      p.y += rear * 8 * smooth((h - 35) / 74)
      p.x *= 1 - 0.07 * bell((h + 113) / 33)

      const ridge = bell((r - 44) / 19) * bell((h + 29) / 15)
      const plane = bell((r - 50) / 16) * bell((h + 51) / 19)
      p.x += Math.sign(p.x) * front * (3.6 * ridge - 2.3 * plane + 3.7 * jaw)
      p.z -=
        front *
        (3.7 * ridge -
          3.2 * plane +
          2.4 * bell((h - 17) / 9) * bell((r - 28) / 16))
      p.y += rear * 4 * bell((h - 61) / 42)
      p.x *= 1 - 0.138 * throat + 0.051 * bell((h - 60) / 40)
      p.z -= front * 8 * bell((h + 165) / 33)
      p.z -= rear * 9 * bell((h + 100) / 37)
      p.z -= smooth((p.z - 32) / 44) * bell((h + 108) / 37) * 6
    }
    if (ken) {
      // Fuller jowls and a second fold rolling under the chin. Keep the
      // throat recessed at the open collar when he leans over the bar.
      p.z -=
        front *
        (5 * bell((h + 119) / 8) * bell(r / 40) +
          4 * bell((h + 77) / 26) * bell((r - 43) / 18) +
          3 * bell((h - 14) / 8) * bell((r - 25) / 24))
      p.x *= 1 + 0.155 * bell((h + 139) / 33)
      p.z += front * 12 * smooth((-h - 143) / 43)
    }
    // Height and parting relative to the measured hairline.
    const cap = smooth((h - 42) / 76)
    p.y += cap * (mark ? -5 : ken ? -12 : -9)
    p.y += cap * (1 - smooth((h - 100) / 25)) * Math.sin(a * 2) * (ken ? 4 : 1)
    return p
  }
}
