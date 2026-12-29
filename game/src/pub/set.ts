import { cullCast } from '../castBounds.ts'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rig } from '../room/actors.ts'
import { booth } from './booth.ts'
import { company } from './action.ts'

const pi = Math.PI
export async function buildPub() {
  const scene = new T.Scene()
  scene.background = new T.Color(0x402416)
  const loader = new T.TextureLoader()
  const [day, cab, front, players, atlas, guests, local, ken] =
    await Promise.all([
      loader.loadAsync('/pub/01.webp'),
      loader.loadAsync('/pub/02.webp'),
      loader.loadAsync('/pub/03.webp'),
      loader.loadAsync('/pub/pool-faces.webp'),
      loader.loadAsync('/pub/surfaces.webp'),
      loader.loadAsync('/pub/regulars.webp'),
      loader.loadAsync('/cid/local.webp'),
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
  // Leave a gutter around each 512 px scan so the mip chain never
  // picks up adjacent materials. Only the cropped maps go to the GPU.
  const tile = (x: number, y: number, n = 1, m = 1) =>
    surface(atlas, 512 * x + 5, 512 * y + 5, 502, 502, n, m)
  const timber = tile(0, 0)
  const leather = tile(1, 1)
  const felt = tile(2, 1)
  const plaster = tile(2, 0, 3, 1)
  const carpet = tile(1, 0, 6, 9)
  const cornice = tile(0, 1, 9, 12)
  const panelling = tile(0, 0, 1, 1)
  // Cheap reflection of the opposite windows, sampled in world space.
  // No second camera or screen-sized reflection buffer.
  const room = surface(front, 0, 0, 1090, 702).map!
  function polish(material: T.MeshPhongMaterial, strength: number) {
    material.customProgramCacheKey = () => 'pub-gloss-' + strength
    material.onBeforeCompile = (shader) => {
      shader.uniforms.pubRoom = { value: room }
      shader.fragmentShader =
        'uniform sampler2D pubRoom;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec2 coord=vec2(.5+.48*ray.z,.45+.56*ray.y);
        vec3 gleam=texture2D(pubRoom,coord,2.4).rgb;
        float edge=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
        outgoingLight+=gleam*vec3(1.,.81,.59)*${strength.toFixed(3)}*(.14+edge*edge);
        #include <opaque_fragment>`,
        )
    }
    return material
  }
  const amber = polish(
    new T.MeshPhongMaterial({
      vertexColors: true,
      specular: 0xfff4ce,
      shininess: 85,
    }),
    1.35,
  )
  const bronze = new T.MeshPhongMaterial({
    color: 0x966436,
    specular: 0xffe3a2,
    shininess: 58,
    side: T.DoubleSide,
  })
  const glaze = new T.MeshPhongMaterial({
    map: timber.map,
    color: 0xbb926e,
    specular: 0xf4b682,
    shininess: 64,
  })
  polish(bronze, 0.84)
  polish(glaze, 0.23)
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
    if (material === plaster || material === panelling) {
      const { position: p, uv } = g.attributes
      for (let i = 0; i < p.count; i++) {
        const u = Math.abs(ry) === pi / 2 ? p.getZ(i) : p.getX(i)
        const v = p.getY(i)
        if (material === plaster) uv.setXY(i, u / 9, v / 3)
        else uv.setXY(i, v * 0.71, u * 0.94)
      }
    }
    const a = g.attributes.normal,
      rgb = []
    hue.setHex(colour)
    for (let i = 0; i < a.count; i++) {
      const gain =
        material === flat || material === timber || material === leather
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
    const g = new T.BoxGeometry(w, h, d)
    // Run the grain lengthwise, at consistent scale on rails and stiles.
    if (m === glaze || m === timber || m === leather) {
      const { uv, position, normal } = g.attributes
      for (let i = 0; i < uv.count; i++) {
        const x = position.getX(i),
          y = position.getY(i),
          z = position.getZ(i)
        const u = normal.getX(i) ? z : x,
          v = normal.getY(i) ? z : y
        const flip = normal.getY(i) ? d > w : h > (normal.getX(i) ? d : w)
        uv.setXY(i, 0.5 + (flip ? v : u) * 0.72, 0.5 + (flip ? u : v) * 1.22)
      }
    }
    part(g, x, y, z, c, m, 0, angle)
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
  const ceilingY = 3.66
  // Slow diagonal shafts of window light on the carpet, broken by the mullions.
  const seconds = { value: 0 }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function sun(mat: T.MeshBasicMaterial) {
    mat.onBeforeCompile = (s) => {
      s.uniforms.pubTime = seconds
      s.vertexShader =
        'varying vec3 pubPos;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\npubPos=position;',
        )
      s.fragmentShader =
        'uniform float pubTime; varying vec3 pubPos;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
     float u=pubPos.z-.48*pubPos.x+.24*pubPos.y;
     float f=abs(fract(u*.342+.25)-.5);
     float strip=(1.-smoothstep(.388,.43,f))*smoothstep(.012,.029,f);
     float pane=pubPos.x+pubPos.y*2.16+.25*sin(u*.9);
     float lit=smoothstep(-1.1,-.59,pane)*(1.-smoothstep(2.7,3.,pane))*smoothstep(.042,.075,abs(fract(pane*.39)-.5));
     float shade=sin(4.*u+.9*pubTime)+.52*sin(12.*u+pubTime*1.42+pubPos.x*2.);
     float d=strip*lit*(.79+.16*sin(28.*u+sin(pubPos.x*13.))-.17*smoothstep(.25,1.13,shade));
     vec2 q=vec2(pubPos.x+.85,mod(pubPos.z+4.3,4.3)-2.15);
     float fan=smoothstep(.12,.93,cos(atan(q.y,q.x+.0001)*4.+pubTime*6.4));
     d*=1.-.29*fan*(1.-smoothstep(.33,1.22,length(q)));
     float wall=1.-smoothstep(.0,.55,min(3.85-abs(pubPos.x),5.23-abs(pubPos.z)));
     float corner=wall*(1.-smoothstep(.0,.72,min(pubPos.y,3.66-pubPos.y)));
     float occlusion=1.-.35*corner-.31*(1.-smoothstep(.05,.62,pubPos.y))*wall;
     // Counter and pool table interrupt the window light.
     float bar=1.-smoothstep(-1.56,-.52,pubPos.x);
     float pool=1.-smoothstep(.0,.6,length(max(abs(pubPos.xz-vec2(2.28,.4))-vec2(1.15,.65),0.)));
     float cover=max(bar*(1.-smoothstep(1.09,1.65,pubPos.y)),pool*(1.-smoothstep(.79,1.,pubPos.y)));
     d*=1.-.93*cover;
     occlusion*=1.-.26*cover;
     diffuseColor.rgb*=occlusion*(vec3(.57,.51,.47)+d*vec3(1.82,1.67,1.41));
     diffuseColor.rgb+=vec3(.106,.069,.042)*d;`,
        )
    }
  }
  sun(carpet)
  sun(plaster)
  sun(panelling)
  sun(timber)
  sun(leather)
  sun(felt)
  plane(0, 0, 0, 7.8, 10.6, carpet, 0, -pi / 2)
  plane(0, ceilingY, 0, 7.8, 10.6, cornice, 0, pi / 2, 0xae907a)
  for (const side of [-1, 1]) {
    const yaw = (-side * pi) / 2
    plane(side * 3.86, 1.83, 0, 10.6, 3.66, plaster, yaw)
    plane(side * 3.83, 0.61, 0, 10.6, 1.22, panelling, yaw, 0, 0xb98c73)
    for (const y of [0.07, 1.21, 3.54])
      box(side * 3.79, y, 0, 0.13, 0.12, 10.6, 0xd2ae87, timber)
  }
  for (const z of [-5.24, 5.22]) {
    for (const side of [-1, 1]) {
      const x = side * 2.45 - 0.25
      const yaw = z > 0 ? pi : 0
      plane(x, 1.83, z, 3.74, 3.66, plaster, yaw)
      plane(
        x,
        0.61,
        z - Math.sign(z) * 0.02,
        3.74,
        1.22,
        panelling,
        yaw,
        0,
        0xb98c73,
      )
      for (const y of [0.07, 1.21, 3.56])
        box(
          x - (z < 0 && side < 0 ? 0.14 : 0),
          y,
          z - Math.sign(z) * 0.05,
          z < 0 && side < 0 ? 3.43 : 3.74,
          0.11,
          0.12,
          0xd6ad8c,
          timber,
        )
    }
  }
  // Continue the cornice across both doorheads. Break up the wainscot
  // with inset panels and a narrow picture rail.
  for (const side of [-1, 1]) {
    for (const y of [3.44, 3.55, 3.62]) {
      const w = y === 3.55 ? 0.17 : 0.24
      box(side * 3.79, y, 0, w, 0.056, 10.5, 0xf1cd9c, timber)
      box(0, y, side * 5.15, 7.8, 0.056, w, 0xf1cd9c, timber)
    }
    for (let i = 0; i < 8; i++) {
      const x = side * (0.86 + 0.388 * i) - 0.26
      box(x, 0.645, side * 5.17, 0.036, 1.08, 0.048, 0xdeaa82, timber)
    }
    box(0, 2.95, side * 5.185, 7.7, 0.04, 0.053, 0xd8ae82, timber)
  }
  // The Esplanade, from the strip of local photographs at CID.
  box(1.93, 2.08, -5.196, 1.38, 0.982, 0.065, 0xdab898, timber)
  box(1.93, 2.08, -5.158, 1.299, 0.903, 0.016, 0xd7a86d, bronze)
  box(1.93, 2.08, -5.145, 1.27, 0.875, 0.014, 0xf7dbb2)
  plane(
    1.93,
    2.08,
    -5.134,
    1.12,
    0.736,
    surface(local, 6, 392, 564, 370),
    0,
    0,
    0xc7ae8e,
  )
  // Office, frosted transom and seating at the back of the room.
  // Stop at the bottom rail, above the stool in the reference photo.
  plane(-0.5, 1.53, -5.15, 1.22, 2.38, surface(day, 837, 217, 155, 303))
  box(-0.5, 0.17, -5.156, 1.22, 0.35, 0.026, 0x313531)
  box(-0.5, 0.16, -5.136, 0.88, 0.214, 0.012, 0xffffff, bronze)
  for (const x of [-0.917, -0.083])
    for (const y of [0.075, 0.245]) orb(x, y, -5.13, 0.005, 0.005, 0x461f08)
  plane(-0.25, 3.28, 5.22, 1.16, 0.76, plaster, pi)
  plane(-0.25, 3.18, -5.24, 1.16, 0.98, plaster)
  plane(0.32, 1.36, -5.24, 0.63, 2.72, plaster)
  plane(0.32, 0.61, -5.22, 0.63, 1.22, panelling, 0, 0, 0xb98c73)
  box(0.35, 1.21, -5.17, 0.59, 0.11, 0.12, 0xd6ad8c, timber)
  for (const x of [-1.1, 0.1])
    box(x, 1.37, -5.14, 0.086, 2.74, 0.135, 0x955d41, timber)
  box(-0.5, 2.73, -5.14, 1.42, 0.11, 0.17, 0xd6ab7a, timber)
  box(-0.5, 2.8, -5.14, 1.51, 0.032, 0.2, 0xcc955e, timber)
  box(-0.84, 0.94, -5.126, 0.068, 0.19, 0.018, 0xffffff, bronze)
  orb(-0.84, 0.94, -5.09, 0.043, 0.044, 0xffffff, bronze)

  // Solid banquette and a table the player can see from either end of the aisle.
  box(2, 0.72, -3.79, 1.64, 0.085, 0.68, 0xfecb85, glaze)
  for (const x of [1.43, 2.57]) {
    cylinder(x, 0.35, -3.79, 0.041, 0.71, 0xffffff, bronze)
    cylinder(x, 0.055, -3.79, 0.18, 0.05, 0x372821)
    cylinder(x, 0.77, -3.75, 0.07, 0.009, 0xcdb38d)
    cylinder(
      x,
      0.843,
      -3.75,
      0.039,
      0.142,
      x < 2 ? 0x371a0a : 0x904a10,
      amber,
      0,
      0,
      0.029,
    )
    cylinder(x, 0.917, -3.75, 0.039, 0.014, 0xe4d0ac)
  }
  for (let i = 0; i < 9; i++)
    box(0.89 + i * 0.277, 0.89, -4.54, 0.266, 0.81, 0.14, 0xd8bab1, leather)
  box(2, 0.44, -4.43, 2.51, 0.2, 0.6, 0xf7daca, leather)
  cylinder(2, 0.78, -3.73, 0.082, 0.044, 0xffffff, bronze)
  cylinder(2, 0.804, -3.73, 0.073, 0.004, 0x392619)
  box(2, 0.47, -4.67, 2.63, 0.94, 0.34, 0x472010)
  box(2, 0.943, -4.68, 2.62, 0.055, 0.41, 0x9a694a, timber)
  for (const x of [1.06, 2.94]) box(x, 0.24, -4.52, 0.51, 0.385, 0.61, 0x30180d)
  for (const x of [0.69, 3.31]) {
    box(x, 0.57, -4.33, 0.14, 1.14, 1.23, 0xc69371, timber)
    box(x, 1.12, -4.33, 0.18, 0.07, 1.28, 0xffffff, glaze)
    box(
      x + (x < 2 ? 0.175 : -0.175),
      0.43,
      -4.52,
      0.24,
      0.12,
      0.57,
      0xe1c3b4,
      leather,
    )
  }

  // The left leaf is open onto the street, the jamb is a real threshold.
  plane(-0.25, 1.78, 6.42, 8.5, 4, surface(front, 655, 303, 104, 315), pi)
  for (const x of [-1.12, 0.62]) {
    box(x, 1.44, 5.16, 0.17, 2.88, 0.24, 0xd6aa80, timber)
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
  const windows = [
    surface(front, 51, 169, 69, 175),
    surface(front, 137, 213, 39, 123),
  ]
  const leadlight = surface(front, 50, 83, 122, 52)
  const ripple = surface(front, 65, 360, 76, 115)
  for (let i = 0; i < 9; i++) {
    const z = 4.25 - i * 1.075
    plane(3.71, 2.53, z, 1.045, 0.92, windows[i % 2], -pi / 2)
    plane(3.71, 3.12, z, 1.045, 0.36, leadlight, -pi / 2)
    plane(3.71, 1.47, z, 1.045, 1.21, ripple, -pi / 2)
    box(3.66, 2.5, z, 0.061, 0.9, 0.049, 0xe6bd95, timber)
    box(3.64, 0.86, z, 0.31, 0.06, 1.08, 0xffffff, glaze)
    for (const y of [0.87, 2.08, 2.95, 3.31])
      box(3.66, y, z, 0.13, 0.07, 1.09, 0xd4a581, timber)
    box(3.67, 2.09, z - 0.526, 0.18, 2.56, 0.114, 0xe5b189, timber)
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
  for (const x of [1.43, 2.57]) {
    ao(x, -4.36, 0.96, 0.58, 0.551)
    ao(x, -3.95, 0.74, 0.43, 0.765)
  }
  const cabinet = surface(cab, 0, 185, 1672, 311)
  plane(-3.57, 2.085, 0.45, 7.84, 1.39, cabinet, pi / 2, 0, 0xded4c8)
  plane(
    -3.56,
    1.17,
    0.45,
    7.84,
    0.48,
    surface(cab, 1134, 508, 427, 91, 3, 1),
    pi / 2,
  )
  box(-3.55, 3.15, 0.45, 0.17, 0.75, 7.84, 0xe1c3a6, timber)
  for (const z of [-2.04, 0.45, 2.94]) {
    box(-3.44, 3.14, z, 0.103, 0.49, 2.21, 0xc2a082, timber)
    for (const y of [2.89, 3.38])
      box(-3.39, y, z, 0.056, 0.024, 2.21, 0xffffff, bronze)
  }
  const fridges = surface(cab, 1090, 661, 208, 115, 6, 1)
  plane(-3.5, 0.46, 0.45, 7.82, 0.92, fridges, pi / 2)
  for (const y of [0.91, 1.405, 2.8, 3.45])
    box(-3.44, y, 0.45, 0.3, 0.06, 7.92, 0xe9c098, timber)
  for (const z of [-3.52, -0.88, 1.77, 4.41])
    box(-3.46, 1.68, z, 0.28, 3.36, 0.19, 0xd5a281, timber)
  box(-1.85, 0.53, 0.33, 0.71, 1.06, 7.78, 0xb8886c, timber)
  box(-1.85, 1.051, 0.33, 0.82, 0.085, 7.92, 0xffffff, glaze)
  box(-1.18, 0.003, 0.34, 0.67, 0.006, 7.99, 0xf3cda5, timber)
  cylinder(-1.43, 1.049, 0.33, 0.04, 7.87, 0xffffff, glaze, 0, pi / 2)
  cylinder(-1.33, 0.17, 0.33, 0.026, 7.83, 0xffffff, bronze, 0, pi / 2)
  for (let i = 0; i < 11; i++) {
    const z = 4.17 - i * 0.752
    box(-1.48, 0.52, z, 0.075, 0.93, 0.061, 0xe4bd95, timber)
    cylinder(-1.39, 0.17, z, 0.018, 0.15, 0xffffff, bronze, pi / 2)
  }
  for (const y of [0.13, 0.91])
    box(-1.47, y, 0.33, 0.085, 0.08, 7.8, 0xf3c294, timber)
  ao(-1.41, 0.3, 1.38, 11)
  for (const z of [3.27, 1.88, -1.92, -3.05]) {
    ao(-1.035, z, 1.01, 0.92)
    cylinder(-1.035, 0.73, z, 0.19, 0.064, 0xc99886, leather)
    orb(-1.035, 0.782, z, 0.206, 0.062, 0xf4d5b9, leather)
    part(
      new T.TorusGeometry(0.177, 0.012, 6, 24),
      -1.035,
      0.305,
      z,
      0xffffff,
      bronze,
      pi / 2,
    )
    part(
      new T.TorusGeometry(0.195, 0.006, 5, 32),
      -1.035,
      0.76,
      z,
      0xffffff,
      bronze,
      pi / 2,
    )
    for (const x of [-1, 1])
      for (const s of [-1, 1]) {
        box(
          -1.035 + x * 0.123,
          0.357,
          z + s * 0.123,
          0.053,
          0.715,
          0.053,
          0xe3b492,
          timber,
        )
        ao(-1.035 + x * 0.123, z + s * 0.123, 0.21, 0.21)
      }
  }
  // Reflected lamps and a second lip on the edge of the rail.
  cylinder(-1.43, 0.986, 0.33, 0.011, 7.84, 0xffffff, bronze, 0, pi / 2)
  // Six short pulls and one ivory stout tap, with no invented branding.
  for (const z of [2.75, 1.64])
    cylinder(-1.84, 1.27, z, 0.046, 0.34, 0xffffff, bronze)
  cylinder(-1.84, 1.425, 2.2, 0.084, 1.36, 0xffffff, bronze, 0, pi / 2)
  box(-1.85, 1.099, 2.2, 0.31, 0.011, 1.55, 0xffffff, bronze)
  for (let i = 0; i < 7; i++) {
    const z = i === 6 ? 1.26 : 2.74 - i * 0.218
    if (i === 6) cylinder(-1.84, 1.31, z, 0.028, 0.43, 0xffffff, bronze)
    for (const y of [1.392, 1.464])
      cylinder(-1.84, y, z, 0.033, 0.011, 0xffffff, bronze)
    cylinder(-1.84, 1.514, z, 0.016, 0.13, 0xffffff, bronze)
    orb(-1.84, 1.623, z, 0.03, 0.084, i === 6 ? 0xffefc8 : 0x241612)
    cylinder(-1.944, 1.43, z, 0.018, 0.2, 0xffffff, bronze, pi / 2)
    cylinder(-2.036, 1.39, z, 0.018, 0.088, 0xffffff, bronze)
  }
  for (const z of [1.64, 2.75]) {
    for (const y of [1.13, 1.36, 1.402])
      cylinder(-1.84, y, z, 0.071, 0.024, 0xffffff, bronze)
    orb(-1.84, 1.427, z, 0.094, 0.093, 0xffffff, bronze)
  }
  for (let i = 0; i < 28; i++)
    box(-1.813, 1.106, 1.51 + i * 0.051, 0.2, 0.004, 0.015, 0x321b0f)
  // Pub pool table with leather pockets and turned feet.

  for (const x of [1.46, 3.1])
    for (const z of [-0.085, 0.885]) {
      cylinder(x, 0.32, z, 0.093, 0.61, 0x562917)
      orb(x, 0.29, z, 0.139, 0.114, 0xffffff, glaze)
      orb(x, 0.071, z, 0.121, 0.075, 0xffffff, glaze)
      ao(x, z, 0.82, 0.79)
    }
  ao(2.28, 0.4, 3.84, 4)
  box(2.28, 0.602, 0.4, 2.09, 0.24, 1.28, 0xe6c097, timber)
  box(2.28, 0.747, 0.4, 2.18, 0.077, 1.3, 0xfff9ed, felt)
  for (const s of [-1, 1]) {
    box(2.28, 0.767, 0.4 + s * 0.642, 2.32, 0.118, 0.089, 0xffffff, glaze)
    box(2.28 + s * 1.123, 0.767, 0.4, 0.095, 0.118, 1.31, 0xffffff, glaze)
    for (const x of [1.2, 2.28, 3.36]) {
      cylinder(x, 0.823, 0.4 + s * 0.611, 0.065, 0.017, 0x180d09)
      const edge = 0.4 + s * 0.671
      cylinder(x, 0.789, edge, 0.069, 0.062, 0x713e22, leather)
      // Two winding sets of cords form an open net below the leather.
      for (let i = 0; i < 8; i++)
        for (const twist of [-1, 1]) {
          const points = [0, 0.5, 1].map((u) => {
            const a = (i * pi) / 4 + twist * u * pi * 0.52,
              r = 0.062 - 0.039 * u * u
            return new T.Vector3(r * Math.cos(a), -0.168 * u, r * Math.sin(a))
          })
          part(
            new T.TubeGeometry(new T.CatmullRomCurve3(points), 4, 0.0032, 3),
            x,
            0.76,
            edge,
            0xd5b37d,
          )
        }
    }
  }

  // Chalk and a cue laid across the baize. The aisle stays clear.
  box(1.51, 0.844, 1.032, 0.025, 0.024, 0.025, 0x3c82a1)
  for (const [length, offset, r, colour] of [
    [0.46, -0.47, 0.016, 0x492312],
    [0.94, 0.23, 0.009, 0xf1c78b],
  ]) {
    const g = new T.CylinderGeometry(r * 0.8, r, length, 9)
    g.rotateZ(-pi / 2)
    g.translate(offset, 0, 0)
    part(g, 2.29, 0.803, 0.69, colour, flat, 0, 0.17)
  }
  for (const z of [-1.5, 0.69, 0.88, 3.34]) {
    const x = -1.77
    cylinder(x, 1.105, z, 0.056, 0.016, 0x99754e)
    cylinder(x, 1.18, z, 0.04, 0.135, 0x974a06, amber, 0, 0, 0.029)
    cylinder(x, 1.249, z, 0.04, 0.01, 0xffe6bd)
    cylinder(x, 1.116, z, 0.033, 0.009, 0xffffff, amber)
    cylinder(x, 1.256, z, 0.041, 0.003, 0xffffff, amber)
    ao(x - 0.046, z + 0.018, 0.29, 0.18, 1.096)
  }
  for (const z of [3.27, 1.88, -1.92, -3.05])
    ao(-1.1, z - 0.06, 1.75, 1.03, 0.019)
  const fans: T.Mesh[] = []
  for (const z of [-2.15, 2.15]) {
    cylinder(0.18, 3.42, z, 0.024, 0.5, 0xffffff, bronze)
    cylinder(0.18, 3.16, z, 0.122, 0.139, 0x412712)
    orb(0.18, 3.087, z, 0.087, 0.06, 0xffffff, bronze)
    const blades = []
    for (let i = 0; i < 4; i++) {
      const blade = new T.BoxGeometry(0.96, 0.022, 0.153)
      blade.rotateX(-0.16)
      blade.translate(0.545, 0, 0)
      blade.rotateY(i * pi * 0.5)
      blades.push(blade)
    }
    const fan = new T.Mesh(
      mergeGeometries(blades),
      new T.MeshPhongMaterial({ color: 0x673924, shininess: 15 }),
    )
    fan.position.set(0.18, 3.14, z)
    scene.add(fan)
    fans.push(fan)
    blades.forEach((b) => b.dispose())
  }
  const balls = [0xb01d18, 0xf8bd21, 0xe4ede1, 0x0e2264, 0x171218]
  for (const [i, x] of [1.62, 2.49, 1.78, 2.9, 2.04].entries()) {
    const z = 0.11 + ((i * 0.391) % 0.83)
    orb(x, 0.817, z, 0.032, 0.032, balls[i], amber)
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

  for (const [mat, parts] of groups) {
    const merged = mergeGeometries(parts)
    const mesh = new T.Mesh(merged, mat)
    scene.add(mesh)
    parts.forEach((g) => g.dispose())
  }
  const sky = new T.HemisphereLight(0xffefdb, 0xab907f, 1.16)
  const key = new T.DirectionalLight(0xffdfb8, 1.85)
  key.position.set(5, 4, 2)
  const shine = new T.PointLight(0xffdda4, 5.4, 6)
  shine.position.set(-1.21, 2.48, 2.22)
  scene.add(sky, key, shine)
  const perform = await company(scene, ken.scene, players, reduced)
  const react = booth(scene, guests)
  function pose(...args: Parameters<typeof perform>) {
    seconds.value = reduced ? 0 : args[1]
    for (const fan of fans) fan.rotation.y = seconds.value * 1.6
    perform(...args)
    react(seconds.value, args[2] >= 0 ? 1 + args[2] : args[5])
  }
  players.dispose()
  function dispose() {
    scene.traverse((m) => {
      if (m instanceof T.Mesh) {
        m.geometry.dispose()
        if (m instanceof T.SkinnedMesh) m.skeleton.dispose()
        if (m.material.map) maps.add(m.material.map)
        m.material.dispose()
      }
    })
    for (const map of maps) map.dispose()
  }
  cullCast(scene)
  return { scene, pose, dispose }
}
