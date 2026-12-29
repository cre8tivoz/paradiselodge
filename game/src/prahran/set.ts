import { cullCast } from '../castBounds.ts'
import { weathered } from '../room/outbuildings.ts'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sedan } from '../room/car.ts'
import { runner } from './victor.ts'

const pi = Math.PI
export async function buildStreet() {
  const scene = new T.Scene(),
    loader = new T.TextureLoader()
  const [house, lane, street, stone, ground, actors, aged, hedge] =
    await Promise.all([
      loader.loadAsync('/prahran/cottage.webp'),
      loader.loadAsync('/prahran/laneway.webp'),
      loader.loadAsync('/room/grey-street.webp'),
      loader.loadAsync('/room/render-cream.jpg'),
      loader.loadAsync('/prahran/pavers.webp'),
      runner(scene),
      loader.loadAsync('/chapter/weathering.webp'),
      loader.loadAsync('/chapter/hedge.webp'),
    ])
  for (const t of [house, lane, street, stone, ground, aged, hedge]) {
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 4
  }
  // Keep the brickwork, sashes and distant terraces on their own UVs.
  function crop(tex: T.Texture, x: number, y: number, w: number, h: number) {
    const copy = tex.clone()
    copy.offset.set(x, 1 - y - h)
    copy.repeat.set(w, h)
    return copy
  }

  const brick = crop(lane, 0.366, 0.514, 0.111, 0.33)
  const window = crop(house, 0.156, 0.323, 0.169, 0.43)
  const iron = crop(aged, 0.011, 0.011, 0.478, 0.478)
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
  const shrub = new T.MeshLambertMaterial({
    map: hedge,
    side: T.DoubleSide,
    alphaTest: 0.42,
    color: 0xeee6cf,
  })
  const shade = mat(0x524339, stone)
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
  // Old garage threshold, drain and self-seeded shrubs at the opposite wall.
  box(0, -0.012, -21.57, 20, 0.081, 0.235, metal)
  for (const x of [-5.31, -2.96, 1.75, 4.32]) {
    plane(x, 0.358, -21.36, 1.7, 0.8, shrub)
    plane(x + 0.23, 0.227, -21.194, 1.24, 0.55, shrub, 0.31)
  }
  box(0.24, -0.034, -20.47, 0.672, 0.015, 0.384, dark)
  for (let n = 0; n < 14; n++)
    box(-0.06 + n * 0.046, -0.023, -20.47, 0.022, 0.014, 0.368, metal)
  for (const z of [-20.732, -20.198])
    box(0.25, -0.036, z, 21, 0.007, 0.018, shade)
  // The lane is lower than the back yard. Keep leaf litter on its paving.
  for (let i = 0; i < 175; i++) {
    const z = i % 2 ? -21.35 + rand() * 0.74 : -17.08 - rand() * 0.49
    add(
      new T.OctahedronGeometry(0.021 + rand() * 0.042).scale(1, 0.038, 0.43),
      [rust, shade, green][i % 3],
      rand() * 11 - 5,
      -0.031,
      z,
      rand() * pi,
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
    // Fascia, gutter and paired return brackets under the verandah.
    pipe(x, 3.082, 1.224, 0.054, 6.24, green, pi / 2)
    box(x, 2.988, 1.121, 6.2, 0.047, 0.111, cream)
    for (const post of [-3.06, -0.57, 3.06]) {
      for (const sign of [-1, 1]) {
        if (Math.abs(post + sign * 0.24) > 3.1) continue
        box(
          x + post + sign * 0.206,
          2.81,
          1.102,
          0.055,
          0.54,
          0.058,
          green,
          0,
          0,
          -sign * 0.83,
        )
      }
    }
    box(x, 0.114, 0.945, 6.14, 0.037, 0.124, shade)
    box(x - 1.9, 4.38, -1.7, 0.77, 1.8, 0.61, mat(0xcb957c, stone))
    box(x - 1.9, 5.23, -1.7, 0.91, 0.15, 0.76, cream)
    for (const dx of [-0.2, 0.2])
      pipe(x - 1.9 + dx, 5.47, -1.7, 0.122, 0.42, rust)
  }
  // Galvanised gutter and service runs along the west wall.
  box(1.273, 3.755, -5, 0.161, 0.12, 10.02, cream)
  for (const y of [0.312, 0.401]) box(1.226, y, -5, 0.061, 0.041, 9.96, metal)
  box(1.265, 1.494, -2.94, 0.129, 0.452, 0.307, metal)
  pipe(1.27, 0.771, -2.938, 0.018, 1.02, dark)
  pipe(1.27, 2.724, -2.938, 0.016, 2.015, dark)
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
    for (const sign of [-1, 1])
      box(
        x + sign * dz * 0.54 + dx * 0.058,
        1.862,
        z - sign * dx * 0.54 + dz * 0.058,
        0.056,
        1.82,
        0.057,
        green,
        ang,
      )
    box(x + dx * 0.065, 2.799, z + dz * 0.065, 1.25, 0.091, 0.09, cream, ang)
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
  const boards = [0xf8ead4, 0xd1beae, 0xebded0].map((c) => mat(c, aged))
  function fence(x: number, z: number, w: number, h: number, a = 0) {
    const c = Math.cos(a),
      s = Math.sin(a)
    const n = Math.ceil(w / 0.151),
      step = w / n
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * step - w / 2
      const height = h + 0.029 * rand()
      const l = ((i * 3) % 8) / 8
      const g = weathered(
        new T.BoxGeometry(step - 0.001, height + 0.042, 0.047),
        'boards',
        l,
        l + 0.124,
      )
      add(g, boards[i % 3], x + c * u, height / 2 - 0.021, z - s * u, a)
    }
    const panels = Math.ceil(w / 1.64)
    for (let i = 0; i < panels; i++) {
      const u = (i * w) / panels - w / 2
      const post = weathered(
        new T.BoxGeometry(0.106, h + 0.092, 0.138),
        'boards',
        0.5,
        0.604,
      )
      add(post, boards[1], x + c * u, h / 2, z - s * u, a)
      box(x + c * u, h + 0.051, z - s * u, 0.123, 0.02, 0.153, shade, a)
      for (const y of [0.27, h - 0.24]) {
        box(
          x + c * u + s * 0.085,
          y,
          z - s * u + c * 0.085,
          0.039,
          0.039,
          0.015,
          dark,
          a,
        )
      }
    }
    for (const y of [0.27, h - 0.24]) {
      const rail = weathered(new T.BoxGeometry(w, 0.093, 0.061), 'boards', 0, 1)
      const uv = rail.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i))
      add(rail, boards[1], x + s * 0.052, y, z + c * 0.052, a)
    }
  }
  fence(3.94, -6.54, 21.08, 1.96, pi / 2)
  fence(-5, -13.5, 7, 2.04, pi / 2)
  fence(-3.76, -17, 2.52, 1.93)
  fence(-1.48, -17, 2.04, 1.15)
  fence(1.8, -17, 4.51, 1.93)
  // Smooth rail across the low panel under Rakov's bracing hand.
  box(-1.48, 1.167, -17, 2.035, 0.028, 0.084, shade)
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
    box(x, 0.973, z + 0.214, 0.274, 0.041, 0.054, dark)
    for (const side of [-1, 1])
      box(x + side * 0.212, 0.812, z, 0.062, 0.121, 0.618, green)
    for (const j of [-1, 1])
      pipe(x, 0.1, z + j * 0.237, 0.097, 0.092, dark, pi / 2)
  }
  for (const x of [-4.945, -3.34])
    box(x, 1.101, -12.726, 0.077, 2.182, 0.065, shade)
  box(-4.137, 2.144, -12.714, 1.741, 0.092, 0.075, shade)
  box(-3.292, 1.046, -14.167, 0.035, 1.982, 1.481, green)
  for (const z of [-14.882, -13.453])
    box(-3.265, 1.041, z, 0.049, 2.075, 0.071, shade)
  for (const y of [0.335, 1.715])
    box(-3.256, y, -14.167, 0.047, 0.085, 1.48, shade)
  box(-3.211, 1.121, -13.656, 0.077, 0.141, 0.051, metal)
  for (const z of [-2.27, -7.24, -8.65, -11.27, -14.74]) {
    plane(3.981, 2.063, z, 2.861, 1.691, shrub, -pi / 2)
  }
  for (const x of [-3.55, -2.05, -0.52, 0.66, 4.61]) {
    plane(x, 0.669, 3.26, 1.744, 1.26, shrub, -0.19)
    plane(x, 0.541, 2.99, 1.711, 1.084, shrub, 0.31)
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
    bush(x, 0.481, z, 0.55, 78)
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
      bush(xx, y, zz, 1.27, 24)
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
    // Keep the indexed geometry of the houses, fence and side passage.
    // Only convert mixed batches (such as fallen leaves) to triangle lists.
    const parts = geos.every((g) => g.index)
      ? geos
      : geos.map((g) => (g.index ? g.toNonIndexed() : g))
    const mesh = new T.Mesh(mergeGeometries(parts), m)
    mesh.castShadow = mesh.receiveShadow = !(m instanceof T.MeshBasicMaterial)
    scene.add(mesh)
  }
  cullCast(scene)
  return { scene, ...actors }
}
