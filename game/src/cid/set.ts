import { cullCast } from '../castBounds.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { intake, teaShelf, recorder } from './fittings.ts'
import { blink, focus } from './moretti.ts'
import { stance } from './cast.ts'
import * as T from 'three'
import { finishes, timber, enamel, type Finish } from './finishes.ts'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { rig, contact } from '../room/actors.ts'

import { checks, eligible, names, type Task } from './progress.ts'

const pi = Math.PI
function paint(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export async function stationSet(done: Set<Task>) {
  const loader = new T.TextureLoader()
  const [street, local, photo, joey, guest, batch, diary] = await Promise.all([
    loader.loadAsync('/cid/chapel.webp'),
    loader.loadAsync('/cid/local.webp'),
    loader.loadAsync('/art/photo-in-frame.jpg'),
    rig('moretti'),
    rig('mark'),
    finishes(loader),
    loader.loadAsync('/chapter/diary-page.webp'),
  ])
  const s = new T.Scene()
  s.background = new T.Color(0xe7d3a3)
  const hemi = new T.HemisphereLight(0xfff7e4, 0xc1ac94, 1.42)
  const sun = new T.DirectionalLight(0xffdfaa, 5.36)
  sun.position.set(-4, 4.2, -9)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -6,
    right: 6,
    top: 4,
    bottom: -4,
    near: 0.1,
    far: 26,
  })
  sun.shadow.mapSize.set(2048, 1536)
  sun.shadow.normalBias = 0.008
  sun.shadow.bias = -0.00016
  const lamp = new T.PointLight(0xffbe6c, 1.54, 2.3, 2)
  lamp.position.set(-1.08, 1.202, -1.915)
  const fill = new T.PointLight(0xc6edff, 10.6, 6.9)
  fill.position.set(0.36, 2.61, 0.73)
  s.add(sun, hemi, lamp, fill)

  let seed = 42
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // Batch the static room by baking transforms and vertex colours into one buffer.
  function solid(
    g: T.BufferGeometry,
    tint: Finish | 'tube',
    x: number,
    y: number,
    z: number,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    const geo = g.index ? g.toNonIndexed() : g
    geo.rotateX(rx)
    geo.rotateY(ry)
    geo.rotateZ(rz)
    geo.translate(x, y, z)
    batch.add(geo, tint)
  }
  function box(
    col: Finish | 'tube',
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    r = 0,
    rx = 0,
  ) {
    const cuts = (v: number) =>
      typeof col === 'object' && col.surface === 'paint'
        ? Math.ceil(v / 0.3)
        : 1
    solid(
      r
        ? new RoundedBoxGeometry(w, h, d, 1, r)
        : new T.BoxGeometry(w, h, d, cuts(w), cuts(h), cuts(d)),
      col,
      x,
      y,
      z,
      yaw,
      rx,
    )
  }
  function cyl(
    col: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    rt = r,
    rx = 0,
  ) {
    solid(new T.CylinderGeometry(rt, r, h, 24), col, x, y, z, 0, rx)
  }
  function wire(col: number, r: number, ...pts: number[][]) {
    const curve = new T.CatmullRomCurve3(
      pts.map(([x, y, z]) => new T.Vector3(x, y, z)),
    )
    solid(new T.TubeGeometry(curve, 24, r, 6, false), col, 0, 0, 0)
  }
  function image(
    map: T.Texture,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    ry = 0,
    rx = 0,
    bright = false,
  ) {
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      bright
        ? new T.MeshBasicMaterial({ map })
        : new T.MeshLambertMaterial({ map }),
    )
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, 0, 'YXZ')
    m.receiveShadow = !bright
    s.add(m)
    return m
  }
  function label(
    t: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    a = 0,
    bg = '#24393a',
    fg = '#ffffdf',
  ) {
    const tex = paint(512, 96, (c) => {
      c.fillStyle = bg
      c.fillRect(0, 0, 512, 96)
      c.strokeStyle = fg
      c.lineWidth = 2
      c.strokeRect(6, 6, 500, 84)
      c.font = 'bold 50px Arial'
      c.textAlign = 'center'
      c.fillStyle = fg
      c.fillText(t, 256, 67, 465)
    })
    image(tex, x, y, z, w, h, a)
  }
  // Share one radial mask. Multiplying the underlying surface avoids a
  // brown disc on dark carpet. Mark's contacts appear only when he does.
  const mask = contact(1, 1).material
  mask.blending = T.CustomBlending
  mask.blendSrc = T.ZeroFactor
  mask.blendDst = T.OneMinusSrcAlphaFactor
  mask.opacity = 0.81
  const shadows: T.BufferGeometry[] = []
  function patch(x: number, y: number, z: number, w: number, d: number) {
    return new T.PlaneGeometry(w, d).rotateX(-pi / 2).translate(x, y + 0.002, z)
  }
  function shadow(...args: Parameters<typeof patch>) {
    shadows.push(patch(...args))
  }
  const trim = timber(0x816e65),
    metal = 0x444642,
    white = 0xd3cfb6,
    black = 0x262724,
    oak = timber(0xd0c7be),
    plaster = enamel(0xe6edeb),
    green = enamel(0x648c88),
    paper = 0xeee2c7
  // Carpet, acoustic tiles, green painted dado, stained timber rails.
  solid(
    new T.PlaneGeometry(9.68, 7.28, 48, 36),
    { surface: 'carpet', tint: 0xe2ffff },
    0,
    0,
    0,
    0,
    -pi / 2,
  )
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 12; j++)
      box(
        rand() > 0.5 ? 0xd1cab2 : 0xcfc9b6,
        -4.5 + 0.6 * i,
        3.1,
        -3.3 + 0.6 * j,
        0.594,
        0.06,
        0.594,
      )
  box(metal, 0, 3.165, 0, 9.8, 0.1, 7.6)
  for (const x of [-2.6, 0.25, 3.43])
    for (const z of [-1.45, 1.45]) {
      box(metal, x, 3.034, z, 1.42, 0.065, 0.41)
      box(white, x, 3.0, z, 1.39, 0.03, 0.39)
      for (const a of [-0.08, 0.08])
        box('tube', x, 2.979, z + a, 1.25, 0.028, 0.054)
      for (let n = -5; n <= 5; n++)
        box(0xaba990, x + n * 0.119, 2.964, z, 0.006, 0.036, 0.374)
    }
  for (const side of [-1, 1]) {
    box(plaster, side * 4.88, 1.55, 0, 0.16, 3.13, 7.6)
    for (const end of [-1, 1])
      box(trim, side * 4.765, 1.55, end * 3.56, 0.079, 3.1, 0.091)
    box(green, side * 4.795, 0.48, 0, 0.04, 0.96, 7.2)
    for (const y of [0.08, 0.95])
      box(trim, side * 4.764, y, 0, 0.05, 0.104, 7.2)
    box(green, 0, 0.47, side * 3.65, 9.6, 0.94, 0.14)
    for (const y of [0.08, 0.94]) box(trim, 0, y, side * 3.56, 9.6, 0.095, 0.08)
  }
  box(plaster, 0, 1.98, 3.68, 9.7, 2.22, 0.16)
  box(plaster, 0, 2.884, -3.68, 9.75, 0.51, 0.16)
  box(plaster, 3.43, 1.83, -3.68, 2.87, 2.1, 0.16)
  box(plaster, -4.65, 1.83, -3.68, 0.41, 2.09, 0.16)
  for (const side of [-1, 1]) {
    box(trim, side * 4.758, 3.017, 0, 0.089, 0.094, 7.2)
    box(trim, 0, 3.017, side * 3.552, 9.58, 0.094, 0.09)
    box(oak, side * 4.751, 0.891, 0, 0.056, 0.019, 7.15)
    box(oak, 0, 0.884, side * 3.555, 9.56, 0.021, 0.081)
  }
  // Distant terrace plate sits outside the windows. The slats cast stationary stripes.
  image(street, -0.63, 1.23, -8.4, 21, 10.5, 0, 0, true)
  for (let i = 0; i < 4; i++) {
    const x = -3.68 + 1.63 * i
    box(trim, x - 0.81, 1.78, -3.55, 0.1, 1.83, 0.18)
    box(oak, x, 2.59, -3.46, 1.62, 0.121, 0.16)
    for (let n = 0; n < 13; n++)
      box(0xb6a785, x, 2.5 - 0.077 * n, -3.46, 1.59, 0.014, 0.072, 0, 0, -0.28)
    for (const dx of [-0.59, 0.59])
      box(0x887356, x + dx, 2.03, -3.418, 0.014, 1.1, 0.009)
    box(oak, x, 1.524, -3.46, 1.579, 0.03, 0.081)
    box(0xc5b999, x + 0.708, 1.757, -3.388, 0.006, 1.48, 0.006)
    cyl(0xb49b74, x + 0.708, 1.036, -3.388, 0.014, 0.063, 0.008)
  }
  box(trim, 2.015, 1.8, -3.54, 0.11, 1.74, 0.14)
  box(oak, -1.23, 0.94, -3.48, 6.51, 0.065, 0.28)
  // Exposed edges and mullions on the street side.
  for (let i = 0; i < 4; i++)
    box(trim, -3.68 + 1.63 * i, 1.21, -3.55, 1.62, 0.032, 0.047)
  // Evidence counter and inset service window
  box(trim, -4.748, 1.56, 0.52, 0.092, 1.34, 2.09)
  box(0x182420, -4.691, 1.57, 0.52, 0.025, 1.21, 1.96)
  const bench = { box, solid, cyl, wire }
  intake(bench)
  box(oak, -4.51, 0.98, 0.52, 0.67, 0.085, 2.2)
  box(green, -4.57, 0.48, 0.52, 0.43, 0.96, 2)
  label('FORENSICS', -4.54, 1.972, 0.52, 0.892, 0.164, pi / 2)
  box(black, -4.42, 1.045, 0.52, 0.36, 0.043, 0.83)
  box(0x967555, -4.42, 1.069, 0.52, 0.3, 0.012, 0.76)
  box(paper, -4.45, 1.082, 0.48, 0.23, 0.01, 0.43)
  label('EXHIBITS ONLY', -4.562, 1.604, 0.52, 0.71, 0.136, pi / 2, '#6b3022')
  const form = (
    title: string,
    subtitle: string,
    fields: string[] = ['Date', 'Time', 'Officer', 'Notes'],
  ) =>
    paint(384, 512, (c) => {
      c.fillStyle = '#ead9ae'
      c.fillRect(0, 0, 384, 512)
      c.fillStyle = '#342f29'
      c.font = 'bold 29px monospace'
      c.fillText(title, 24, 51, 340)
      c.font = '16px monospace'
      c.fillText(subtitle, 24, 84, 332)
      c.fillRect(24, 101, 336, 3)
      c.font = '15px monospace'
      for (let i = 0; i < 10; i++) {
        c.fillStyle = '#574234'
        c.fillText(fields[i] ?? '', 24, 134 + i * 29)
        c.fillStyle = '#9e8866'
        c.fillRect(24, 141 + i * 29, 336, 1)
      }
      c.translate(236, 460)
      c.rotate(-0.13)
      c.strokeStyle = '#963628'
      c.lineWidth = 3
      c.strokeRect(-24, -22, 147, 33)
      c.font = 'bold 17px monospace'
      c.fillStyle = '#963628'
      c.fillText('ST KILDA CID', -14, 1)
    })
  image(
    form('EXHIBIT LOG', 'PROPERTY  /  RECEIPT', [
      'Date',
      'Time',
      'Item',
      'Location',
      'Lodged by',
      'Received by',
      'Signature',
    ]),
    -4.45,
    1.09,
    0.48,
    0.235,
    0.391,
    pi / 2,
    -pi / 2,
  )
  shadow(-4.42, 1.023, 0.52, 0.77, 1.62)
  // Tea station
  teaShelf(bench)
  box(oak, -4.46, 0.432, -1.86, 0.65, 0.86, 1.69)
  box(white, -4.46, 0.88, -1.86, 0.7, 0.054, 1.77)
  for (let i = 0; i < 3; i++) {
    box(timber(), -4.126, 0.44, -2.4 + 0.55 * i, 0.027, 0.76, 0.525)
    box(black, -4.1, 0.69, -2.4 + 0.55 * i, 0.04, 0.032, 0.16)
  }
  cyl(black, -4.44, 0.97, -1.9, 0.187, 0.121)
  cyl(0xb0b2a8, -4.44, 1.235, -1.9, 0.183, 0.4)
  cyl(metal, -4.44, 1.445, -1.9, 0.198, 0.04, 0.12)
  cyl(black, -4.44, 1.491, -1.9, 0.043, 0.05)
  box(black, -4.219, 1.096, -1.9, 0.126, 0.054, 0.046)
  for (let i = 0; i < 3; i++)
    cyl(
      [paper, 0x7c391e, 0x4b6761][i],
      -4.29,
      0.97,
      -1.56 + 0.133 * i,
      0.041,
      0.12,
      0.051,
    )
  cyl(0x8e2314, -4.4, 1.021, -2.33, 0.087, 0.22)
  cyl(black, -4.4, 1.145, -2.33, 0.09, 0.035)

  // The urn has a chrome sleeve reflecting the bench and the tall windows.
  const chrome = paint(512, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 0)
    ;[
      '#47413a',
      '#decaa7',
      '#4c4542',
      '#544d41',
      '#aaa89a',
      '#ede3c6',
      '#9e927f',
      '#414340',
      '#272826',
      '#797861',
      '#e9d1ac',
      '#393a34',
    ].forEach((tone, i) => g.addColorStop(i / 11, tone))
    c.fillStyle = g
    c.fillRect(0, 0, 512, 128)
    for (let i = 0; i < 128; i++) {
      c.fillStyle = 'rgba(0,0,0,' + rand() * 0.1 + ')'
      c.fillRect(0, i, 512, 1)
    }
  })
  s.add(
    new T.Mesh(
      new T.CylinderGeometry(0.185, 0.185, 0.395, 40, 1, true),
      new T.MeshLambertMaterial({ map: chrome }),
    ),
  )
  s.children[s.children.length - 1].position.set(-4.44, 1.235, -1.9)
  label('HOT WATER', -4.25, 1.251, -1.9, 0.135, 0.038, pi / 2, '#812719')
  for (const z of [-1.56, -1.427, -1.294]) {
    cyl(black, -4.29, 1.031, z, 0.045, 0.002)
    solid(
      new T.TorusGeometry(0.033, 0.008, 7, 14),
      white,
      -4.29,
      0.978,
      z + 0.051,
      pi / 2,
    )
    shadow(-4.29, 0.908, z, 0.26, 0.23)
  }
  shadow(-4.44, 0.908, -1.9, 0.7, 0.72)
  shadow(-4.4, 0.908, -2.33, 0.5, 0.44)
  // Filing cabinets
  function cabinet(x: number, z: number, dir: number) {
    box(black, x, 0.784, z, 0.69, 1.568, 0.57)
    for (let i = 0; i < 4; i++) {
      const y = 0.21 + i * 0.387
      box(0x777968, x, y, z, 0.68, 0.378, 0.6)
      box(metal, x, y + 0.05, z + dir * 0.312, 0.245, 0.112, 0.025)
      box(white, x, y + 0.05, z + dir * 0.327, 0.209, 0.083, 0.012)
      box(0x2f312d, x, y - 0.051, z + dir * 0.337, 0.185, 0.022, 0.06)
    }
    shadow(x, 0, z, 1.36, 1.1)
  }
  for (let i = 0; i < 3; i++) cabinet(-3.6 + i * 0.704, 3.21, -1)
  cabinet(1.68, 3.2, -1)
  cabinet(1.52, -3.17, 1)
  // Local intelligence corkboard
  box(trim, 3.33, 1.65, -3.538, 2.45, 1.57, 0.07)
  box({ surface: 'cork', tint: 0xe8e2d6 }, 3.33, 1.65, -3.494, 2.37, 1.48, 0.04)
  label('LOCAL AREA', 3.26, 2.171, -3.46, 0.701, 0.148)
  for (const x of [2.138, 4.522]) box(oak, x, 1.65, -3.464, 0.043, 1.52, 0.029)
  for (const y of [0.91, 2.393]) box(oak, 3.33, y, -3.464, 2.398, 0.036, 0.03)
  for (let i = 0; i < 4; i++) {
    const x = 2.52 + i * 0.532
    box(white, x, 1.852, -3.455, 0.498, 0.39, 0.013)
    const map = local.clone()
    map.repeat.set(0.497, 0.497)
    map.offset.set((i % 2) * 0.5, i < 2 ? 0.501 : 0.001)
    image(map, x, 1.867, -3.445, 0.472, 0.313)
    cyl(0xb52312, x, 2.028, -3.433, 0.019, 0.021, 0.017, pi / 2)
    box(paper, x, 1.34, -3.46, 0.369, 0.463, 0.009)
    image(
      form(
        ['CAVELL ST', 'LOWER ESPLANADE', 'BEACONSFIELD PDE', 'FITZROY ST'][i],
        ['LUNA PARK', 'PALAIS THEATRE', 'THE BOULEVARD', 'PRINCE OF WALES'][i],
        ['Area    St Kilda', 'Date', 'Contact', 'Notes'],
      ),
      x,
      1.34,
      -3.452,
      0.367,
      0.462,
    )
    cyl(0x7b1e14, x, 1.544, -3.439, 0.013, 0.01, 0.011, pi / 2)
  }
  // One pane behind the timber mullions. Keep the guide path clear.
  const pane = new T.Mesh(
    new T.PlaneGeometry(3.83, 1.144),
    new T.MeshPhongMaterial({
      color: 0x84b9ae,
      specular: 0xc9e9e9,
      shininess: 20,
      opacity: 0.17,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  pane.position.set(2.18, 1.706, 1.65)
  pane.rotation.y = pi / 2
  s.add(pane)
  box(green, 2.18, 0.55, 1.65, 0.1, 1.1, 3.9)
  for (const y of [0.08, 1.09, 2.31, 2.96])
    box(trim, 2.18, y, 1.65, 0.13, 0.088, 3.9)
  for (let i = 0; i <= 4; i++)
    box(trim, 2.18, 1.58, -0.29 + i * 0.963, 0.105, 2.98, 0.075)
  for (let i = 0; i < 12; i++)
    solid(
      new T.BoxGeometry(0.069, 0.012, 3.84),
      0x94856d,
      2.14,
      2.232 - 0.063 * i,
      1.65,
      0,
      0,
      0.29,
    )
  box(plaster, 2.18, 2.69, 1.65, 0.11, 0.78, 3.9)
  box(plaster, 3.48, 2.69, -0.29, 2.66, 0.78, 0.12)
  box(green, 4.27, 1.2, -0.29, 1.06, 2.4, 0.12)
  for (const x of [2.33, 3.74]) box(trim, x, 1.18, -0.29, 0.083, 2.36, 0.16)
  box(trim, 3.04, 2.29, -0.29, 1.47, 0.11, 0.17)
  label('INTERVIEW   2', 3.04, 2.57, -0.37, 1.1, 0.18, pi)
  box(oak, 3.41, 0.75, 2.2, 1.41, 0.056, 0.62, 0, 0.014)
  for (const x of [2.79, 4.03])
    for (const z of [1.98, 2.42]) box(metal, x, 0.37, z, 0.046, 0.74, 0.046)
  recorder(bench)
  box(paper, 3.35, 0.786, 2.14, 0.24, 0.012, 0.3, 0.13)
  label('INTERVIEW   2', 4.23, 1.793, 3.55, 0.8, 0.126, pi)
  image(
    form('INTERVIEW 2', 'ST KILDA CID', [
      'Date',
      'Start',
      'Name',
      'Address',
      'Statement',
      '',
      '',
      '',
      'End',
      'Signature',
    ]),
    3.35,
    0.795,
    2.14,
    0.229,
    0.285,
    0.13,
    -pi / 2,
  )
  const copy = image(photo, 2.9, 0.784, 2.18, 0.224, 0.224, 0.2, -pi / 2)
  const page = image(diary, 3.102, 0.788, 2.18, 0.191, 0.271, -0.1, -pi / 2)
  image(
    form('DUTY ROSTER', 'SATURDAY   26 FEBRUARY'),
    4.75,
    1.66,
    2.11,
    0.44,
    0.6,
    -pi / 2,
  )
  for (const dy of [1.16, 2.06]) box(oak, 4.675, dy, 2.02, 0.067, 0.028, 2.9)
  shadow(3.41, 0, 2.2, 2.36, 1.36)
  box(black, 3.4, 0.978, 3.37, 0.54, 0.37, 0.088, 0, 0.04)
  box(black, 3.4, 0.492, 3.24, 0.52, 0.092, 0.45, 0, 0.035)
  for (const x of [3.18, 3.62]) {
    box(metal, x, 0.51, 3.37, 0.028, 1.02, 0.026)
    box(metal, x, 0.23, 3.051, 0.028, 0.46, 0.026)
  }
  // Exit
  box(trim, 0, 1.184, 3.517, 1.45, 2.37, 0.12)
  box(oak, 0, 1.137, 3.437, 1.305, 2.27, 0.076)
  box(enamel(0xb1cad2), 0, 1.661, 3.39, 1.09, 0.884, 0.021)
  for (const x of [-0.553, 0.553])
    box(trim, x, 1.664, 3.373, 0.036, 0.941, 0.035)
  for (const y of [1.202, 2.126]) box(trim, 0, y, 3.373, 1.14, 0.034, 0.036)
  box(0x716f5f, 0, 0.2, 3.388, 1.226, 0.32, 0.018)
  for (const x of [-0.534, 0.534])
    box(oak, x, 0.745, 3.384, 0.042, 0.702, 0.032)
  for (const y of [0.408, 1.079]) box(oak, 0, y, 3.383, 1.113, 0.042, 0.035)
  box(0xb49458, -0.485, 1.054, 3.376, 0.064, 0.25, 0.026)
  box(0xb49458, -0.426, 1.067, 3.33, 0.18, 0.037, 0.063)
  label('C.I.D.    /    EXIT', 0, 1.673, 3.372, 0.907, 0.163, pi)
  // Miller's desk
  box(trim, -0.27, 0.448, -2.382, 1.49, 0.495, 0.037)
  for (const x of [-1.131, 0.588]) {
    for (const dx of [-0.08, 0.08]) {
      for (let row = 0; row < 3; row++)
        box(0xb19362, x + dx, 0.176 + row * 0.21, -1.521, 0.029, 0.047, 0.047)
    }
    cyl(0x948564, x, 0.661, -1.526, 0.017, 0.022, 0.017, pi / 2)
    box(black, x, 0.66, -1.512, 0.005, 0.014, 0.005)
  }
  // Desk blotter and brass corner protectors.
  box(0x263e37, -0.35, 0.788, -1.848, 0.953, 0.006, 0.65)
  for (const x of [-0.788, 0.088])
    box(0x997746, x, 0.793, -1.536, 0.064, 0.005, 0.015)
  for (const z of [-1.552, -2.415])
    box(0xb18752, -0.27, 0.745, z, 2.365, 0.008, 0.014)
  box(0x261f19, -0.27, 0.743, -1.51, 2.356, 0.012, 0.012)
  for (let i = 0; i < 8; i++)
    box(0x443f37, -0.603 + i * 0.023, 0.888, -1.827, 0.009, 0.053, 0.008)
  box(0xbbaf92, -0.251, 0.862, -1.824, 0.063, 0.014, 0.01)
  box(0x6d674e, -0.251, 0.862, -1.818, 0.037, 0.007, 0.004)
  box(oak, -0.27, 0.75, -1.98, 2.37, 0.074, 0.942, 0, 0.014)
  box(trim, -0.27, 0.698, -1.98, 2.35, 0.044, 0.931)
  for (const x of [-1.131, 0.588]) {
    box(trim, x, 0.356, -1.98, 0.55, 0.68, 0.83)
    for (let i = 0; i < 3; i++) {
      box(timber(0xc5c3c0), x, 0.151 + i * 0.21, -1.55, 0.539, 0.197, 0.037)
      box(black, x, 0.176 + i * 0.21, -1.52, 0.188, 0.032, 0.043)
    }
    shadow(x, 0, -1.98, 1.35, 1.59)
  }
  // Rounded ABS CRT case, deep bezel, vent ribs, keyboard with separate keycaps
  const sand = 0xc8bda1
  box(0x776f61, -0.33, 0.815, -2.06, 0.52, 0.055, 0.4, 0, 0.014)
  box(sand, -0.33, 0.885, -2.07, 0.62, 0.11, 0.48, 0, 0.016)
  box(black, -0.184, 0.905, -1.827, 0.194, 0.012, 0.01)
  box(0x73ab49, -0.075, 0.889, -1.822, 0.016, 0.012, 0.009)
  box(0xb1a58b, -0.33, 1.15, -2.18, 0.463, 0.392, 0.43, 0, 0.042)
  box(sand, -0.33, 1.168, -1.978, 0.556, 0.461, 0.228, 0, 0.031)
  box(0x685e4c, -0.33, 1.188, -1.866, 0.482, 0.355, 0.045, 0, 0.019)
  box(0x0d1712, -0.33, 1.188, -1.846, 0.449, 0.33, 0.025, 0, 0.017)
  for (let i = 0; i < 14; i++)
    box(metal, -0.525 + i * 0.03, 1.399, -2.007, 0.009, 0.003, 0.084)
  for (let i = 0; i < 3; i++)
    cyl(0x7b705f, -0.196 + i * 0.033, 0.99, -1.856, 0.012, 0.025, 0.012, pi / 2)
  label('VIC  •  04', -0.507, 0.988, -1.862, 0.106, 0.025, 0, '#403e36')
  let lastSize = done.size
  function screen(c: CanvasRenderingContext2D) {
    c.shadowBlur = 0
    const glass = c.createRadialGradient(288, 198, 60, 288, 198, 357)
    glass.addColorStop(0, '#0c291e')
    glass.addColorStop(1, '#020e0a')
    c.fillStyle = glass
    c.fillRect(0, 0, 576, 400)
    const reflection = c.createLinearGradient(0, 0, 50, 225)
    reflection.addColorStop(0, '#cbe4dd35')
    reflection.addColorStop(0.37, '#cbe4dd0e')
    reflection.addColorStop(1, '#cbe4dd00')
    c.fillStyle = reflection
    c.fillRect(0, 0, 576, 400)
    c.shadowColor = '#45ffa4'
    c.shadowBlur = 6
    c.fillStyle = '#8fffba'
    ;[
      'VIC POL     //    ST KILDA  04',
      '─────────────────────────────',
      '   L E A P     26 FEB 94',
      '',
      ...checks.map(
        (id, i) =>
          '0' +
          (i + 1) +
          '  ' +
          (eligible(done, id) ? names[id].toUpperCase() : '--') +
          (done.has(id) ? '  FILED' : ''),
      ),
      '',
      'READY  ▌',
    ].forEach((t, i) => {
      c.font = i === 2 ? 'bold 29px monospace' : '24px monospace'
      c.fillText(t, 30, 51 + 39 * i)
    })
    for (let i = 0; i < 400; i += 4) {
      c.fillStyle = '#00130745'
      c.fillRect(0, i, 576, 1)
    }
  }
  const crt = paint(576, 400, screen)
  // Bow the glass only, keeping the phosphor text UVs and live updates.
  const face = new T.PlaneGeometry(0.425, 0.303, 18, 14)
  const vertices = face.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const u = vertices.getX(i) / 0.2125,
      v = vertices.getY(i) / 0.1515
    vertices.setZ(i, 0.013 * (1 - u * u) * (1 - v * v))
  }
  const display = new T.Mesh(face, new T.MeshBasicMaterial({ map: crt }))
  display.position.set(-0.33, 1.188, -1.832)
  s.add(display)
  box(sand, -0.33, 0.807, -1.651, 0.627, 0.03, 0.19, 0, 0.008)
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 18; i++) {
      if (j === 4 && i > 3 && i < 11) continue
      box(
        i > 13 ? 0x918a79 : 0xd6cfbb,
        -0.617 + i * 0.0335,
        0.832,
        -1.716 + j * 0.033,
        0.029,
        0.022,
        0.027,
      )
    }
  box(white, -0.38, 0.832, -1.58, 0.217, 0.021, 0.027)
  // Numbered keys printed on the actual keyboard plane
  const legends = paint(1024, 290, (c) => {
    c.font = 'bold 21px monospace'
    c.textAlign = 'center'
    c.fillStyle = '#423830'
    ;[
      ' 1234567890-= 789/',
      ' QWERTYUIOP[] 456*',
      ' ASDFGHJKL;   123+',
      ' ZXCVBNM,./   0 .-',
      '              ENT ',
    ].forEach((row, j) => {
      for (let i = 0; i < 18; i++)
        c.fillText(row[i] ?? '', 28 + 57 * i, 37 + j * 58)
    })
  })
  const keys = image(legends, -0.332, 0.845, -1.65, 0.603, 0.165, 0, -pi / 2)
  keys.material.alphaTest = 0.4
  wire(
    black,
    0.005,
    [-0.56, 0.805, -1.745],
    [-0.689, 0.803, -1.82],
    [-0.665, 0.809, -2.114],
    [-0.608, 0.82, -2.18],
  )
  // Coiled lead and push-button handset
  box(0x333831, 0.438, 0.846, -1.84, 0.27, 0.113, 0.265, 0, 0.019)
  for (let i = 0; i < 12; i++)
    box(
      0xa49f8b,
      0.426 + (i % 3) * 0.036,
      0.91,
      -1.905 + Math.floor(i / 3) * 0.039,
      0.028,
      0.02,
      0.028,
    )
  box(black, 0.356, 0.948, -1.84, 0.068, 0.049, 0.281, 0, 0.019)
  for (const a of [-1, 1])
    cyl(black, 0.356, 0.922, -1.84 + a * 0.103, 0.047, 0.065)
  const keypad = paint(288, 416, (c) => {
    c.fillStyle = '#292823'
    c.textAlign = 'center'
    c.font = 'bold 50px Arial'
    Array.from('123456789*0#').forEach((char, i) =>
      c.fillText(char, 48 + 96 * (i % 3), 69 + 104 * Math.floor(i / 3)),
    )
  })
  image(
    keypad,
    0.462,
    0.921,
    -1.8465,
    0.108,
    0.156,
    0,
    -pi / 2,
  ).material.alphaTest = 0.35
  const coil = []
  for (let i = 0; i <= 120; i++) {
    const t = i / 120,
      theta = t * pi * 28
    coil.push(
      new T.Vector3(
        0.334 - 0.114 * Math.sin(t * pi * 0.83) + 0.012 * Math.cos(theta),
        0.807 + 0.011 * Math.sin(theta) + 0.116 * (1 - t) ** 8,
        -1.699 + 0.123 * Math.sin(t * pi * 1.24),
      ),
    )
  }
  solid(
    new T.TubeGeometry(new T.CatmullRomCurve3(coil), 124, 0.004, 5),
    black,
    0,
    0,
    0,
  )
  for (let i = 0; i < 3; i++) {
    const y = 0.811 + i * 0.092
    box(metal, 0.536, y, -2.224, 0.461, 0.016, 0.342)
    for (const dx of [-0.226, 0.226])
      box(black, 0.536 + dx, y + 0.037, -2.224, 0.009, 0.082, 0.334)
    box(black, 0.536, y + 0.034, -2.39, 0.452, 0.08, 0.009)
  }
  for (let i = 0; i < 30; i++)
    box(
      i % 8 ? paper : 0xbc9153,
      0.536 + rand() * 0.008,
      0.824 + Math.floor(i / 10) * 0.092 + (i % 10) * 0.005,
      -2.226 + rand() * 0.021,
      0.4,
      0.005,
      0.274,
      (i % 10) * 0.004,
    )
  image(photo, -0.926, 0.805, -1.718, 0.215, 0.215, 0.09, -pi / 2)
  cyl(metal, -0.88, 0.864, -2.12, 0.055, 0.154)
  for (let i = 0; i < 7; i++)
    cyl(
      i % 2 ? black : 0xa43413,
      -0.92 + i * 0.012,
      0.962 + rand() * 0.036,
      -2.11,
      0.006,
      0.164,
    )
  cyl(black, -1.18, 0.81, -2.17, 0.125, 0.042)
  wire(
    black,
    0.014,
    [-1.18, 0.81, -2.17],
    [-1.26, 1.22, -2.2],
    [-1.14, 1.398, -2.11],
    [-1.08, 1.371, -1.956],
  )
  cyl(0x1f493c, -1.08, 1.31, -1.956, 0.146, 0.134, 0.046)
  cyl(0xffeeb9, -1.08, 1.238, -1.956, 0.139, 0.009)
  shadow(-0.33, 0.788, -2, 1.263, 1.06)
  shadow(0.43, 0.788, -1.85, 0.69, 0.622)
  image(
    form('OCCURRENCE', '26 FEB 94    /    DUTY COPY'),
    0.538,
    1.058,
    -2.226,
    0.329,
    0.264,
    0.052,
    -pi / 2,
  )
  box(0xc59856, -1.205, 0.796, -1.739, 0.358, 0.011, 0.3, -0.13)
  image(
    form('BECKHAM', 'CRYSTAL    /    ROOM 1A'),
    -1.18,
    0.803,
    -1.751,
    0.219,
    0.277,
    -0.13,
    -pi / 2,
  )
  for (const [x, z, w, d] of [
    [-0.33, -1.66, 1.08, 0.43],
    [-1.18, -2.17, 0.53, 0.52],
    [-0.88, -2.12, 0.28, 0.28],
    [0.54, -2.22, 0.88, 0.64],
  ]) {
    shadow(x, 0.789, z, w, d)
  }
  for (let i = 0; i < 5; i++) {
    const x = -3.84 + 0.42 * i
    box(timber(0xbba898), x, 0.409, -2.925, 0.403, 0.744, 0.028)
    box(metal, x, 0.507, -2.9, 0.16, 0.026, 0.038)
  }
  // Bullpen storage behind Joey
  box(oak, -2.95, 0.403, -3.196, 2.1, 0.815, 0.519)
  for (let i = 0; i < 21; i++) {
    const h = 0.28 + 0.059 * rand(),
      x = -3.875 + i * 0.07
    box(
      [0x283638, 0x533534, 0xb3966d, 0x344945][i % 4],
      x,
      0.824 + h / 2,
      -3.19,
      0.065,
      h,
      0.31,
    )
    box(white, x, 0.984, -3.03, 0.041, 0.11, 0.003)
  }
  // Wall clock and staff notices.
  box(
    { surface: 'cork', tint: 0xe1c7b6 },
    4.784,
    1.46,
    -1.58,
    0.029,
    0.818,
    1.186,
  )
  const clock = paint(256, 256, (c) => {
    c.translate(128, 128)
    c.fillStyle = '#282622'
    c.beginPath()
    c.arc(0, 0, 128, 0, 2 * pi)
    c.fill()
    c.fillStyle = '#e5dfca'
    c.beginPath()
    c.arc(0, 0, 116, 0, 2 * pi)
    c.fill()
    c.fillStyle = '#201e18'
    c.font = 'bold 24px Arial'
    c.textAlign = 'center'
    for (let i = 0; i < 12; i++) {
      c.fillText(
        String(i || 12),
        92 * Math.sin((pi * i) / 6),
        -92 * Math.cos((pi * i) / 6) + 8,
      )
    }
    c.rotate(2.24)
    c.fillRect(-5, -65, 10, 75)
    c.rotate(1.02)
    c.fillRect(-3, -85, 6, 88)
  })
  image(clock, 4.755, 2.18, -1.76, 0.48, 0.48, -pi / 2).material.alphaTest = 0.4
  image(
    form('BULLETIN', 'ROSTER   /   26 FEB'),
    4.752,
    1.46,
    -1.84,
    0.466,
    0.614,
    -pi / 2,
  )
  image(
    form('MESSAGES', 'AFTER HOURS', [
      'Date',
      'Time',
      'Caller',
      'Telephone',
      'Message',
    ]),
    4.752,
    1.456,
    -1.324,
    0.421,
    0.55,
    -pi / 2,
  )
  batch.install(s)
  const visitor = guest.scene,
    man = joey.scene
  const witnessContact = new T.Mesh(
    mergeGeometries([
      patch(3.43, 0.005, 2.765, 0.88, 0.62),
      patch(3.18, 0.778, 2.407, 0.16, 0.18),
      patch(3.69, 0.778, 2.41, 0.16, 0.18),
    ]),
    mask,
  )
  shadow(-2.41, 0.002, -1.48, 1.38, 0.93)
  for (const dx of [-0.155, 0.155])
    shadow(-2.37 + dx, 0.004, -1.43 - dx * 0.75, 0.42, 0.44)
  shadow(-0.27, 0.001, -1.96, 3.75, 2.37)
  shadow(-2.95, 0.001, -3.15, 3.1, 1.46)
  shadow(3.82, 0.778, 2.21, 0.591, 0.436)
  shadow(-4.375, 1.023, -0.181, 0.403, 0.351)
  shadow(-4.374, 1.023, 1.17, 0.293, 0.402)
  shadow(-0.32, 0.792, -1.66, 0.875, 0.357)
  shadow(-0.33, 0.792, -2.048, 1.1, 0.883)
  s.add(
    visitor,
    man,
    witnessContact,
    new T.Mesh(mergeGeometries(shadows), mask),
  )
  man.position.set(-2.41, 0, -1.48)
  man.rotation.y = pi + 0.66
  visitor.position.set(3.43, 0, 2.765)
  visitor.rotation.y = -0.047
  const idle = stance(man, false, true)
  const look = focus(man)
  const person = stance(visitor, true)
  const handle = new T.Mesh(
    new T.TorusGeometry(0.033, 0.008, 7, 14),
    new T.MeshLambertMaterial({ color: paper }),
  )
  handle.position.set(0.163, 0.86, -1.717)
  s.add(handle)
  const cup = new T.Mesh(
    new T.CylinderGeometry(0.052, 0.044, 0.122, 24),
    new T.MeshLambertMaterial({ color: paper }),
  )
  cup.position.set(0.105, 0.855, -1.717)
  s.add(cup)
  const tea = new T.Mesh(
    new T.CircleGeometry(0.046, 24),
    new T.MeshBasicMaterial({ color: 0x351b10 }),
  )
  tea.rotation.x = -pi / 2
  tea.position.set(0.105, 0.917, -1.717)
  s.add(tea)
  cullCast(s)
  return {
    scene: s,
    update(x: number, z: number, moving: boolean) {
      if (lastSize !== done.size) {
        screen(crt.image.getContext('2d')!)
        crt.needsUpdate = true
        lastSize = done.size
      }
      handle.visible = cup.visible = tea.visible = done.has('coffee')
      witnessContact.visible =
        copy.visible =
        page.visible =
        visitor.visible =
          done.has('identified')
      const t = performance.now() * 0.001
      idle(x, z, t)
      look?.(x, 1.57, z, moving ? blink(t) : 0)
      if (visitor.visible) person(x, z, t, moving)
    },
  }
}
