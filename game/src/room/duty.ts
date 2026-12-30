import {
  BufferGeometry,
  Float32BufferAttribute,
  Vector3,
  type MeshPhongMaterial,
  type SkinnedMesh,
} from 'three'
import { batch, upper, trousers, type Parts } from '../cid/cast.ts'
import { smooth, uniform } from '../cid/moretti.ts'

type Body = SkinnedMesh<BufferGeometry, MeshPhongMaterial>
type V = [number, number, number]
const bell = (x: number) => Math.exp(-x * x)
const skin: [number, number] = [0.631, 0.32]

// The portrait rig hangs its arms slightly out and forward in bind space.
// Construct the rings down the actual humerus, not a vertical world axis.
// All measurements below are relative to the socket, in millimetres.
function dutyArm(
  body: Body,
  { grid, point }: Parts,
  side: number,
  holding: boolean,
  senior: boolean,
) {
  const id = side < 0 ? 'l' : 'r'
  const arm = 'arm_' + id + '_0',
    elbow = 'arm_' + id + '_1',
    wrist = 'hand_' + id
  const index = body.skeleton.bones.findIndex((b) => b.name === arm)
  const bind = body.skeleton.boneInverses[index].clone().invert()
  const local = (x: number, y: number, z: number): V =>
    new Vector3(x, y, z).multiplyScalar(0.001).applyMatrix4(bind).toArray()
  const tone = senior ? 0xb37c61 : 0xd4a384
  const width = senior ? 1 : 0.9
  // Close the inside return at the biceps. Continue the sleeve over the
  // socket so even the arm raised above the head has a round, closed cap.
  const sleeve = [
    [-157, 48],
    [-176, 61],
    [-184, 68],
    [-183, 72],
    [-179, 73],
    [-168, 73],
    [-166, 71],
    [-163, 71],
    [-153, 72],
    [-137, 73],
    [-118, 74],
    [-99, 75],
    [-80, 76],
    [-61, 77],
    [-42, 78],
    [-23, 79],
    [-8, 79],
    [5, 78],
    [17, 75],
    [30, 70],
    [41, 63],
    [51, 55],
    [60, 44],
    [66, 32],
    [70, 18],
    [71, 0],
  ]
  grid(40, sleeve.length, (a, i) => {
    const [h, r] = sleeve[i],
      d = Math.cos(a),
      radial = side * Math.sin(a)
    const cloth = smooth((h + 173) / 38) * smooth((59 - h) / 56)
    const fold =
      cloth *
      (3.1 * Math.sin(8 * a + h * 0.036) + 1.7 * Math.cos(13 * a - h * 0.065)) *
      smooth((0.9 - radial) / 0.56)
    const seam = bell((radial + 0.15) / 0.064) * cloth
    const roll = i < 8 ? [0.36, 0.48, 0.49, 0.87, 1, 0.94, 0.58, 0.91][i] : 1
    const angle = Math.atan2(radial, d)
    const u = 104 - side * Math.max(-95, Math.min(95, (angle - 1.19) * 106))
    const v = Math.max(9, Math.min(200, 104 + (-88 - h) * 1.4))
    point(
      arm,
      local(
        (r + fold) * width * Math.sin(a),
        h + radial * 6 * smooth((-h - 130) / 39),
        -(r * 1.075 + fold + seam) * d,
      ),
      [(724 + u) / 944, (798 + v) / 512],
      0xd3daf0,
      roll * (0.94 - 0.25 * smooth(-radial * 2) - 0.2 * seam + 0.036 * fold),
    )
  })
  // One continuous surface from the biceps through the elbow and wrist.
  // Separate the olecranon from the flexor mass on the inside of the elbow.
  const armLength = -body.skeleton.getBoneByName(elbow)!.position.y * 1000
  const length =
    armLength - body.skeleton.getBoneByName(wrist)!.position.y * 1000
  const sections = [
    [-19, 26, 29],
    [-10, 28, 32],
    [0, 29, 33],
    [14, 28, 33],
    [29, 29, 34],
    [42, 30, 36],
    [70, 32, 39],
    [100, 36, 42],
    [128, 41, 46],
    [158, 45, 50],
    [186, 48, 52],
    [209, 47, 50],
    [227, 45, 48],
    [241, 42, 45],
    [252, 40, 42],
    [262, 39, 41],
    [271, 40, 41],
    [280, 41, 43],
    [292, 42, 45],
    [309, 45, 48],
    [332, 50, 54],
    [351, 54, 57],
    [371, 55, 59],
    [395, 56, 60],
    [425, 55, 61],
    [454, 52, 56],
  ]
  grid(32, sections.length, (a, i) => {
    const [h, w, d] = sections[i],
      y = h - length,
      x = Math.sin(a),
      z = Math.cos(a)
    const bend = y + armLength
    const crease = bell(bend / 9) * smooth(z)
    const ridge = bell((bend + 57) / 54) * bell((side * x - 0.62) / 0.5)
    const tendon = bell((h - 50) / 52) * Math.cos(6 * a) * 1.2
    const back = bell((bend + 3) / 19) * smooth(-z)
    const triceps = bell((bend - 51) / 49)
    const shade =
      0.93 +
      0.055 * Math.cos(3 * a + 0.006 * h) -
      0.14 * crease -
      0.24 * smooth((h - 358) / 55) +
      0.055 * ridge
    const hand = smooth((10 - h) / 27)
    point(
      () =>
        h < 11 ? [elbow, wrist, hand] : [elbow, arm, smooth((bend + 44) / 85)],
      local(
        (w + tendon + 3 * ridge) * width * x - side * (4 * triceps - 3 * ridge),
        y,
        -(d * width - 4 * crease + tendon) * z +
          6 * back -
          4 * triceps +
          3 * bell(bend / 33),
      ),
      [0.48 + 0.17 * x, 0.33 + 0.00046 * h],
      tone,
      shade,
    )
  })
  if (side < 0) {
    grid(28, 6, (a, i) => {
      const h = [16, 17, 18, 35, 36, 37][i],
        w = [28, 33, 34, 34, 33, 28][i] * width
      point(
        elbow,
        local(w * Math.sin(a), h - length, -(w + 5) * Math.cos(a)),
        skin,
        0x362722,
        i === 2 ? 1.4 : 1,
      )
    })
  }
  // A tapered metacarpal pad with a continuous join over the wrist.
  const palm = [
    [96, 5, 12],
    [88, 12, 31],
    [78, 17, 40],
    [63, 21, 43],
    [49, 24, 42],
    [33, 26, 38],
    [19, 27, 34],
    [7, 27, 32],
    [-4, 27, 31],
    [-15, 24, 28],
  ]
  grid(26, palm.length, (a, i) => {
    const [t, w, d] = palm[i]
    point(
      wrist,
      local(
        (w * Math.sin(a) - side * 5 * smooth(t / 92)) * width,
        -length - t,
        -d * Math.cos(a) * width,
      ),
      skin,
      tone,
      t > 79 ? 0.74 : 0.94 + 0.05 * Math.cos(3 * a),
    )
  })
  // Curl the fingers back around the tape instead of bending the whole
  // hand into a hook. The thumb opposes them from the other side.
  for (let j = 0; j < 5; j++) {
    const thumb = j === 4
    const span = [71, 79, 75, 62, 57][j]
    const curl = thumb
      ? holding
        ? 1.14
        : 0.6
      : holding
        ? 3.18
        : 0.58 + j * 0.085
    grid(10, 15, (a, i) => {
      const t = 1 - i / 14,
        theta = curl * t,
        knuckle = bell((t - 0.41) / 0.07)
      const r =
        (thumb ? 12.6 : 9.9) *
        (1 - 0.26 * t + 0.07 * knuckle) *
        width *
        Math.sqrt(1 - smooth((t - 0.86) / 0.14) ** 2)
      const dist = (span * Math.sin(theta)) / curl,
        arc = (span * (1 - Math.cos(theta))) / curl
      const x = thumb ? -17 - arc * 0.88 : -4 - arc
      const y = (thumb ? 26 : 72) + dist
      const z = thumb
        ? -34 - 12 * Math.sin(t * 3) + 12 * t
        : (j - 1.5) * (18.7 + t * (holding ? 0 : 2))
      point(
        wrist,
        local(
          side * x * width + r * Math.sin(a) * Math.cos(theta),
          -length - y + side * r * Math.sin(a) * Math.sin(theta),
          z * width - r * Math.cos(a),
        ),
        skin,
        tone,
        t > 0.9 ? 0.85 : 0.97 - 0.17 * knuckle,
      )
    })
  }
}

// The yoke, shoulder strap and outer chest rise with the clavicle. Bake
// that displacement once, leaving the rest of the shirt on the ribcage.
export function dutyUniform(body: Body, sign: number, senior: boolean) {
  body.geometry = new BufferGeometry()
  const parts = batch(body)
  upper(parts, 'moretti', 1.661, true)
  trousers(parts, 'moretti')
  uniform(parts, false)
  for (const side of [-1, 1]) dutyArm(body, parts, side, side === sign, senior)
  parts.finish()
  const g = body.geometry,
    p = g.attributes.position,
    skin = g.attributes.skinIndex
  const chest = body.skeleton.bones.findIndex((b) => b.name === 'chest')
  const correction = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    if (skin.getX(i) !== chest) continue
    const x = p.getX(i),
      y = p.getY(i)
    const cloth = smooth((y - 0.97) / 0.18) * smooth((1.46 - y) / 0.14)
    p.setX(i, x * (1 + cloth * (senior ? 0.073 : -0.124)))
    p.setZ(i, p.getZ(i) * (1 + cloth * (senior ? 0.093 : -0.047)))
    const rise = smooth((x * sign - 0.066) / 0.124) * smooth((y - 1.31) / 0.19)
    correction[3 * i] = -0.014 * sign * rise
    correction[3 * i + 1] = 0.053 * rise
    correction[3 * i + 2] = -0.012 * rise
  }
  g.computeVertexNormals()
  g.morphTargetsRelative = true
  g.morphAttributes.position = [new Float32BufferAttribute(correction, 3)]
  body.updateMorphTargets()
}
