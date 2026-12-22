import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshPhongMaterial,
  CylinderGeometry,
  SphereGeometry,
  BoxGeometry,
  TorusGeometry,
  Vector3,
  type Scene,
  type Texture,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { contact } from './actors.ts'
import { groundY } from './layout.ts'

// Longitudinal sections of an early nineties saloon, nose towards -Z.
// Merge the paint, lights, seams and wheel hardware into one coloured mesh.
type Point = [number, number, number]
export function sedan(scene: Scene, street: Texture) {
  const pi = Math.PI,
    parts: BufferGeometry[] = [],
    windows: BufferGeometry[] = []
  const paint = 0xd1c4aa,
    trim = 0x242526,
    tyre = 0x151416,
    silver = 0xc3c1b8
  function part(g: BufferGeometry, c: number) {
    const geo = g.index ? g.toNonIndexed() : g
    const rgb = new Color(c),
      colors = []
    for (let i = 0; i < geo.attributes.position.count; i++)
      colors.push(rgb.r, rgb.g, rgb.b)
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
    parts.push(geo)
  }
  function strip(c: number, rows: Point[][]) {
    const g = new BufferGeometry(),
      verts = [],
      uv = [],
      faces = []
    const n = rows[0].length
    for (const [j, row] of rows.entries())
      for (const [k, p] of row.entries()) {
        verts.push(...p)
        uv.push(j / (rows.length - 1), k / (n - 1))
        const i = n * j + k
        if (j && k) faces.push(i - n - 1, i - n, i, i, i - 1, i - n - 1)
      }
    g.setIndex(faces)
    g.setAttribute('position', new Float32BufferAttribute(verts, 3))
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    g.computeVertexNormals()
    if (c) part(g, c)
    else windows.push(g)
  }
  function box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
  ) {
    part(new BoxGeometry(w, h, l).translate(x, y, z), c)
  }
  function line(c: number, r: number, a: Point, b: Point) {
    const start = new Vector3(...a),
      end = new Vector3(...b)
    const g = new CylinderGeometry(r, r, start.distanceTo(end), 8)
    g.rotateX(pi / 2).lookAt(end.sub(start))
    part(g.translate(...start.addScaledVector(end, 0.5).toArray()), c)
  }
  const stations = [
    [-2.37, 0.7, 0.67],
    [-2.29, 0.82, 0.754],
    [-2.13, 0.88, 0.792],
    [-1.79, 0.9, 0.83],
    [-1.08, 0.904, 0.88],
    [0.14, 0.9, 0.918],
    [1.22, 0.89, 0.96],
    [2.05, 0.875, 0.971],
    [2.28, 0.813, 0.926],
    [2.34, 0.734, 0.869],
  ]
  const profile = stations.map(([z, w, y]): Point[] => [
    [-w * 0.94, 0.205, z],
    [-w, 0.45, z],
    [-w, 0.62, z],
    [-w * 0.99, y - 0.08, z],
    [-w * 0.93, y - 0.014, z],
    [-w * 0.79, y, z],
    [0, y + 0.032, z],
    [w * 0.79, y, z],
    [w * 0.93, y - 0.014, z],
    [w * 0.99, y - 0.08, z],
    [w, 0.62, z],
    [w, 0.45, z],
    [w * 0.94, 0.205, z],
  ])
  strip(paint, profile)
  for (const i of [0, profile.length - 1])
    strip(paint, [profile[i], profile[i].map(([x, , z]) => [x, 0.2, z])])
  const roof = [
    [-1.09, 0.809, 0.88],
    [-0.353, 0.669, 1.361],
    [-0.247, 0.664, 1.39],
    [0.26, 0.683, 1.42],
    [0.79, 0.67, 1.403],
    [0.966, 0.65, 1.354],
    [1.692, 0.786, 0.968],
  ]
  const cap = roof.map(([z, w, y]): Point[] => [
    [-w, y, z],
    [-w + 0.07, y + 0.033, z],
    [0, y + 0.059, z],
    [w - 0.07, y + 0.033, z],
    [w, y, z],
  ])
  strip(paint, cap.slice(1, 6))
  for (const i of [0, 5]) strip(0, cap.slice(i, i + 2))
  for (const d of [-1, 1]) {
    const sill = (z: number): Point => [
      d * (0.839 - 0.009 * z),
      0.873 + 0.032 * (z + 1),
      z,
    ]
    const edge = roof.map(([z, w, y]): Point => [d * w, y, z])
    strip(
      0,
      edge.map((p) => [sill(p[2]), p]),
    )
    for (let i = 1; i < edge.length; i++) {
      line(trim, 0.027, edge[i - 1], edge[i])
      line(trim, 0.021, sill(edge[i - 1][2]), sill(edge[i][2]))
    }
    line(paint, 0.032, edge[0], edge[1])
    strip(paint, [
      [edge[5], sill(1.18)],
      [edge[6], sill(1.692)],
    ])
    line(trim, 0.05, edge[3], sill(0.235))
    line(trim, 0.025, edge[5], sill(1.18))
    line(silver, 0.009, sill(-1.09), sill(1.69))
    box(trim, d * 0.9, 0.485, 0, 0.027, 0.07, 4.28)
    box(silver, d * 0.916, 0.506, 0, 0.005, 0.009, 4.28)
    box(trim, d * 0.875, 0.213, 0, 0.04, 0.05, 2.18)
    for (const z of [-0.885, 0.197, 1.13]) {
      line(0x584f49, 0.006, [d * 0.885, 0.25, z], [d * 0.904, 0.739, z])
      line(0x584f49, 0.006, [d * 0.904, 0.739, z], sill(z + 0.032))
    }
    for (const z of [0.04, 0.985]) {
      box(trim, d * 0.899, 0.769, z, 0.03, 0.059, 0.19)
      box(silver, d * 0.918, 0.777, z, 0.016, 0.023, 0.155)
    }
    line(trim, 0.033, sill(-0.83), [d * 0.995, 0.945, -0.765])
    part(
      new SphereGeometry(1, 16, 10)
        .scale(0.126, 0.071, 0.079)
        .translate(d * 1.015, 0.971, -0.762),
      trim,
    )
    for (const z of [-1.438, 1.449]) {
      const wheel = (r: number, offset: number, c: number) =>
        part(
          new CylinderGeometry(r, r, 0.032, 36)
            .rotateZ(pi / 2)
            .translate(d * offset, 0.331, z),
          c,
        )
      wheel(0.374, 0.906, 0x110f0e)
      wheel(0.319, 0.927, tyre)
      part(
        new TorusGeometry(0.27, 0.06, 10, 36)
          .rotateY(pi / 2)
          .translate(d * 0.909, 0.331, z),
        tyre,
      )
      wheel(0.212, 0.949, silver)
      wheel(0.184, 0.953, 0x797975)
      wheel(0.139, 0.959, silver)
      wheel(0.072, 0.965, 0x858784)
      for (let i = 0; i < 12; i++) {
        const a = (i * pi) / 6
        part(
          new SphereGeometry(1, 8, 5)
            .scale(0.014, 0.018, 0.029)
            .rotateX(a)
            .translate(
              d * 0.968,
              0.331 + 0.163 * Math.cos(a),
              z + 0.163 * Math.sin(a),
            ),
          trim,
        )
      }
    }
    box(0xf7efd7, d * 0.559, 0.612, -2.385, 0.425, 0.137, 0.052)
    for (let i = 0; i < 12; i++)
      box(silver, d * (0.368 + 0.033 * i), 0.611, -2.416, 0.007, 0.13, 0.008)
    box(0xef9227, d * 0.79, 0.603, -2.36, 0.083, 0.129, 0.095)
    box(0x9a1b13, d * 0.576, 0.713, 2.351, 0.454, 0.18, 0.048)
    box(0xffae27, d * 0.726, 0.771, 2.381, 0.138, 0.044, 0.017)
    box(trim, 0, 0.417, d * 2.327, 1.728, 0.159, 0.176)
    box(silver, 0, 0.444, d * 2.422, 1.706, 0.016, 0.01)
    box(0xe4e0cd, 0, 0.417, d * 2.436, 0.38, 0.121, 0.022)
    for (let i = 0; i < 6; i++)
      box(trim, 0.047 * (i - 2.5), 0.42, d * 2.45, 0.024, 0.06, 0.005)
  }
  box(trim, 0, 0.612, -2.393, 0.671, 0.137, 0.05)
  for (let j = 0; j < 4; j++)
    box(0x8e8c87, 0, 0.566 + j * 0.031, -2.421, 0.669, 0.009, 0.007)
  const body = new Mesh(
    mergeGeometries(parts),
    new MeshPhongMaterial({
      side: DoubleSide,
      vertexColors: true,
      shininess: 45,
      specular: 0x252321,
    }),
  )
  const glass = new Mesh(
    mergeGeometries(windows),
    new MeshPhongMaterial({
      side: DoubleSide,
      color: 0x495968,
      map: street,
      specular: 0x4c5d71,
    }),
  )
  // Sample the existing street panorama in the reflection direction. The
  // glazing and paint share one texture, with no reflection render target.
  function finish(glazing: boolean) {
    const material = glazing ? glass.material : body.material
    material.customProgramCacheKey = () =>
      glazing ? 'sedan-glass' : 'sedan-paint'
    material.onBeforeCompile = (shader) => {
      shader.uniforms.streetView = { value: street }
      shader.fragmentShader =
        'uniform sampler2D streetView;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec3 glance=normalize(vViewPosition);
        vec3 ray=inverseTransformDirection(reflect(-glance,normal),viewMatrix);
        float grazing=pow(1.-clamp(dot(glance,normal),0.,1.),3.);
        vec2 panorama=vec2(.5+atan(ray.z,abs(ray.x))/3.141593,clamp(.37+.6*ray.y,.04,.965));
        vec3 reflection=pow(texture2D(streetView,panorama).rgb,vec3(2.2));
        ${
          glazing
            ? 'outgoingLight=vec3(.008,.012,.019)+reflection*(.18+.41*grazing)+.15*outgoingLight;'
            : 'outgoingLight=outgoingLight*(.82+.35*reflection)+reflection*(.025+.19*grazing);'
        }
        #include <opaque_fragment>
        `,
        )
    }
  }
  finish(false)
  finish(true)
  const shade = contact(4.51, 8.8)
  // Flatten the shadow under the chassis, keeping soft edges outside the tyres.
  const mask = shade.material.map!.image as HTMLCanvasElement
  const pen = mask.getContext('2d')!
  pen.clearRect(0, 0, 64, 64)
  pen.filter = 'blur(2px)'
  pen.fillStyle = 'rgba(15,9,6,.93)'
  pen.fillRect(18, 15, 28, 34)
  for (const x of [18, 45])
    for (const z of [21, 42]) {
      pen.fillRect(x - 2, z - 2, 5, 5)
    }
  for (const mesh of [body, glass, shade]) {
    mesh.position.set(17.72, groundY - 2.55 + 0.006, 1)
    mesh.userData.car = mesh !== shade
    scene.add(mesh)
  }
  return {
    show(on: boolean) {
      body.visible = glass.visible = shade.visible = on
    },
    dispose() {
      shade.material.map?.dispose()
    },
  }
}
