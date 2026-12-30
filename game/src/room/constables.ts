import {
  BufferGeometry,
  DoubleSide,
  Sphere,
  MeshPhongMaterial,
  SkinnedMesh,
  SRGBColorSpace,
  Vector3,
  type Object3D,
  type Scene,
  type Texture,
} from 'three'
import { dutyUniform } from './duty.ts'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { batch, type Parts } from '../cid/cast.ts'
import {
  sections,
  surface,
  pinna,
  smooth,
  eyelids,
  blink,
} from '../cid/moretti.ts'
import { groundY, type Position } from './layout.ts'

const street = groundY - 2.55
const eye = 1.661
const pi = Math.PI
const mix = (a: number, b: number, k: number) => a + k * (b - a)

// The atlas is a pair of frontal portraits. Work in the original sheet's
// pixel coordinates so resizing the WebP does not move the landmarks.
function constableHead({ grid, point, oval }: Parts, senior: boolean) {
  const cx = senior ? 604 : 1559,
    cy = senior ? 316 : 335
  const uv = (x: number, y: number): [number, number] => [
    (cx + x) / 2170,
    y / 725,
  ]
  const side = senior ? 1.05 : 0.96
  // Keep the eye line and the photographed central features. The rear jaw,
  // chin and throat need distinct cross-sections for each officer.
  const rings = sections.filter(([h]) => h <= 54)
  const bell = (v: number) => Math.exp(-v * v)
  grid(84, rings.length, (a, i) => {
    const row = rings[i],
      h = row[0],
      p = surface(a, row)
    const theta = Math.abs(a),
      s = Math.sign(a),
      c = Math.cos(a)
    const front = smooth(c * 1.65)
    const jaw = smooth((-h - 44) / 72) * smooth((h + 162) / 38)
    const neck = smooth((-h - 110) / 24),
      base = smooth((-h - 149) / 65)
    const under = smooth((-h - 101) / 24)
    const rear = smooth((-c + 0.09) / 0.81)
    const nape = bell((h + 114) / 49)
    const sinew =
      bell((theta - 0.46 - 1.05 * smooth((h + 190) / 115)) / 0.2) * neck
    const throat = bell(a / 0.28) * bell((h + 145) / 13)
    const taper = 1 - smooth((h - 16) / 51)
    const arch = bell((h + 31) / 20) * bell((theta - 0.63) / 0.26)
    const hollow = bell((h + 57) / 18) * bell((theta - 0.9) / 0.33)
    const cheek = (senior ? 4.2 : 5.5) * arch - (senior ? 3.7 : 2.5) * hollow
    const brow = bell((h - 16) / 9) * bell((theta - 0.43) / 0.26)
    const mandible = bell((h + 89) / 19) * bell((theta - 0.95) / 0.44)
    const x =
      (p.x *
        side *
        (1 - (senior ? 0.052 : 0.16) * jaw - (senior ? 0.165 : 0.245) * neck) +
        s * (cheek + (senior ? 4.3 : 1.4) * mandible) +
        4 * sinew * Math.sin(a)) *
      (1 - 0.34 * base) *
      taper
    const y =
      h + (p.y - h) * 0.99 + (senior ? -2 : 4) * jaw * front - 9 * base * front
    const chin = bell((h + 104) / 13)
    const z =
      p.z * (1 - 0.16 * base * front) * taper +
      front *
        ((senior ? 21 : 26) * under * (1 - base) +
          (senior ? -2 : 4) * jaw -
          (senior ? 4 : 2) * chin -
          (senior ? 3.3 : 1.5) * brow -
          (senior ? 3.9 : 1.9) * throat -
          cheek) -
      c * 4 * sinew -
      rear * (senior ? 21 : 25) * nape +
      rear * 8 * bell((h + 35) / 36)
    // The original frontal shot ends at the temples. Sample the cheek
    // around the side and a clear patch below the jaw for the throat.
    // Turn the UVs back across clear cheek and neck regions. A constant
    // scan line at the temple drags stubble all the way round the skull.
    const wrap = smooth((theta - 0.78) / 0.54)
    const lower = smooth((-h - 103) / 27)
    const sweep = smooth((theta - 1.02) / 1.35)
    const contour = smooth((-h - 42) / 61)
    const lateral =
      (senior ? 133 : 123) - 44 * sweep - (senior ? 13 : 34) * contour
    const px = mix(
      mix(x * 2.26, s * lateral, wrap),
      (senior ? 104 : 80) * Math.sin(a) * (1 - smooth((theta - 2.4) / 0.74)),
      lower,
    )
    const scan = cy - h * (senior ? 2.37 : 2.31)
    const py = mix(
      mix(Math.max(271, scan), 371 - h * 1.32 + 34 * sweep, wrap),
      604 + 75 * smooth((-h - 123) / 89) + 8 * Math.sin(3 * a),
      lower,
    )
    const shade =
      1 -
      0.28 * smooth((h + 3) / 29) -
      0.19 * under -
      0.19 * base -
      0.28 * bell((h + 117) / 18) -
      0.1 * wrap +
      0.08 * hollow +
      0.14 * sinew -
      0.12 * bell((theta - 0.97) / 0.21) * nape
    point(
      () => ['chest', 'head', smooth((h + 173) / 100)],
      [x * 0.001, eye + y * 0.001, z * 0.001],
      uv(px, py),
      0xffffff,
      Math.max(0.26, shade),
    )
  })
  // Draw the swept hairline around the ears on its own surface. The
  // low bun follows the nape and is tucked into the back of the hair.
  for (const sign of [-1, 1]) {
    grid(44, 15, (a, i) => {
      const k = (a + pi) / (2 * pi),
        t = i / 14
      const ang = sign * (1.03 + (pi - 1.03) * k)
      const back = smooth((k - 0.2) / 0.4)
      const line =
        12 -
        (senior ? 29 : 20) * smooth(k / 0.093) +
        10 * bell((k - 0.25) / 0.095) -
        (senior ? 46 : 63) * back +
        1.6 * Math.sin(33 * k)
      const h = mix(line, 24, t)
      const hairline = 1 - smooth(t / 0.2)
      const wave =
        1.25 * Math.sin(52 * k + 4 * t) + 0.87 * Math.cos(97 * k - 8 * t)
      const earCut = bell((ang * sign - 1.63) / 0.24) * smooth((23 - h) / 18)
      const width =
        side * (82 + wave * (1 - t) - 4 * hairline - 6 * back - 5 * earCut)
      const depth =
        104 +
        wave -
        7 * hairline -
        15 * back * smooth((-h - 32) / 40) +
        4 * bell((h + 11) / 25)
      point(
        'head',
        [
          Math.sin(ang) * width * 0.001,
          eye + h * 0.001,
          -Math.cos(ang) * depth * 0.001,
        ],
        uv(
          sign * (171 + 4 * Math.sin(9 * k + 3 * t)),
          286 + 15 * t + 6 * Math.sin(11 * k),
        ),
        senior ? 0x917768 : 0x876757,
        0.77 + 0.14 * wave - 0.29 * hairline,
      )
    })
    grid(30, 20, (a, i) => {
      const ear = pinna(a, i / 19)
      point(
        'head',
        [
          sign * ((senior ? 79 : 73) + ear.out) * 0.001,
          eye + (ear.y - 5) * 0.001,
          (ear.z - 1) * 0.001,
        ],
        uv(sign * ((senior ? 181 : 157) + 11 * ear.d), cy + 57 - 51 * ear.h),
        0xfff2eb,
        ear.gain *
          (1 +
            0.12 * Math.sin(5 * ear.h) -
            0.29 * bell(ear.d / 0.35) * bell(ear.h / 0.42)),
      )
    })
  }
  if (!senior)
    grid(48, 20, (a, i) => {
      const t = i / 19,
        arc = (t - 0.5) * pi
      const fold =
        1 + 0.046 * Math.cos(14 * a + 5 * t) + 0.021 * Math.sin(33 * a - 6 * t)
      const r = fold * Math.cos(arc)
      point(
        'head',
        [
          0.055 * r * Math.sin(a),
          eye - 0.066 + 0.044 * Math.sin(arc),
          0.098 - 0.041 * r * Math.cos(a) + 0.012 * Math.sin(arc),
        ],
        uv(161 + 6 * Math.sin(7 * a + 4 * t), 287 + 21 * t),
        0x8d7268,
        0.94 + 3.8 * (fold - 1),
      )
    })
  // Shaped navy crown, checkered band and curved patent leather peak.
  // Each row is height, lateral radius, depth, portrait scan line.
  const rows = [
    [14, 84, 111, 212],
    [25, 87, 112, 184],
    [32, 88, 112, 163],
    [56, 91, 114, 107],
    [62, 104, 125, 100],
    [73, 110, 129, 82],
    [85, 102, 120, 55],
    [95, 87, 101, 32],
    [103, 64, 72, 19],
    [107, 38, 43, 14],
    [108, 0, 0, 14],
  ]
  grid(56, rows.length, (a, i) => {
    const [h, w, d, v] = rows[i],
      c = Math.cos(a),
      t = Math.sin(a)
    const x = w * t * side,
      front = smooth((c - 0.21) / 0.5)
    const slope = 1 - c
    const sweep = (i < 4 ? 9 : 14) * slope * (1 - smooth((h - 66) / 42))
    const px = x * 1.45
    const band = i < 4
    point(
      'head',
      [x * 0.001, eye + (h - sweep) * 0.001, -(d * c + 6) * 0.001],
      uv(
        band
          ? Math.sin(2 * a) * 125
          : mix(128 + 10 * Math.sin(4 * a), px, front),
        band
          ? mix(153 + (v - 153) * 0.52, v + Math.sin(2 * a) ** 2 * 18, front)
          : mix(77, v + x * x * 0.003, front),
      ),
      0xffffff,
      i === 0 ? 0.36 : i === 3 ? 0.94 : 0.84,
    )
  })
  grid(30, 6, (a, i) => {
    const u = a / pi,
      t = i / 5
    point(
      'head',
      [
        0.091 * side * u,
        eye + 0.026 - 0.014 * u * u - 0.012 * t,
        -0.034 - (1 - u * u) * (0.072 + 0.058 * t),
      ],
      uv(u * 148, 209 + 28 * t + u * u * 6),
      0xffffff,
      i === 5 ? 0.5 : 1,
    )
  })
  for (const s of [-1, 1])
    oval(
      'head',
      [0.086 * side * s, eye + 0.012, -0.032],
      [0.005, 0.008, 0.008],
      uv(10, 63),
      0xf5ca77,
    )
}

export function tapeLift(x: number, leaving: boolean) {
  return smooth(leaving ? (x - 7.35) / 1.98 : (14.65 - x) / 1.83)
}

// Share the fitted uniform and its texture. Each constable owns their
// skeleton, grip, head geometry and material. No duplicate rig downloads.
export function constable(
  scene: Scene,
  template: Object3D,
  map: Texture,
  side: number,
) {
  const senior = side > 0
  const root = clone(template)
  const s = -side
  const name = s < 0 ? 'l' : 'r'
  const joint = (id: string) => root.getObjectByName(id)!
  const chest = joint('chest'),
    head = joint('head'),
    arm = joint('arm_' + name + '_0'),
    elbow = joint('arm_' + name + '_1'),
    wrist = joint('hand_' + name)
  const free = joint('arm_' + (senior ? 'r' : 'l') + '_0')
  const forearm = joint('arm_' + (senior ? 'r' : 'l') + '_1')
  const height = senior ? 1.035 : 0.967
  root.scale.set(senior ? 1.095 : 0.9, height, senior ? 1.09 : 0.95)
  root.position.set(10.78, street, 1 + side * 1.23)
  root.rotation.y = -pi / 2 + side * 0.23
  const meshes = root.getObjectsByProperty(
    'isSkinnedMesh',
    true,
  ) as SkinnedMesh<BufferGeometry, MeshPhongMaterial>[]
  const face = meshes.find((m) => m.material.name.endsWith('_face'))!
  face.geometry = new BufferGeometry()
  map.flipY = false
  map.colorSpace = SRGBColorSpace
  face.material = new MeshPhongMaterial({
    name: 'constable_face',
    map,
    side: DoubleSide,
    vertexColors: true,
    specular: 0x191612,
    shininess: 19,
  })
  // The separate portrait sits forward of the collar. The base of
  // the neck stays on the chest and the cap follows the skull.
  head.position.z = senior ? -0.035 : -0.032
  head.position.y = senior ? 0.73 : 0.738
  const parts = batch(face)
  constableHead(parts, senior)
  parts.finish()
  map.anisotropy = 1
  eyelids(face, eye)
  const body = meshes.find((m) => m.material.name.endsWith('_body'))!
  dutyUniform(body, s, senior)
  // The small skin patches use a constant swatch from the atlas.
  if (body.material.map) body.material.map.anisotropy = 1
  // The bind pose does not include the raised hand. A conservative local
  // bound covers its whole arc, allowing the renderer to skip both officers
  // when Miller faces the front door on the far side of the tape.
  body.frustumCulled = face.frustumCulled = true
  body.boundingSphere = new Sphere(new Vector3(0, 1.04, 0), 1.24)
  face.boundingSphere = new Sphere(new Vector3(0, 1.64, 0), 0.31)
  const hand = new Vector3()
  const grip = new Vector3(-s * 0.025, -0.085, 0)
  free.position.set(-s * 0.174, 0.454, 0.001)
  for (const step of [-1, 1]) {
    const name = step < 0 ? 'l' : 'r'
    joint('leg_' + name + '_0').rotation.z = step * (senior ? 0.048 : 0.022)
    joint('foot_' + name).rotation.set(
      0,
      -step * 0.16,
      -step * (senior ? 0.048 : 0.022),
    )
  }
  scene.add(root)
  let time = 0
  return {
    update(
      p: Position,
      show: boolean,
      lift: number,
      dt: number,
      animate: boolean,
    ) {
      root.visible = show
      if (!show) return hand
      time += dt
      const breath = animate ? Math.sin(time * 1.9 + side) : 0
      const follow = smooth((p.x - 9.8) / 3.7)
      // The upper arm starts the reach. The scapula rolls up the ribcage
      // and the forearm straightens after the hand clears the shoulder.
      const swing = Math.sin(pi * lift)
      const shrug = smooth((lift - 0.06) / 0.88)
      const reach = lift + 0.048 * swing
      body.morphTargetInfluences![0] = shrug
      chest.rotation.set(
        0.011 * breath - 0.022 + 0.036 * swing,
        -side * (0.094 + 0.102 * swing),
        side * (0.018 + 0.072 * shrug),
      )
      head.rotation.set(
        -0.06 + 0.103 * lift + 0.009 * breath,
        side * (0.54 - 0.42 * follow + 0.068 * swing),
        side * (0.019 - 0.047 * shrug),
      )
      arm.position.set(
        s * (0.174 - 0.015 * shrug),
        0.454 + 0.055 * shrug,
        -0.012 * shrug - 0.024 * swing,
      )
      arm.rotation.set(
        0.085 + 0.21 * swing,
        -s * (0.19 + 0.17 * lift),
        s * (0.56 + (senior ? 1.79 : 1.98) * reach),
        'ZXY',
      )
      elbow.rotation.set(
        0.15 + 0.29 * swing,
        -s * 0.04,
        s * (0.3 + 0.13 * lift + 0.055 * swing),
      )
      wrist.rotation.set(
        0.06 - 0.19 * swing,
        s * (0.36 + 0.38 * lift),
        -s * (0.21 + 0.16 * lift + 0.18 * swing),
      )
      free.rotation.set(
        -0.073 + 0.021 * breath,
        -s * 0.11,
        -s * (0.24 + 0.036 * swing),
      )
      forearm.rotation.set(0.26 + 0.041 * swing, 0, s * 0.052)
      face.morphTargetInfluences![0] = animate
        ? blink(time * 0.89 + side * 1.2)
        : 0
      root.updateMatrixWorld(true)
      return hand.copy(grip).applyMatrix4(wrist.matrixWorld)
    },
    dispose() {
      scene.remove(root)
      body.geometry.dispose()
      face.geometry.dispose()
      face.material.dispose()
      for (const m of meshes) m.skeleton.dispose()
    },
  }
}
