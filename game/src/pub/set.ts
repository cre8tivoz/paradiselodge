import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rig } from '../room/actors.ts'
import { stance } from '../cid/cast.ts'
import { bar, door, type Point } from './layout.ts'

const pi = Math.PI
export async function buildPub() {
  const scene = new T.Scene()
  scene.background = new T.Color(0x402416)
  const loader = new T.TextureLoader()
  const [day, cab, front, regulars, players, wood, ken] = await Promise.all([
    loader.loadAsync('/pub/01.webp'),
    loader.loadAsync('/pub/02.webp'),
    loader.loadAsync('/pub/03.webp'),
    loader.loadAsync('/pub/04.webp'),
    loader.loadAsync('/pub/players.webp'),
    loader.loadAsync('/room/timber-dark.jpg'),
    rig('stewart'),
  ])
  const maps = new Set<T.Texture>()
  const groups = new Map<T.Material, T.BufferGeometry[]>()
  const flat = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  })
  function surface(
    source: T.Texture,
    u = 0,
    v = 0,
    w = source.image.width,
    h = source.image.height,
    n = 1,
    m = 1,
  ) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    c.getContext('2d')!.drawImage(source.image, u, v, w, h, 0, 0, w, h)
    const map = new T.CanvasTexture(c)
    maps.add(map)
    map.wrapS = map.wrapT = T.MirroredRepeatWrapping
    map.repeat.set(n, m)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return new T.MeshBasicMaterial({
      map,
      vertexColors: true,
      side: T.DoubleSide,
    })
  }
  // Static joinery is baked into batches. The varnish and brass retain view-dependent highlights.
  const timber = surface(
    wood,
    0,
    0,
    wood.image.width,
    wood.image.height,
    1.5,
    1,
  )
  const bronze = new T.MeshPhongMaterial({
    color: 0xc48a48,
    specular: 0xffe3a2,
    shininess: 24,
    side: T.DoubleSide,
  })
  const glaze = new T.MeshPhongMaterial({
    map: timber.map,
    color: 0xeab587,
    specular: 0xf4b682,
    shininess: 26,
  })
  const hue = new T.Color()
  function part(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    colour: number,
    material: T.Material = flat,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    if (!g.index) throw Error('Unindexed pub part')
    g.rotateX(rx)
    g.rotateY(ry)
    g.rotateZ(rz)
    g.translate(x, y, z)
    const a = g.attributes.normal,
      rgb = []
    hue.setHex(colour)
    for (let i = 0; i < a.count; i++) {
      const gain =
        material === flat || material === timber
          ? Math.max(
              0.28,
              0.62 + 0.38 * a.getY(i) + 0.21 * a.getX(i) + 0.11 * a.getZ(i),
            )
          : 1
      rgb.push(hue.r * gain, hue.g * gain, hue.b * gain)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    let batch = groups.get(material)
    if (!batch) {
      batch = []
      groups.set(material, batch)
    }
    batch.push(g)
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c = 0x623b26,
    m: T.Material = flat,
    angle = 0,
  ) {
    part(new T.BoxGeometry(w, h, d), x, y, z, c, m, 0, angle)
  }
  function cylinder(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    c: number,
    m: T.Material = flat,
    rz = 0,
    rx = 0,
    r2 = r,
  ) {
    part(new T.CylinderGeometry(r, r2, h, 20), x, y, z, c, m, rx, 0, rz)
  }
  function orb(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    c: number,
    m: T.Material = flat,
  ) {
    part(new T.SphereGeometry(1, 18, 12).scale(r, h, r), x, y, z, c, m)
  }
  function plane(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    m: T.Material,
    angle = 0,
    rx = 0,
    c = 0xffffff,
  ) {
    part(new T.PlaneGeometry(w, h), x, y, z, c, m, rx, angle)
  }
  const plaster = surface(day, 1000, 70, 210, 215, 5, 2)
  const panelling = surface(day, 701, 389, 87, 40, 12, 1)
  const cornice = surface(day, 812, 7, 131, 85, 8, 11)
  const carpet = surface(day, 836, 742, 248, 191, 6, 10)
  const ceilingY = 3.66
  // Slow diagonal shafts of window light on the carpet, broken by the mullions.
  function sun(mat: T.MeshBasicMaterial) {
    mat.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 pubPos;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\npubPos=position;',
        )
      s.fragmentShader =
        'varying vec3 pubPos;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
     float u=pubPos.z-.43*pubPos.x+.24*pubPos.y;
     float f=abs(fract(u*.342+.25)-.5);
     float strip=(1.-smoothstep(.388,.43,f))*smoothstep(.012,.029,f);
     float pane=pubPos.x+pubPos.y*2.55+.25*sin(u*.9);
     float lit=smoothstep(-1.7,-1.3,pane)*(1.-smoothstep(2.7,3.,pane))*smoothstep(.042,.075,abs(fract(pane*.39)-.5));
     float d=strip*lit*(.81+.19*sin(28.*u+sin(pubPos.x*13.)));
     diffuseColor.rgb*=vec3(.71,.60,.56)+d*vec3(4.6,3.6,2.5);
     diffuseColor.rgb+=vec3(.14,.083,.041)*d;`,
        )
    }
  }
  sun(carpet)
  sun(plaster)
  sun(timber)
  plane(0, 0, 0, 7.8, 10.6, carpet, 0, -pi / 2)
  plane(0, ceilingY, 0, 7.8, 10.6, cornice, 0, pi / 2, 0xbb9882)
  for (const side of [-1, 1]) {
    const yaw = (-side * pi) / 2
    plane(side * 3.86, 1.83, 0, 10.6, 3.66, plaster, yaw)
    plane(side * 3.83, 0.61, 0, 10.6, 1.22, panelling, yaw)
    for (const y of [0.07, 1.21, 3.54])
      box(side * 3.79, y, 0, 0.13, 0.12, 10.6, 0x75432a, timber)
  }
  for (const z of [-5.24, 5.22]) {
    for (const side of [-1, 1]) {
      const x = side * 2.45 - 0.25
      const yaw = z > 0 ? pi : 0
      plane(x, 1.83, z, 3.74, 3.66, plaster, yaw)
      plane(x, 0.61, z - Math.sign(z) * 0.02, 3.74, 1.22, panelling, yaw)
      for (const y of [0.07, 1.21, 3.56])
        box(x, y, z - Math.sign(z) * 0.05, 3.74, 0.11, 0.12, 0x77472e, timber)
    }
  }
  // Office, frosted transom and seating at the back of the room.
  plane(-0.5, 1.36, -5.15, 1.22, 2.72, surface(day, 836, 217, 156, 347))
  box(-0.25, 3.32, 5.21, 2.34, 0.68, 0.12, 0xd5b197, plaster)
  box(-0.5, 3.19, -5.22, 2.34, 0.96, 0.12, 0xe6c7aa, plaster)
  box(0.41, 1.36, -5.21, 0.69, 2.72, 0.09, 0xefd6c4, plaster)
  orb(-0.84, 0.94, -5.09, 0.043, 0.044, 0xffffff, bronze)

  // The two seated regulars sit in a recessed timber booth.
  const booth = surface(regulars, 993, 392, 224, 200)
  const b = booth.map!.image.getContext('2d')!
  b.globalCompositeOperation = 'destination-in'
  b.scale(0.5, 0.5)
  b.fill(
    new Path2D(
      'M0 114 H50 L65 97 Q57 66 97 32 Q126 15 153 38 L154 59 L147 61 L155 81 L145 91 L163 115 H254 L264 101 L251 90 L250 51 Q268 3 310 32 L327 74 Q360 84 374 114 H448 V400 H0Z',
    ),
  )
  booth.alphaTest = 0.45
  plane(1.99, 0.842, -4.44, 1.92, 1.715, booth)
  box(2, 0.47, -4.67, 2.63, 0.94, 0.34, 0x472010)
  box(2, 0.943, -4.68, 2.62, 0.055, 0.41, 0x9a694a, timber)
  for (const x of [1.06, 2.94]) box(x, 0.24, -4.52, 0.51, 0.385, 0.61, 0x30180d)
  for (const x of [0.69, 3.31]) {
    box(x, 0.57, -4.33, 0.14, 1.14, 1.23, 0xc69371, timber)
    box(x, 1.12, -4.33, 0.18, 0.07, 1.28, 0xffffff, glaze)
    box(x + (x < 2 ? 0.175 : -0.175), 0.43, -4.52, 0.24, 0.12, 0.57, 0x6d3025)
  }

  // The left leaf is open onto the street, the jamb is a real threshold.
  plane(-0.25, 1.78, 6.42, 8.5, 4, surface(front, 655, 303, 104, 315), pi)
  for (const x of [-1.12, 0.62]) {
    box(x, 1.44, 5.16, 0.17, 2.88, 0.24, 0x965839, timber)
    plane(
      x + Math.sign(x) * 0.2,
      1.4,
      5.08,
      0.29,
      2.8,
      surface(front, 519, 199, 47, 375),
      pi,
    )
  }
  plane(-0.25, 3.13, 5.14, 2.55, 0.91, surface(front, 493, 174, 485, 107), pi)
  const leaf = surface(front, 783, 290, 117, 296)
  for (const x of [-1.02, 0.52]) {
    plane(x, 1.36, 4.5, 1.32, 2.72, leaf, x < 0 ? pi / 2 : -pi / 2)
    box(x, 0.018, 5.24, 1.55, 0.035, 2.3, 0x78523a, timber)
  }
  const window = surface(front, 10, 88, 132, 388)
  for (let i = 0; i < 9; i++) {
    const z = 4.25 - i * 1.075
    plane(3.71, 2.08, z, 0.99, 2.39, window, -pi / 2)
    for (const y of [0.87, 2.08, 2.95, 3.31])
      box(3.66, y, z, 0.13, 0.07, 1.09, 0x63321a)
    box(3.67, 2.09, z - 0.526, 0.18, 2.56, 0.114, 0x744126)
  }
  const shadow = document.createElement('canvas')
  shadow.width = shadow.height = 96
  const ctx = shadow.getContext('2d')!,
    grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  grad.addColorStop(0, '#090402e8')
  grad.addColorStop(0.52, '#0c040298')
  grad.addColorStop(1, '#08030100')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 96, 96)
  const smap = new T.CanvasTexture(shadow)
  maps.add(smap)
  const shade = new T.MeshBasicMaterial({
    map: smap,
    transparent: true,
    depthWrite: false,
  })
  function ao(x: number, z: number, w: number, d: number, y = 0.013) {
    plane(x, y, z, w, d, shade, 0, -pi / 2)
  }
  // Back bar with an inset mirror and shelves. Leave the service corridor open.
  ao(-0.51, -4.58, 1.16, 0.75)
  ao(2, -4.34, 4.14, 2)
  const cabinet = surface(cab, 0, 10, 1672, 506)
  plane(-3.57, 2.02, 0.45, 7.84, 2.55, cabinet, pi / 2)
  const fridges = surface(cab, 1090, 661, 208, 115, 6, 1)
  plane(-3.5, 0.46, 0.45, 7.82, 0.92, fridges, pi / 2)
  for (const y of [0.91, 1.51, 3.28])
    box(-3.44, y, 0.45, 0.3, 0.06, 7.92, 0x93592d, timber)
  for (const z of [-3.52, -0.88, 1.77, 4.41])
    box(-3.46, 1.68, z, 0.28, 3.36, 0.19, 0x7a4636, timber)
  box(-1.85, 0.53, 0.33, 0.71, 1.06, 7.78, 0x744128, timber)
  box(-1.85, 1.051, 0.33, 0.82, 0.085, 7.92, 0xffffff, glaze)
  box(-1.18, 0.003, 0.34, 0.67, 0.006, 7.99, 0xbd8761, timber)
  cylinder(-1.43, 1.049, 0.33, 0.04, 7.87, 0xffffff, glaze, 0, pi / 2)
  cylinder(-1.33, 0.17, 0.33, 0.026, 7.83, 0xffffff, bronze, 0, pi / 2)
  for (let i = 0; i < 11; i++) {
    const z = 4.17 - i * 0.752
    box(-1.48, 0.52, z, 0.075, 0.93, 0.061, 0xd58b55, timber)
    cylinder(-1.39, 0.17, z, 0.018, 0.15, 0xffffff, bronze, pi / 2)
  }
  for (const y of [0.13, 0.91])
    box(-1.47, y, 0.33, 0.085, 0.08, 7.8, 0xc88358, timber)
  ao(-1.41, 0.3, 1.38, 11)
  for (const z of [3.27, 1.88, -1.92, -3.05]) {
    ao(-1.035, z, 1.01, 0.92)
    cylinder(-1.035, 0.73, z, 0.19, 0.064, 0x7f3221)
    orb(-1.035, 0.782, z, 0.206, 0.062, 0x903729)
    cylinder(-1.035, 0.305, z, 0.145, 0.032, 0xffffff, bronze)
    for (const x of [-1, 1])
      for (const s of [-1, 1]) {
        box(
          -1.035 + x * 0.123,
          0.357,
          z + s * 0.123,
          0.053,
          0.715,
          0.053,
          0xa67252,
          timber,
        )
        ao(-1.035 + x * 0.123, z + s * 0.123, 0.21, 0.21)
      }
  }
  // Six short pulls and one ivory stout tap, with no invented branding.
  for (const z of [2.75, 1.64])
    cylinder(-1.84, 1.27, z, 0.046, 0.34, 0xffffff, bronze)
  cylinder(-1.84, 1.425, 2.2, 0.084, 1.36, 0xffffff, bronze, 0, pi / 2)
  box(-1.85, 1.099, 2.2, 0.31, 0.011, 1.55, 0xffffff, bronze)
  for (let i = 0; i < 7; i++) {
    const z = i === 6 ? 1.26 : 2.74 - i * 0.218
    if (i === 6) cylinder(-1.84, 1.31, z, 0.028, 0.43, 0xffffff, bronze)
    cylinder(-1.84, 1.514, z, 0.016, 0.13, 0xffffff, bronze)
    orb(-1.84, 1.623, z, 0.03, 0.084, i === 6 ? 0xffefc8 : 0x241612)
    cylinder(-1.944, 1.43, z, 0.018, 0.2, 0xffffff, bronze, pi / 2)
    cylinder(-2.036, 1.39, z, 0.018, 0.088, 0xffffff, bronze)
  }
  // Pub pool table with leather pockets and turned feet.
  const felt = surface(wood)
  for (const x of [1.46, 3.1])
    for (const z of [-0.085, 0.885]) {
      cylinder(x, 0.32, z, 0.093, 0.61, 0x562917)
      orb(x, 0.29, z, 0.139, 0.114, 0x804428)
      orb(x, 0.071, z, 0.121, 0.075, 0x542718)
      ao(x, z, 0.82, 0.79)
    }
  ao(2.28, 0.4, 3.84, 4)
  box(2.28, 0.602, 0.4, 2.09, 0.24, 1.28, 0x9c603c, timber)
  box(2.28, 0.747, 0.4, 2.18, 0.077, 1.3, 0x207655, felt)
  for (const s of [-1, 1]) {
    box(2.28, 0.767, 0.4 + s * 0.642, 2.32, 0.118, 0.089, 0xd89760, timber)
    box(2.28 + s * 1.123, 0.767, 0.4, 0.095, 0.118, 1.31, 0xd89760, timber)
    for (const x of [1.2, 2.28, 3.36]) {
      cylinder(x, 0.823, 0.4 + s * 0.611, 0.065, 0.017, 0x180d09)
      cylinder(
        x,
        0.74,
        0.4 + s * 0.648,
        0.074,
        0.168,
        0xb19669,
        flat,
        0,
        0,
        0.038,
      )
    }
  }

  for (const z of [-1.5, 0.69, 0.88, 3.34]) {
    const x = -1.77
    cylinder(x, 1.105, z, 0.056, 0.016, 0x442f20)
    cylinder(x, 1.18, z, 0.04, 0.135, 0xbf620d, flat, 0, 0, 0.029)
    cylinder(x, 1.249, z, 0.04, 0.01, 0xffe6bd)
    ao(x, z, 0.26, 0.21, 1.096)
  }
  const balls = [0xb01d18, 0xf8bd21, 0xe4ede1, 0x0e2264, 0x171218]
  for (const [i, x] of [1.62, 2.49, 1.78, 2.9, 2.04].entries()) {
    const z = 0.11 + ((i * 0.391) % 0.83)
    orb(x, 0.817, z, 0.032, 0.032, balls[i])
    ao(x, z, 0.12, 0.12, 0.789)
  }
  const light = new T.MeshBasicMaterial({ color: 0xffedc9, side: T.DoubleSide })
  for (const [x, z] of [
    [-1.8, 3.13],
    [-1.8, 0.44],
    [-1.8, -2.28],
    [2.29, 0.4],
  ]) {
    const pool = x > 0,
      r = pool ? 0.35 : 0.246,
      y = pool ? 2.08 : 2.49
    cylinder(x, (3.64 + y) / 2, z, 0.009, 3.64 - y, 0x583b27)
    orb(x, y + 0.204, z, 0.06, 0.076, 0xffffff, bronze)
    part(
      new T.SphereGeometry(r, 28, 12, 0, 2 * pi, 0, pi / 2),
      x,
      y,
      z,
      pool ? 0x185541 : 0xffe6b0,
      pool ? flat : light,
    )
    cylinder(x, y, z, r, 0.017, 0xffffff, bronze)
    cylinder(x, y - 0.012, z, r * 0.95, 0.012, 0xffffff, light)
  }

  // Cropped photographic extras in the pool alcove. Keep them behind
  // the table and cast contact shadows beneath both groups.
  const pair = surface(players, 0, 0, 1774, 887)
  pair.map!.wrapS = T.ClampToEdgeWrapping
  pair.map!.repeat.x = 0.48
  pair.alphaTest = 0.45
  pair.color.set(0xc8b09a)
  pair.vertexColors = false
  const crowd = new T.Mesh(new T.PlaneGeometry(1.91, 1.99), pair)
  scene.add(crowd)
  ao(2.4, -1.53, 2.45, 1.44)
  for (const [mat, parts] of groups) {
    const merged = mergeGeometries(parts)
    const mesh = new T.Mesh(merged, mat)
    scene.add(mesh)
    parts.forEach((g) => g.dispose())
  }
  const sky = new T.HemisphereLight(0xffe9cd, 0xae8882, 1.35)
  const key = new T.DirectionalLight(0xffdaa8, 2.17)
  key.position.set(5, 4, 2)
  const shine = new T.PointLight(0xffdda4, 5.4, 6)
  shine.position.set(-1.21, 2.48, 2.22)
  scene.add(sky, key, shine)
  const man = ken.scene
  scene.add(man)
  man.rotation.y = -2.24

  // Round the crown and bring the jaw and cheekbones in under the
  // portrait. Retain the original skin weights and neck attachment.
  man.traverse((m) => {
    if (!(m instanceof T.SkinnedMesh) || !m.material.name.endsWith('_face'))
      return
    const { position, uv } = m.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      const jaw = T.MathUtils.smoothstep(1.61 - y, 0, 0.115)
      const crown = T.MathUtils.smoothstep(y, 1.694, 1.746)
      const forward = T.MathUtils.smoothstep(-z, 0, 0.06)
      position.setXYZ(
        i,
        x * (0.94 - 0.092 * jaw),
        y - 0.014 * crown + 0.009 * jaw * (1 - forward),
        z + 0.009 * jaw,
      )
      const u = uv.getX(i),
        v = uv.getY(i)
      uv.setXY(i, 0.5 + (u - 0.5) * (1.08 + 0.13 * jaw), v + 0.028 * jaw)
    }
    m.geometry.computeVertexNormals()
  })
  const turn = stance(man, false)
  function pose(p: Point, t: number, pursuit: boolean) {
    crowd.position.set(2.38, 0.965, -1.56)
    crowd.rotation.y = Math.atan2(p.x - 2.38, p.z + 1.56)
    pair.map!.offset.x = pursuit ? 0.49 : 0
    pair.map!.repeat.x = pursuit ? 0.51 : 0.48
    const pt = pursuit ? door : bar
    man.position.set(pt.x, 0, pt.z)
    man.rotation.y = pursuit ? -pi : -1.94
    turn(p.x, p.z, t)
  }
  function dispose() {
    scene.traverse((m) => {
      if (m instanceof T.Mesh) {
        m.geometry.dispose()
        if (m.material.map) maps.add(m.material.map)
        m.material.dispose()
      }
    })
    for (const map of maps) map.dispose()
  }
  return { scene, pose, dispose }
}
