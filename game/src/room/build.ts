import { cullCast } from '../castBounds.ts'
import { swatch } from './interiors.ts'
import { sedan } from './car.ts'
import { buildChapter, cast, lettering, type Layer } from './chapter.ts'
import type { Position } from './layout.ts'
import { verandah } from './verandah.ts'
import { crystalModel } from './crystalModel.ts'
import { placeCrystal, compressQuilt } from './crystal.ts'
import {
  Color,
  Matrix4,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  LatheGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  RepeatWrapping,
  Scene,
  Texture,
  type WebGLRenderer,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { captureSun, vertexShader, fragmentShader } from './lighting.ts'
import { loadActors } from './actors.ts'

const files = {
  interiors: '/chapter/interiors.webp',
  hedge: '/chapter/hedge.webp',
  lodge: '/art/lodge.webp',
  officers: '/chapter/constables.webp',
  marble: '/chapter/marble-step.webp',
  diary: '/chapter/diary-page.webp',
  parlour: '/chapter/05-the-parlour.webp',
  signs: '',
  yard: '/room/yard.webp',
  detail: '/room/crystal-detail.jpg',
  figure: '/room/crystal-sheet.webp',
  art: '/art/room.webp',
  photo: '/art/photo-in-frame.jpg',
  note: '/art/note.jpg',
  paper: '/room/wallpaper-floral.jpg',
  floor: '/room/floorboards-oak.jpg',
  cream: '/room/render-cream.jpg',
  timber: '/room/timber-dark.jpg',
  rose: '/room/bedspread-rose.jpg',
  rug: '/chapter/weave.webp',
  domestic: '/chapter/domestic.webp',
  magazine: '/room/magazines.jpg',
  street: '/room/grey-street.webp',
  outside: '/chapter/verandah-print.webp',
  weathering: '/chapter/weathering.webp',
}
type Sheet = keyof typeof files
type Tint = [number, number, number]
export type Surface = [Sheet, number, Tint?, number?, number?]
const oak: Surface = ['timber', 4, [1.68, 1.47, 1.22]]
const black: Surface = ['timber', 4, [0.56, 0.51, 0.54]]
const gold: Surface = ['cream', 6, [0.74, 0.49, 0.25]]
const white: Surface = ['interiors', 2, [1.16, 1.13, 1.08]]
const iron: Surface = ['timber', 6, [0.68, 0.61, 0.6]]
const paper: Surface = ['paper', 1, [1.03, 0.89, 0.78]]
const fabric: Surface = ['rose', 5, [1.28, 1.17, 1.12], 2.25, 3.8]
const pi = Math.PI

// Texture coordinates in the approved art. The drawers, trim, atomiser and
// curtains are independently mapped parts with their own positions and depth.
type Patch = [number, number, number, number, number?, number?]
function crop(g: BufferGeometry, [x, y, w, h, skew = 0, slope = 0]: Patch) {
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i),
      v = 1 - uv.getY(i)
    uv.setXY(
      i,
      (x + u * w + v * skew) / 1672,
      1 - (y + v * h + u * slope) / 941,
    )
  }
  return g
}

export async function createSet(renderer: WebGLRenderer) {
  const scene = new Scene()
  scene.background = new Color(0xadc2d0)
  // Match the title and evidence images' same-origin requests so the
  // browser can reuse those downloads for 3D while the score loads.
  async function fill(map: Texture, src: string) {
    const image = new Image()
    image.src = src
    await image.decode()
    map.image = image
    map.needsUpdate = true
  }
  // Start these as Miller leaves Grey Street, well before the bedroom and yard.
  const later = new Set<Sheet>(['yard', 'diary', 'rose', 'magazine', 'photo', 'note'])
  const retry = new Set<Sheet>()
  const sheets = new Map<Sheet, Texture>()
  // The posed mesh carries its own atlas, jewellery, evidence and contact shading.
  // Only request the two portrait sheets and vertex bake on the fallback path.
  const [crystal, actors] = await Promise.all([
    crystalModel().catch((error) => {
      console.warn('Using original Room 1A model', error)
      return null
    }),
    loadActors(scene),
    Promise.all(
      (Object.keys(files) as Sheet[]).map(async (key) => {
        if (key === 'detail' || key === 'figure') return
        const t = key === 'signs' ? lettering() : new Texture()
        if (key !== 'signs' && !later.has(key)) await fill(t, files[key])
        t.wrapS = t.wrapT = RepeatWrapping
        t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
        sheets.set(key, t)
      }),
    ),
  ])
  // Keep the ground-floor fittings out of the bedroom draw list. They are
  // fully occluded by the landing slab and the stairwell walls.
  let downstairs: Layer = false
  const centre = new Vector3()
  const batches = new Map<
    string,
    { surface: Surface; parts: BufferGeometry[]; downstairs: Layer }
  >()
  function add(
    g: BufferGeometry,
    [key, kind, tint = [1, 1, 1], repeatX = 1, repeatY = 1]: Surface,
    x: number,
    y: number,
    z: number,
    yaw = 0,
  ) {
    if (key === 'interiors' && kind === 2) swatch(g, 'paint')
    g.rotateY(yaw)
    g.translate(x, y, z)
    const uv = g.getAttribute('uv')
    const colors = []
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * repeatX, uv.getY(i) * repeatY)
      colors.push(...tint)
    }
    g.setAttribute('tone', new Float32BufferAttribute(colors, 3))
    let id = key + kind + (downstairs ? '/' + downstairs : '')
    // The rail wraps round two sides of the building. Give its ironwork
    // room-sized bounds so Three can reject bays outside the camera view.
    if (kind === 15 && key === 'timber') {
      g.computeBoundingBox()
      g.boundingBox!.getCenter(centre)
      id += centre.z > 5.13
        ? '/side/' + Math.floor(centre.x / 4)
        : '/front/' + Math.floor(centre.z / 4)
    }
    if (!batches.has(id))
      batches.set(id, { surface: [key, kind], parts: [], downstairs })
    batches.get(id)?.parts.push(g)
  }
  function block(
    s: Surface,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
  ) {
    add(new BoxGeometry(w, h, d), s, x, y, z, yaw)
  }
  function panel(
    s: Surface,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw = 0,
    patch?: Patch,
  ) {
    const g = new PlaneGeometry(w, h)
    add(patch ? crop(g, patch) : g, s, x, y, z, yaw)
  }
  function round(
    s: Surface,
    x: number,
    y: number,
    z: number,
    r: number,
    h = r,
    d = r,
  ) {
    add(new SphereGeometry(1, 18, 12).scale(r, h, d), s, x, y, z)
  }
  function pole(
    s: Surface,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    rBottom = r,
  ) {
    add(new CylinderGeometry(r, rBottom, h, 16), s, x, y, z)
  }
  function rod(s: Surface, a: number[], b: number[], r: number) {
    const from = new Vector3(...a),
      to = new Vector3(...b),
      mid = from.clone().lerp(to, 0.5)
    const geo = new CylinderGeometry(r, r, from.distanceTo(to), 12)
    geo.rotateX(pi / 2)
    geo.lookAt(to.sub(from))
    add(geo, s, mid.x, mid.y, mid.z)
  }
  function turned(
    s: Surface,
    x: number,
    y: number,
    z: number,
    profile: number[][],
  ) {
    add(
      new LatheGeometry(
        profile.map(([r, h]) => new Vector2(r, h)),
        20,
      ),
      s,
      x,
      y,
      z,
    )
  }
  function grid(
    s: Surface,
    cols: number,
    rows: number,
    point: (u: number, v: number) => [number, number, number],
    patch?: Patch,
  ) {
    const g = new PlaneGeometry(1, 1, cols, rows),
      uv = g.getAttribute('uv')
    const pos = g.getAttribute('position')
    for (let i = 0; i < pos.count; i++)
      pos.setXYZ(i, ...point(uv.getX(i), 1 - uv.getY(i)))
    g.computeVertexNormals()
    add(patch ? crop(g, patch) : g, s, 0, 0, 0)
  }

  // Shell. North wall wraps around an actual open hall doorway.
  const floor: Surface = ['floor', 3, [0.86, 0.78, 0.65], 2.05, 2.8]
  add(
    new PlaneGeometry(5.08, 4.28).rotateX(-pi / 2).rotateY(pi / 2),
    floor,
    -0.175,
    0,
    2.52,
  )
  add(
    new PlaneGeometry(4.28, 5.08).rotateX(pi / 2),
    ['cream', 2, [0.84, 0.78, 0.69], 2, 2],
    -0.175,
    3.18,
    2.52,
  )
  function wall(
    x: number,
    z: number,
    w: number,
    yaw: number,
    low = 0,
    high = 3.18,
  ) {
    panel(
      ['paper', 1, paper[2], w / 1.51, (high - low) / 1.51],
      x,
      (high + low) / 2,
      z,
      w,
      high - low,
      yaw,
    )
  }
  wall(-2.08, 0, 0.44, 0)
  wall(0.495, 0, 2.91, 0)
  wall(-1.41, 0, 0.91, 0, 2.16)
  wall(-2.3, 2.525, 5.05, pi / 2)
  wall(-0.175, 5.05, 4.25, pi)
  wall(1.95, 0.22, 0.44, -pi / 2)
  wall(1.95, 3.785, 2.53, -pi / 2)
  wall(1.95, 1.48, 2.08, -pi / 2, 2.73)
  function trim(x: number, z: number, w: number, angle: number, base = true) {
    const details = [
      [3.135, 0.09, 0.08],
      [3.065, 0.069, 0.055],
      [3.018, 0.022, 0.078],
      [2.99, 0.032, 0.035],
    ]
    if (base)
      details.push(
        [0.094, 0.188, 0.044],
        [0.197, 0.022, 0.061],
        [0.216, 0.016, 0.035],
        [0.02, 0.04, 0.058],
      )
    for (const [y, h, d] of details) block(white, x, y, z, w, h, d * 2, angle)
  }
  trim(0.495, 0, 2.91, 0)
  trim(-2.08, 0, 0.44, 0)
  trim(-1.41, 0, 0.9, 0, false)
  trim(-0.175, 5.05, 4.25, 0)
  trim(-2.3, 2.525, 5.05, pi / 2)
  trim(1.95, 0.22, 0.44, pi / 2)
  trim(1.95, 1.48, 2.08, pi / 2, false)
  trim(1.95, 3.785, 2.53, pi / 2)
  for (const [x, z, w, a] of [
    [0.495, 0, 2.91, 0],
    [-2.08, 0, 0.44, 0],
    [-0.175, 5.05, 4.25, 0],
    [-2.3, 2.525, 5.05, pi / 2],
    [1.95, 0.22, 0.44, pi / 2],
    [1.95, 3.785, 2.53, pi / 2],
  ]) {
    block(white, x, 1.985, z, w, 0.059, 0.066, a)
    block(white, x, 2.016, z, w, 0.013, 0.097, a)
    block(['cream', 2, [0.46, 0.36, 0.24]], x, 1.95, z, w, 0.012, 0.045, a)
  }
  // Deep architraves and the hall beyond.
  for (const x of [-1.888, -0.933]) {
    block(white, x, 1.096, 0, 0.115, 2.192, 0.185)
    for (const offset of [-0.042, -0.027, 0.032, 0.05])
      block(white, x + offset, 1.096, 0.096, 0.011, 2.192, 0.018)
  }
  block(white, -1.41, 2.18, 0.015, 1.077, 0.12, 0.16)
  block(white, -1.41, 2.234, 0.02, 1.14, 0.037, 0.208)
  const leaf: Surface = ['interiors', 2, [0.97, 0.88, 0.76]]
  block(leaf, -1.83, 1.063, 0.49, 0.056, 2.1, 0.86)
  for (const z of [0.3, 0.686])
    for (const y of [0.55, 1.56]) {
      block(white, -1.794, y, z, 0.024, 0.88, 0.335)
      block(leaf, -1.78, y, z, 0.013, 0.842, 0.3)
    }
  block(black, -1.792, 1, 0.837, 0.026, 0.192, 0.065)
  rod(gold, [-1.8, 1, 0.837], [-1.715, 1, 0.837], 0.015)
  round(gold, -1.71, 1, 0.837, 0.035)
  // Chest. Each applied face is a separate mesh surface on solid joinery.
  const varnish: Surface = ['art', 7, [1.02, 0.97, 0.92]]
  block(oak, 0.51, 0.531, 0.353, 1.491, 0.752, 0.556)
  block(black, 0.51, 0.524, 0.633, 1.369, 0.74, 0.012)
  block(oak, 0.51, 0.918, 0.363, 1.53, 0.06, 0.595)
  block(oak, 0.51, 0.957, 0.369, 1.56, 0.034, 0.628)
  block(gold, 0.51, 0.932, 0.669, 1.53, 0.005, 0.007)
  block(oak, 0.51, 0.155, 0.364, 1.51, 0.051, 0.59)
  panel(
    varnish,
    0.51,
    0.957,
    0.684,
    1.56,
    0.033,
    0,
    [786, 524, 627, 11, 0, -24],
  )
  for (const x of [-0.191, 1.211]) {
    for (const z of [0.145, 0.594])
      turned(oak, x, 0, z, [
        [0.025, 0],
        [0.042, 0.008],
        [0.036, 0.019],
        [0.056, 0.06],
        [0.056, 0.086],
        [0.04, 0.103],
        [0.05, 0.14],
      ])
    block(oak, x, 0.515, 0.634, 0.079, 0.742, 0.053)
    turned(oak, x, 0.17, 0.645, [
      [0.046, 0],
      [0.052, 0.036],
      [0.041, 0.073],
      [0.04, 0.63],
      [0.052, 0.644],
      [0.04, 0.673],
      [0.05, 0.727],
    ])
  }
  for (let j = 0; j < 3; j++) {
    const y = 0.772 - j * 0.234
    block(oak, 0.51, y, 0.648, 1.31, 0.226, 0.033)
    panel(varnish, 0.51, y, 0.666, 1.304, 0.223, 0, [
      827,
      549 + 94 * j,
      546,
      87,
      0,
      -21,
    ])
    for (const x of [0.135, 0.898]) {
      round(black, x, y, 0.669, 0.044, 0.044, 0.008)
      rod(oak, [x, y, 0.669], [x, y, 0.709], 0.018)
      round(['timber', 6, [0.78, 0.65, 0.58]], x, y, 0.719, 0.037, 0.037, 0.032)
      round(['timber', 6, [0.75, 0.6, 0.46]], x, y, 0.746, 0.018, 0.018, 0.01)
    }
  }
  // Atomiser. The textured front sits just proud of the amber bottle.
  turned(gold, -0.096, 0.976, 0.44, [
    [0.043, 0],
    [0.05, 0.015],
    [0.05, 0.168],
    [0.028, 0.188],
    [0.026, 0.238],
    [0.014, 0.246],
    [0.014, 0.279],
    [0, 0.28],
  ])
  panel(['art', 8], -0.096, 1.08, 0.491, 0.103, 0.208, 0, [781, 391, 43, 90])
  rod(gold, [-0.095, 1.232, 0.44], [-0.158, 1.215, 0.44], 0.006)
  round(['rug', 5, [1.8, 1.47, 1]], -0.18, 1.19, 0.44, 0.056, 0.044, 0.045)
  // Desk photograph is inclined slightly back on its stand.
  const px = 0.3,
    py = 1.196,
    pz = 0.392
  function mount(
    s: Surface,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    add(
      new BoxGeometry(w, h, d).rotateX(-0.125),
      s,
      px + x,
      py + y + 0.124 * z,
      pz + z - 0.125 * y,
    )
  }
  mount(black, 0, 0, -0.019, 0.514, 0.429, 0.028)
  add(
    new PlaneGeometry(0.487, 0.39).rotateX(-0.125),
    ['photo', 7, [1.12, 1.09, 1.06]],
    px,
    py,
    pz,
  )
  for (const t of [-1, 1]) {
    mount(gold, 0.249 * t, 0, 0.004, 0.019, 0.436, 0.03)
    mount(gold, 0, 0.207 * t, 0.004, 0.507, 0.021, 0.03)
    mount(iron, 0, 0.196 * t, 0.009, 0.485, 0.003, 0.019)
  }
  add(new BoxGeometry(0.102, 0.293, 0.012).rotateX(0.58), oak, px, 1.101, 0.282)
  for (let i = 0; i < 4; i++) {
    const a = -0.156 + i * 0.103
    block(white, 1.01, 0.98 + i * 0.014, 0.275, 0.35, 0.013, 0.355, a)
    add(
      new PlaneGeometry(0.349, 0.354).rotateX(-pi / 2),
      ['magazine', 7],
      1.01,
      0.987 + i * 0.014,
      0.275,
      a,
    )
  }
  add(
    new PlaneGeometry(0.194, 0.191).rotateX(-pi / 2),
    ['note', 7, [1.12, 1.11, 1.05]],
    0.77,
    0.978,
    0.532,
    -0.18,
  )
  // The two leaves open outwards, clear of the walking line.
  const enamel: Surface = ['cream', 2, [0.89, 0.81, 0.64], 1.2, 2.4]
  const glazing: Surface = ['cream', 11]
  for (const z of [0.435, 2.525]) {
    block(enamel, 1.97, 1.373, z, 0.232, 2.746, 0.116)
    for (const offset of [-0.048, -0.029, 0.027, 0.05])
      block(white, 1.843, 1.373, z + offset, 0.022, 2.746, 0.013)
    block(white, 1.947, 0.13, z, 0.25, 0.26, 0.143)
  }
  block(oak, 1.981, 0.019, 1.48, 0.29, 0.038, 1.99)
  block(gold, 1.875, 0.041, 1.48, 0.028, 0.006, 1.99)
  block(white, 1.937, 2.752, 1.48, 0.187, 0.103, 2.24)
  block(white, 1.943, 2.366, 1.48, 0.171, 0.082, 2.02)
  block(enamel, 1.879, 2.395, 1.48, 0.069, 0.022, 2.02)
  for (const z of [0.99, 1.48, 1.97])
    block(white, 1.971, 2.555, z, 0.042, 0.299, 0.026)
  panel(glazing, 1.97, 2.555, 1.48, 1.98, 0.294, -pi / 2)
  for (const side of [1, -1]) {
    const angle = side * 1.34
    const hinge = 1.48 - side * 0.987
    function at(u: number, y: number, depth = 0): [number, number, number] {
      return [
        2.012 + side * u * Math.sin(angle) - depth * Math.cos(angle),
        y,
        hinge + side * u * Math.cos(angle) + depth * Math.sin(angle),
      ]
    }
    function piece(
      s: Surface,
      u: number,
      y: number,
      w: number,
      h: number,
      d: number,
      depth = 0,
    ) {
      block(s, ...at(u, y, depth), d, h, w, angle)
    }
    // Stiles, kick rail, two fielded lower panels and six lights.
    for (const u of [0.052, 0.932]) piece(enamel, u, 1.184, 0.104, 2.272, 0.058)
    for (const [y, h] of [
      [0.129, 0.162],
      [0.683, 0.114],
      [2.271, 0.098],
    ])
      piece(enamel, 0.492, y, 0.78, h, 0.058)
    piece(enamel, 0.492, 0.418, 0.78, 0.416, 0.024)
    piece(white, 0.492, 0.418, 0.045, 0.416, 0.055)
    for (const u of [0.286, 0.698]) {
      piece(white, u, 0.418, 0.32, 0.364, 0.049)
      piece(enamel, u, 0.418, 0.286, 0.329, 0.062)
    }
    for (const u of [0.109, 0.492, 0.875])
      piece(white, u, 1.481, 0.026, 1.482, 0.044)
    for (const y of [0.75, 1.229, 1.722, 2.211])
      piece(white, 0.492, y, 0.78, 0.027, 0.044)
    panel(glazing, ...at(0.492, 1.481), 0.777, 1.482, angle - pi / 2)
    for (const y of [0.285, 1.14, 2.08])
      pole(gold, ...at(0.014, y, -0.03), 0.009, 0.097)
    piece(black, 0.927, 1.041, 0.062, 0.225, 0.009, 0.034)
    piece(gold, 0.927, 1.041, 0.054, 0.213, 0.011, 0.04)
    round(black, ...at(0.927, 0.994, 0.048), 0.008, 0.014, 0.008)
    rod(gold, at(0.927, 1.079, 0.042), at(0.927, 1.079, 0.097), 0.014)
    round(gold, ...at(0.927, 1.079, 0.11), 0.035)
  }

  verandah({ add, block, pole, grid, rod, round })
  buildChapter({ add, block, pole, grid, rod, round }, (value) => {
    downstairs = value
  })
  for (let j = 0; j < 2; j++) {
    const origin = j === 0 ? 0.278 : 2.13
    grid(
      ['art', 9],
      64,
      21,
      (u, v) => [
        1.722 + 0.056 * Math.sin(u * 29 + v * 0.86) + 0.021 * Math.cos(u * 57),
        2.812 - 2.68 * v + 0.023 * Math.cos(u * 29) * v,
        origin + 0.5 * u + 0.032 * Math.sin(v * 6 + u),
      ],
      [1436, 8, 181, 534, 0, 18],
    )
  }
  rod(iron, [1.715, 2.837, 0.24], [1.715, 2.837, 2.78], 0.018)
  for (const z of [0.2, 2.82]) round(gold, 1.715, 2.837, z, 0.057)
  // A documented knitted throw, continuous over the mattress sides.
  const bx = 1.11
  block(black, bx, 0.39, 3.81, 1.35, 0.144, 2.07)
  block(white, bx, 0.542, 3.81, 1.335, 0.245, 2.025)
  for (const z of [2.708, 4.86]) {
    const height = z > 3 ? 1.39 : 0.986
    for (const x of [0.427, 1.793]) {
      pole(iron, x, height * 0.5, z, 0.033, height)
      for (const y of [0.09, 0.406, height - 0.108, height - 0.035])
        pole(gold, x, y, z, 0.044, 0.023)
      round(gold, x, height + 0.024, z, 0.062)
    }
    const arch = (t: number) => height - 0.095 - 0.138 * Math.sin(t * pi)
    for (let i = 0; i < 24; i++) {
      const u = i / 24,
        v = (i + 1) / 24
      rod(
        iron,
        [0.427 + 1.366 * u, arch(u), z],
        [0.427 + 1.366 * v, arch(v), z],
        0.018,
      )
    }
    rod(iron, [0.42, 0.441, z], [1.8, 0.441, z], 0.024)
    for (let i = 1; i <= 9; i++) {
      const t = i / 10,
        x = 0.427 + 1.366 * t,
        y = arch(t)
      pole(iron, x, (y + 0.448) / 2, z, 0.011, y - 0.448)
      round(gold, x, y - 0.059, z, 0.019, 0.04, 0.019)
    }
  }
  grid(fabric, 112, 92, (u, v) => {
    const a = (u - 0.5) * 2.365,
      side = Math.sign(a),
      fall = Math.max(0, Math.abs(a) - 0.625)
    const ripple =
      Math.sin(v * 45 + Math.sin(v * 17) + 0.5 * a) * 0.035 +
      Math.sin(v * 92 + 1.6 * a) * 0.016
    const fold =
      Math.sin(17 * a + 9 * v) +
      0.5 * Math.sin(33 * a - 16 * v) +
      0.33 * Math.sin(41 * v + 24 * a)
    const z = 2.777 + 2.018 * v + 0.017 * Math.cos(19 * a)
    const puff = 0.013 * Math.exp(-((v - 0.72) ** 2) / 0.004)
    return [
      bx +
        side *
          (Math.min(0.625, Math.abs(a)) +
            0.107 * (1 - Math.exp(-fall * 18)) +
            fall * ripple * 1.45),
      compressQuilt(
        bx + a,
        z,
        0.695 +
          0.006 * fold +
          0.011 * Math.exp(-((a / 0.49) ** 4)) +
          puff -
          fall * 0.91 +
          0.053 * (1 - Math.exp(-fall * 18)),
      ),
      z,
    ]
  })
  for (const x of [1.06]) {
    grid(['rose', 5, [1.55, 1.57, 1.51]], 68, 38, (u, v) => {
      const h = Math.pow(Math.max(0, Math.sin(pi * u) * Math.sin(pi * v)), 0.43)
      return [
        x + (u - 0.5) * 0.89,
        0.681 +
          h *
            (0.124 -
              0.067 *
                Math.exp(
                  -(
                    ((x + (u - 0.5) * 0.89 - 1.025) / 0.163) ** 2 +
                    ((v - 0.52) / 0.32) ** 2
                  ),
                )) +
          0.006 * Math.sin(u * 42) * Math.cos(v * 7) +
          v * 0.045,
        4.246 + 0.537 * v + 0.033 * Math.sin(pi * u),
      ]
    })
  }
  if (crystal) {
    sheets.set('detail', crystal.texture)
    // Bypass add(), which would replace the baked tone attribute with a flat tint.
    batches.set('crystal', {
      surface: ['detail', 13],
      parts: [crystal.geometry],
      downstairs: false,
    })
  } else {
    const [light] = await Promise.all([
      fetch('/room/crystal-light.bin')
        .then(async (r) => (r.ok ? new Uint8Array(await r.arrayBuffer()) : null))
        .catch(() => null),
      ...(['detail', 'figure'] as const).map(async (key) => {
        const texture = new Texture()
        await fill(texture, files[key])
        texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
        sheets.set(key, texture)
      }),
    ])
    let vertex = 0
    placeCrystal((geometry, surface, x, y, z) => {
      add(geometry, surface, x, y, z)
      const tint = geometry.getAttribute('tone')
      if (light)
        for (let i = 0; i < tint.count; i++) {
          const factor = (light[vertex++] ?? 255) / 255
          tint.setXYZ(
            i,
            tint.getX(i) * factor,
            tint.getY(i) * factor,
            tint.getZ(i) * factor,
          )
        }
    })
  }
  // A rag rug with bands and a worn border.
  add(
    new PlaneGeometry(1.338, 2.292).rotateX(-pi / 2),
    ['rug', 3, [1.45, 1.08, 0.92], 1.4, 2.6],
    -0.428,
    0.005,
    2.65,
  )
  for (const d of [-1, 1])
    for (const [width, off] of [
      [0.032, 0.032],
      [0.014, 0.077],
      [0.01, 0.112],
    ]) {
      const yarn: Surface = ['rug', 3, [2.56, 2.2, 1.56]]
      block(
        yarn,
        -0.428 + (0.669 - off) * d,
        0.007,
        2.65,
        width,
        0.003,
        2.292 - off * 2,
      )
      block(
        yarn,
        -0.428,
        0.007,
        2.65 + (1.146 - off) * d,
        1.338 - off * 2,
        0.003,
        width,
      )
    }
  // Bedside cabinet, worn wardrobe, wooden chair and a framed print.
  block(oak, 0.077, 0.392, 4.681, 0.496, 0.612, 0.526)
  block(oak, 0.077, 0.705, 4.681, 0.536, 0.04, 0.565)
  for (const y of [0.211, 0.405, 0.589]) {
    block(oak, 0.077, y, 4.407, 0.432, 0.16, 0.028)
    round(gold, 0.077, y, 4.38, 0.027)
  }
  turned(gold, 0.071, 0.725, 4.649, [
    [0.105, 0],
    [0.105, 0.02],
    [0.049, 0.04],
    [0.022, 0.22],
    [0.06, 0.26],
    [0.014, 0.314],
    [0.012, 0.49],
  ])
  pole(
    ['cream', 8, [1.48, 1.03, 0.6]],
    0.071,
    1.188,
    4.649,
    0.112,
    0.236,
    0.192,
  )
  block(black, -1.979, 0.06, 4.155, 0.58, 0.12, 1.355)
  block(black, 0.077, 0.046, 4.681, 0.46, 0.092, 0.5)
  block(oak, -1.979, 1.084, 4.155, 0.58, 2.058, 1.355)
  for (const z of [3.838, 4.474]) {
    block(black, -1.675, 1.13, z, 0.035, 1.832, 0.603)
    block(oak, -1.646, 1.13, z, 0.043, 1.81, 0.582)
    for (const y of [0.742, 1.597])
      block(
        ['timber', 4, [1.68, 1.43, 1.28]],
        -1.619,
        y,
        z,
        0.016,
        0.752,
        0.461,
      )
    round(gold, -1.582, 1.04, z < 4 ? 4.078 : 4.23, 0.033)
  }
  for (const [y, d] of [
    [0.142, 0.65],
    [2.13, 0.653],
    [2.18, 0.696],
  ])
    block(oak, -1.979, y, 4.155, d, 0.082, 1.44)
  block(oak, -1.91, 0.463, 2, 0.508, 0.061, 0.494)
  for (const z of [1.8, 2.2]) {
    for (const x of [-2.112, -1.708])
      pole(oak, x, 0.231, z, 0.023, 0.462, 0.015)
    pole(oak, -2.112, 0.733, z, 0.021, 0.54)
    round(oak, -2.112, 1.012, z, 0.028)
  }
  for (let i = -2; i <= 2; i++)
    pole(oak, -2.114, 0.697, 2 + i * 0.067, 0.01, 0.462)
  block(oak, -2.112, 0.935, 2, 0.036, 0.103, 0.409)
  block(oak, -2.25, 1.63, 2.14, 0.074, 0.579, 0.746)
  panel(['outside', 7], -2.21, 1.63, 2.14, 0.648, 0.491, pi / 2)

  const uniforms = {
    sunDepth: { value: null as Texture | null },
    sunMatrix: { value: new Matrix4() },
  }
  const outside = {
    sunDepth: { value: null as Texture | null },
    sunMatrix: { value: new Matrix4() },
  }
  const wind = { value: 0 }
  const nonCasters: Mesh[] = []
  const interior: Mesh[] = []
  const fittings = new Map<Mesh, Layer>()
  const areas = new Map<Mesh, number>()
  for (const {
    surface: [key, kind],
    parts,
    downstairs: groundOnly,
  } of batches.values()) {
    const posed = crystal && key === 'detail'
    const geo = posed ? crystal.geometry : mergeGeometries(parts)
    if (!posed) {
      for (const part of parts) part.dispose()
    }
    const mat = new ShaderMaterial({
      defines:
        kind === 29 || kind === 35
          ? { HEDGE: 1 }
          : kind === 9
            ? { CURTAIN: 1 }
            : {},
      uniforms: {
        wind,
        ...(kind === 15 ? outside : uniforms),
        surface: { value: sheets.get(key) },
        kind: { value: kind },
      },
      vertexShader,
      fragmentShader,
      side: DoubleSide,
      transparent: kind === 11,
      depthWrite: kind !== 11,
      forceSinglePass: true,
    })
    if (posed) mat.defines.CRYSTAL_ATLAS = 1
    const batch = new Mesh(geo, mat)
    if (kind === 23) batch.userData.hammer = true
    if (kind === 13 || kind === 14) batch.userData.crystal = true
    scene.add(batch)
    if (groundOnly) fittings.set(batch, groundOnly)
    else areas.set(batch, kind)
    if (kind < 10 || kind === 11 || kind === 13 || kind === 14)
      interior.push(batch)
    if ((kind >= 9 && kind <= 12) || kind >= 16) {
      batch.visible = false
      nonCasters.push(batch)
    }
  }
  const sun = captureSun(renderer, scene)
  uniforms.sunDepth.value = sun.target.depthTexture
  uniforms.sunMatrix.value = sun.uniforms.sunMatrix.value
  const sky = captureSun(renderer, scene, true)
  outside.sunDepth.value = sky.target.depthTexture
  outside.sunMatrix.value = sky.uniforms.sunMatrix.value
  for (const mesh of nonCasters) mesh.visible = true
  const vehicle = sedan(scene, sheets.get('street')!)
  const officers = cast(
    scene,
    actors.uniform,
    sheets.get('officers')!,
    sheets.get('signs')!,
  )
  cullCast(scene)
  return {
    scene,
    speaker: actors.speaker,
    update(
      p: Position,
      met: boolean,
      dt = 0,
      departing = false,
      animate = true,
    ) {
      if (later.size && p.x < 14) {
        for (const key of later)
          void fill(sheets.get(key)!, files[key]).catch(() => retry.add(key))
        later.clear()
      }
      if (retry.size && p.x < 2) {
        for (const key of retry)
          void fill(sheets.get(key)!, files[key]).catch(() => {})
        retry.clear()
      }
      const upper = !p.level || p.level === 'upper',
        front = p.level === 'ground' && p.x > 1.94
      const yard = p.level === 'rear' || (p.level === 'ground' && p.x < -4.4)
      for (const [mesh, kind] of areas) {
        if (kind >= 31 && kind <= 33) continue
        if (kind === 29 || kind === 30) {
          mesh.visible = front
          continue
        }
        if (kind === 20) mesh.visible = p.level === 'ground' && p.x > -7.44
        if (kind === 19 || kind === 23 || kind >= 24)
          mesh.visible =
            yard ||
            (upper && (p.z > 5.1 || p.x > 1.95)) ||
            (kind === 26 && p.level === 'ground')
        if (kind === 15) mesh.visible = upper || yard
        if (kind === 10 || kind === 16) mesh.visible = !front
      }
      // Batch the furnishings by room so the other room's fittings can be
      // frustum-culled and hidden behind the intervening walls.
      for (const [mesh, room] of fittings) {
        mesh.visible = p.level === 'ground' || p.level === 'inner' || yard
        if (room === 'parlour' && (p.x < -4.56 || front)) mesh.visible = false
        if (room === 'kitchen' && (p.z > 2.3 || p.z < -0.44 || front) && !yard)
          mesh.visible = false
      }
      if (animate && (upper || front || yard)) wind.value += dt
      vehicle.show(front)
      actors.update(p, met, dt, departing, animate)
      officers.update(p, front, departing, dt, animate)
      for (const mesh of interior)
        mesh.visible = upper && (p.z < 5.13 || p.x > 1.95)
    },
    dispose() {
      vehicle.dispose()
      officers.dispose()
      actors.dispose()
      for (const t of sheets.values()) t.dispose()
      for (const obj of scene.children)
        if (obj instanceof Mesh) {
          obj.geometry.dispose()
          obj.material.dispose()
        }
      sun.target.dispose()
      sky.target.dispose()
    },
  }
}
