import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sedan } from '../room/car.ts'
import { runner } from './victor.ts'

const pi = Math.PI
export async function buildStreet() {
  const scene = new T.Scene(),
    loader = new T.TextureLoader()
  const [house, lane, street, stone, ground, victor] = await Promise.all([
    loader.loadAsync('/prahran/cottage.webp'),
    loader.loadAsync('/prahran/laneway.webp'),
    loader.loadAsync('/room/grey-street.webp'),
    loader.loadAsync('/room/render-cream.jpg'),
    loader.loadAsync('/prahran/pavers.webp'),
    runner(scene),
  ])
  for (const t of [house, lane, street, stone, ground]) {
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 4
  }
  // Reuse a piece of the neighbour's fence for each individual paling.
  function crop(tex: T.Texture, x: number, y: number, w: number, h: number) {
    const copy = tex.clone()
    copy.offset.set(x, 1 - y - h)
    copy.repeat.set(w, h)
    return copy
  }
  const timber = crop(lane, 0.215, 0.59, 0.13, 0.297)
  const brick = crop(lane, 0.366, 0.514, 0.111, 0.33)
  const window = crop(house, 0.156, 0.323, 0.169, 0.43)
  const iron = crop(lane, 0.509, 0.512, 0.19, 0.368)
  const repeat = (tex: T.Texture, x: number, y: number) => {
    const t = tex.clone()
    t.wrapS = t.wrapT = T.MirroredRepeatWrapping
    t.repeat.set(x, y)
    return t
  }
  scene.background = new T.Color(0xc4d1e4)
  scene.fog = new T.FogExp2(0xffdfb6, 0.015)
  const sun = new T.DirectionalLight(0xffdfae, 2.64)
  sun.target.position.set(0, 0, -5)
  sun.position.set(8, 9, -0.6)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    near: 0.1,
    far: 32,
    left: -16,
    right: 16,
    bottom: -10,
    top: 11,
  })
  sun.shadow.mapSize.setScalar(1536)
  sun.shadow.normalBias = 0.021
  sun.shadow.bias = -0.00032
  scene.add(sun, sun.target, new T.HemisphereLight(0xfff5eb, 0xc3a69b, 1.84))
  // Bake all static details with the same surface into one draw call.
  const groups = new Map<T.Material, T.BufferGeometry[]>()
  const mats = new Map<string, T.Material>()
  const mat = (c: number, map?: T.Texture, unlit = false) => {
    const key = c + '-' + map?.id + '-' + unlit
    if (!mats.has(key)) {
      const opts = { color: c, map: map ?? null, side: T.DoubleSide }
      mats.set(
        key,
        unlit ? new T.MeshBasicMaterial(opts) : new T.MeshLambertMaterial(opts),
      )
    }
    return mats.get(key)!
  }
  function add(
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z)
    if (!groups.has(m)) groups.set(m, [])
    groups.get(m)!.push(g)
  }
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material,
    ry = 0,
    rx = 0,
    rz = 0,
  ) => add(new T.BoxGeometry(w, h, d), m, x, y, z, ry, rx, rz)
  const plane = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    m: T.Material,
    ry = 0,
    rx = 0,
  ) => add(new T.PlaneGeometry(w, h), m, x, y, z, ry, rx)
  const pipe = (
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    m: T.Material,
    rz = 0,
  ) => add(new T.CylinderGeometry(r, r, h, 10), m, x, y, z, 0, 0, rz)
  const green = mat(0x26443b, stone),
    rust = mat(0x8a5c43, stone),
    cream = mat(0xffefd3, stone),
    dark = mat(0x312b27),
    metal = mat(0x9f9b8c, stone)
  let seed = 42
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // Across Regent Street, the kerb, the car and the paved run to the lane.
  for (const x of [-26, 0, 26]) {
    plane(x, 4.65, 18, 26.04, 10.4, mat(0xffffff, street, true), pi)
    plane(x * 0.59, 3.07, -21.7, 15.35, 7.68, mat(0xffffff, lane, true))
  }
  for (const side of [-1, 1]) {
    plane(
      16 * side,
      3.07,
      -11.7,
      20,
      7.68,
      mat(0xffffff, lane, true),
      (-side * pi) / 2,
    )
    plane(
      16 * side,
      4.65,
      8.3,
      20,
      10.4,
      mat(0xffffff, street, true),
      (-side * pi) / 2,
    )
  }
  plane(0, -0.11, 12, 36, 12, mat(0x736f6d, repeat(stone, 8, 3)), 0, -pi / 2)
  for (let i = -8; i <= 8; i++)
    box(i * 1.65, -0.082, 5.88, 1.641, 0.16, 3.75, mat(0xc4bcae, stone))
  box(0, -0.07, 7.78, 32, 0.15, 0.16, metal)
  const cars = new T.Scene()
  sedan(cars, street)
  for (const child of [...cars.children]) {
    child.position.set(-0.76, -0.103, 9.02)
    child.rotation.y = pi / 2
    scene.add(child)
  }
  plane(
    0,
    -0.009,
    -6.51,
    26,
    21.04,
    mat(0xf7e6d0, repeat(ground, 12, 10)),
    0,
    -pi / 2,
  )
  plane(
    0,
    -0.04,
    -19.65,
    35,
    5.32,
    mat(0xbdbebd, repeat(ground, 14, 2)),
    0,
    -pi / 2,
  )
  for (const x of [-5.4, 2.16]) {
    box(x, 0.11, -21.49, 1.45, 0.26, 0.39, mat(0x726c53, stone))
    for (let i = 0; i < 22; i++)
      box(
        x + rand() * 1.31 - 0.66,
        0.25,
        -21.45,
        0.05,
        0.55 * rand() + 0.26,
        0.063,
        green,
        0,
        0,
        rand() - 0.5,
      )
  }
  // Cottages and the rendered party wall bounding the side passage.
  for (const x of [-8.1, -1.91, 7.18]) {
    box(x, 1.99, -5, 6.2, 4, 10, mat(0xa58770, stone))
    plane(x, 1.98, 0.018, 6.24, 4.16, mat(0xfff3de, house, true))
    box(x, 0.054, 0.5, 6.2, 0.11, 0.98, cream)
    box(x, 3.21, 0.58, 6.23, 0.073, 1.26, rust, 0, 0.155)
    box(x, 3.097, 1.19, 6.24, 0.083, 0.09, dark)
    for (const s of [-3.06, 3.06, -0.57]) {
      pipe(x + s, 1.56, 1.1, 0.047, 3, green)
      for (const y of [0.28, 2.72, 2.96])
        pipe(x + s, y, 1.1, 0.082, 0.15, green)
    }
    box(x - 1.9, 4.38, -1.7, 0.77, 1.8, 0.61, mat(0xcb957c, stone))
    box(x - 1.9, 5.23, -1.7, 0.91, 0.15, 0.76, cream)
    for (const dx of [-0.2, 0.2])
      pipe(x - 1.9 + dx, 5.47, -1.7, 0.122, 0.42, rust)
  }
  // Repeat cropped bricks as separate wall sections. Repeating the full
  // texture would also project the lane and sky onto the passage.
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 2; j++)
      plane(
        1.201,
        1 + j * 2,
        (-(i + 0.5) * 10) / 7,
        10 / 7,
        2,
        mat(0xf7e9cd, brick),
        pi / 2,
      )
  for (let i = 0; i < 4; i++) {
    box(4.06, 2.74, -1.25 - 2.5 * i, 0.13, 1.55, 2.49, mat(0xb4a68f, stone))
    box(4, 3.53, -1.25 - 2.5 * i, 0.15, 0.09, 2.49, metal)
  }
  for (const z of [-0.16, -5.64, -9.83]) {
    pipe(1.32, 1.94, z, 0.067, 3.9, green)
    for (const y of [0.37, 2.9]) pipe(1.32, y, z, 0.081, 0.054, metal)
  }
  function sash(x: number, z: number, ang: number) {
    const dx = Math.sin(ang),
      dz = Math.cos(ang)
    box(x, 1.89, z, 1.23, 1.96, 0.1, green, ang)
    plane(
      x + 0.052 * dx,
      1.89,
      z + 0.052 * dz,
      1.16,
      1.91,
      mat(0xd7d9cf, window),
      ang,
    )
    box(x, 1.86, z, 1.22, 0.054, 0.16, green, ang)
    box(x, 0.862, z, 1.39, 0.104, 0.33, cream, ang)
  }
  for (const z of [-1.79, -4.08, -8.55]) sash(1.25, z, pi / 2)
  for (const x of [-1.65, -0.17]) sash(x, -10.05, pi)
  box(-3.45, 1.25, -10.06, 1.2, 2.5, 0.11, green)
  plane(
    -3.45,
    1.24,
    -10.13,
    1.12,
    2.48,
    mat(0xffffff, crop(house, 0.807, 0.315, 0.137, 0.59)),
    pi,
  )
  // Street fence, chipped letterbox and the garden.
  for (let i = -76; i < 79; i++) {
    const x = i * 0.154
    if (x > 1.66 && x < 3.61) continue
    box(x, 0.46, 4, 0.111, 0.94, 0.053, cream)
    box(x, 0.938, 4, 0.078, 0.078, 0.05, cream, 0, 0, pi / 4)
  }
  for (const x of [-5, 1.65, 3.61, 8]) {
    box(x, 0.57, 4, 0.148, 1.14, 0.15, green)
    box(x, 1.14, 4, 0.2, 0.046, 0.21, cream)
  }
  for (const y of [0.24, 0.77]) {
    box(-5.15, y, 3.936, 13.6, 0.083, 0.07, green)
    box(7.8, y, 3.936, 8.4, 0.083, 0.07, green)
  }
  box(1.32, 1.01, 4.05, 0.53, 0.39, 0.32, green)
  box(1.32, 1.22, 4.05, 0.58, 0.043, 0.37, dark)
  box(1.32, 1.12, 4.218, 0.39, 0.039, 0.01, dark)
  const sign = document.createElement('canvas')
  sign.width = 256
  sign.height = 128
  const ctx = sign.getContext('2d')!
  ctx.fillStyle = '#263831'
  ctx.fillRect(0, 0, 256, 128)
  ctx.font = 'bold 108px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff1cd'
  ctx.fillText('14', 128, 102)
  const enamel = new T.CanvasTexture(sign)
  enamel.colorSpace = T.SRGBColorSpace
  plane(1.32, 0.973, 4.218, 0.423, 0.212, mat(0xffffff, enamel))
  // Weathered palings, post caps and a lower panel at the rear.
  const timberMats = [0xfff8e6, 0xcfcfc4, 0xe5dfd2, 0xffeccc].map((c) =>
    mat(c, timber),
  )
  function fence(x: number, z: number, w: number, h: number, a = 0) {
    const count = Math.ceil(w / 1.6)
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.5) * w) / count - w / 2
      box(
        x + Math.cos(a) * u,
        h / 2,
        z - Math.sin(a) * u,
        w / count + 0.001,
        h + 0.04 * rand(),
        0.071,
        timberMats[i % 4],
        a,
      )
      box(
        x + Math.cos(a) * (u - w / count / 2),
        h / 2,
        z - Math.sin(a) * (u - w / count / 2),
        0.106,
        h + 0.119,
        0.15,
        mat(0x85705e, stone),
        a,
      )
    }
    for (const y of [0.27, h - 0.24])
      box(x, y, z, w, 0.09, 0.148, mat(0x887460, stone), a)
  }
  fence(3.94, -6.54, 21.08, 1.96, pi / 2)
  fence(-5, -13.5, 7, 2.04, pi / 2)
  fence(-3.76, -17, 2.52, 1.93)
  fence(-1.48, -17, 2.04, 1.15)
  fence(1.8, -17, 4.51, 1.93)
  for (const x of [-8.06, 7.07]) {
    box(x, 1.15, -15.11, 6, 2.4, 3.8, mat(0xc5a588, iron))
    box(x, 2.4, -15.11, 6.15, 0.12, 4.25, metal, 0, -0.08)
  }
  // A lean-to and a pair of green wheelie bins outside the playable strip.
  box(-4.14, 1.08, -14.56, 1.68, 2.19, 3.65, mat(0xe6e1cc, iron))
  box(-4.18, 2.24, -14.56, 2, 0.135, 3.92, metal, 0, 0, -0.102)
  for (const [x, z] of [
    [1.46, -5],
    [1.46, -6.3],
    [-3.94, -11.68],
    [3.48, -18.6],
  ]) {
    box(x, 0.47, z, 0.47, 0.89, 0.59, green)
    box(x, 0.925, z, 0.52, 0.074, 0.638, mat(0x34473a))
    for (const j of [-1, 1])
      pipe(x, 0.1, z + j * 0.237, 0.097, 0.092, dark, pi / 2)
  }
  // Foliage casts a static, dappled shadow across the chase route.
  const leaves = [0x374329, 0x575727, 0x736d35, 0x939047, 0x425232].map((c) =>
    mat(c, stone),
  )
  function bush(x: number, y: number, z: number, r: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = rand() * pi * 2,
        d = r * rand()
      const size = 0.054 + rand() * 0.068
      const g = new T.PlaneGeometry(size * 2.8, size * 1.18).rotateX(-pi / 2)
      add(
        g,
        leaves[i % 5],
        x + d * Math.sin(a),
        y + r * (rand() - 0.5) - d * 0.37,
        z + d * Math.cos(a),
        a,
        rand(),
        rand() - 0.5,
      )
    }
  }
  for (const [x, z] of [
    [-4, 3.1],
    [-2.9, 2.8],
    [-1.5, 2.9],
    [0.03, 3.1],
    [0.99, 2.92],
    [4.07, -15.83],
    [-4, -12.4],
  ]) {
    box(x, 0.145, z, 1.19, 0.3, 1.05, mat(0x5f5037, stone))
    bush(x, 0.68, z, 0.69, 265)
  }
  for (const [x, z] of [
    [6.3, 3.55],
    [4.5, -10.98],
    [-4.8, 3.1],
    [-4.21, -12.6],
    [2.8, -20.9],
  ]) {
    pipe(x, 2.59, z, 0.16, 5.18, mat(0x765d44, stone))
    for (let j = 0; j < 14; j++) {
      const a = rand() * 2 * pi,
        r = rand() * 2.61
      const xx = x + r * Math.cos(a),
        zz = z + r * Math.sin(a),
        y = 4.5 + rand() * 2.1
      add(
        new T.IcosahedronGeometry(0.73 + rand() * 0.7, 1).scale(1, 0.63, 1),
        leaves[j % 5],
        xx,
        y,
        zz,
      )
      bush(xx, y, zz, 1.27, 42)
    }
  }
  for (let i = 0; i < 600; i++) {
    const x = rand() * 9 - 5,
      z = rand() * 20.5 - 16.8
    add(
      new T.OctahedronGeometry(0.025 + rand() * 0.046).scale(
        1.24,
        0.055,
        0.395,
      ),
      [rust, cream, ...leaves][i % 7],
      x,
      0.004,
      z,
      rand() * pi,
    )
  }
  for (const [m, geos] of groups) {
    const mesh = new T.Mesh(
      mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g))),
      m,
    )
    mesh.castShadow = mesh.receiveShadow = !(m instanceof T.MeshBasicMaterial)
    scene.add(mesh)
  }
  return { scene, victor }
}
