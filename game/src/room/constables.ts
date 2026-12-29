import {
  BufferGeometry,
  DoubleSide,
  Sphere,
  type Bone,
  MeshPhongMaterial,
  SkinnedMesh,
  SRGBColorSpace,
  Vector3,
  type Object3D,
  type Scene,
  type Texture,
} from 'three'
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
  const rings = sections.filter(([h]) => h <= 70)
  grid(56, rings.length, (a, i) => {
    const row = rings[i],
      h = row[0],
      p = surface(a, row)
    const under = smooth((-h - 35) / 65)
    const front = smooth((-p.z - 24) / 60)
    const x = p.x * side * (1 + under * (senior ? 0.055 : -0.105))
    const y = p.y + (senior ? 0 : 6) * front * under
    const z =
      p.z * (1 - 0.45 * smooth((-h - 154) / 50) * front) +
      (senior ? 0 : 3) * front
    const theta = Math.abs(a)
    const ear = smooth((theta - 1.01) / 0.41)
    const hair =
      smooth((theta - 1.1) / 0.52) *
      smooth((y + 72 - 69 * (1 - smooth((theta - 1.32) / 0.64))) / 14)
    const neck = smooth((-h - 102) / 20)
    const base = 1 - smooth((h + 221) / 76)
    const px = mix(mix(x * 2.26, x * 1.23, ear), x * 0.87, neck)
    const py = Math.max(267, cy - y * (senior ? 2.37 : 2.31))
    const shadow =
      1 -
      0.22 * smooth((h + 6) / 34) -
      0.32 * smooth((-h - 95) / 30) -
      0.31 * base
    point(
      () => ['chest', 'head', smooth((h + 155) / 67)],
      [0.001 * x * (1 - 0.34 * base), eye + 0.001 * y, 0.001 * z],
      uv(
        mix(px, (senior ? 171 : 163) + 6 * Math.sin(3 * a), hair),
        mix(
          mix(py, 636 + base * 34, neck),
          284 + 17 * Math.cos(a * 4) + h * 0.14,
          hair,
        ),
      ),
      0xffffff,
      shadow * (1 - 0.45 * hair),
    )
  })
  for (const s of [-1, 1]) {
    grid(22, 15, (a, i) => {
      const ear = pinna(a, i / 14)
      point(
        'head',
        [s * (75 * side + ear.out) * 0.001, eye + ear.y * 0.001, ear.z * 0.001],
        uv(s * ((senior ? 187 : 170) + 9 * ear.d), cy + 55 - 51 * ear.h),
        0xfff2eb,
        ear.gain,
      )
    })
  }
  if (!senior)
    oval(
      'head',
      [0, eye - 0.052, 0.084],
      [0.066, 0.053, 0.055],
      uv(161, 302),
      0x695146,
    )
  // Shaped navy crown, checkered band and curved patent leather peak.
  // Each row is height, lateral radius, depth, portrait scan line.
  const rows = [
    [19, 85, 111, 212],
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
    const sweep = (i < 4 ? 11 : 22) * slope
    const px = i < 4 ? Math.asin(t) * 145 : x * 1.45
    const band = i < 4
    point(
      'head',
      [x * 0.001, eye + (h - sweep) * 0.001, -(d * c + 6) * 0.001],
      uv(
        band
          ? Math.sin(2 * a) * 133
          : mix(128 + 10 * Math.sin(4 * a), px, front),
        band
          ? v + Math.sin(2 * a) ** 2 * 22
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
        0.083 * side * u,
        eye + 0.027 - 0.018 * u * u - 0.014 * t,
        -0.063 - (1 - u * u) * (0.043 + 0.064 * t),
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
  const parts = batch(face)
  constableHead(parts, senior)
  parts.finish()
  eyelids(face, eye)
  // Curl just the gripping hand around the edge of the tape. Work on
  // a private copy so the detective's neutral hand is never modified.
  const body = meshes.find((m) => m.material.name.endsWith('_body'))!
  // Both officers share this uniform atlas. The hands and cuff edges
  // sample a single texel across whole triangles. Anisotropic filtering
  // can turn those zero-area UVs into black flecks on moving cloth.
  if (body.material.map) body.material.map.anisotropy = 1
  body.geometry = body.geometry.clone()
  const p = body.geometry.attributes.position
  const index = body.skeleton.bones.indexOf(wrist as Bone)
  const skin = body.geometry.attributes.skinIndex
  for (let i = 0; i < p.count; i++) {
    // Fit the shirt across the waist separately from the sleeves.
    const local = p.getY(i),
      lateral = p.getX(i)
    const cloth =
      smooth((local - 0.97) / 0.18) *
      smooth((1.46 - local) / 0.14) *
      smooth((0.245 - Math.abs(lateral)) / 0.048)
    p.setX(i, lateral * (1 + cloth * (senior ? 0.073 : -0.124)))
    p.setZ(i, p.getZ(i) * (1 + cloth * (senior ? 0.093 : -0.047)))
    if (skin.getX(i) !== index) continue
    const curl = smooth((0.875 - p.getY(i)) / 0.066)
    p.setX(i, p.getX(i) - s * 0.024 * curl)
    p.setY(i, p.getY(i) + 0.056 * curl * curl)
  }
  body.geometry.computeVertexNormals()
  // The bind pose does not include the raised hand. A conservative local
  // bound covers its whole arc, allowing the renderer to skip both officers
  // when Miller faces the front door on the far side of the tape.
  body.frustumCulled = face.frustumCulled = true
  body.boundingSphere = new Sphere(new Vector3(0, 1.04, 0), 1.24)
  face.boundingSphere = new Sphere(new Vector3(0, 1.64, 0), 0.31)
  const hand = new Vector3()
  const grip = new Vector3(s * 0.27, 0.861, -0.022)
    .applyMatrix4(body.bindMatrix)
    .applyMatrix4(body.skeleton.boneInverses[index])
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
      chest.rotation.set(
        0.013 * breath - 0.014,
        -side * 0.064,
        side * (0.014 + 0.052 * lift),
      )
      head.rotation.set(
        -0.04 + 0.058 * lift + 0.011 * breath,
        side * (0.56 - 0.46 * follow),
        side * 0.036,
      )
      arm.rotation.set(
        0.105,
        0,
        s * (0.67 + (senior ? 1.5 : 1.665) * lift),
        'ZXY',
      )
      elbow.rotation.set(0.044, 0, s * (0.274 + 0.24 * lift))
      wrist.rotation.set(0.13, s * 0.26, -s * 0.39)
      free.rotation.set(-0.09, 0, -s * 0.198)
      forearm.rotation.set(0.23, 0, s * 0.072)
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
