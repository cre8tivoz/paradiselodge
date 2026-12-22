import {
  BufferGeometry,
  Vector3,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  MeshLambertMaterial,
  MeshPhongMaterial,
  SRGBColorSpace,
  MirroredRepeatWrapping,
  type Texture,
  type Mesh,
} from 'three'
import { smooth } from '../cid/moretti.ts'

// The export assigns isolated triangles at the nostril, eye and cheek
// to the cardigan material. Put them back before subdividing or blinking.
// Keep the existing UV islands. A corner must belong to the same island
// as its neighbours, otherwise it would sample the far side of the face.
function key(g: BufferGeometry, i: number) {
  const p = g.attributes.position
  return [p.getX(i), p.getY(i), p.getZ(i)]
    .map((x) => Math.round(x * 100000))
    .join(',')
}
export function joinFace(face?: BufferGeometry, body?: BufferGeometry) {
  if (!face?.index || !body?.index) return
  const ids = new Map<string, number[]>()
  for (let i = 0; i < face.attributes.position.count; i++) {
    const k = key(face, i)
    const group = ids.get(k) ?? []
    group.push(i)
    ids.set(k, group)
  }
  const source = body.index.array,
    p = body.attributes.position,
    uv = face.attributes.uv
  const keep: number[] = [],
    tri = Array.from(face.index.array)
  for (let i = 0; i < source.length; i += 3) {
    const a = source[i],
      b = source[i + 1],
      c = source[i + 2]
    if (p.getY(a) > 1.37 && p.getY(a) < 1.58 && p.getZ(a) > 0.06) {
      const corners = [a, b, c].map((v) => ids.get(key(body, v)) ?? [])
      const island = corners.find((row) => row.length === 1)
      if (island) {
        const t = uv.getY(island[0])
        const indices = corners.map((row) =>
          row.find((j) => Math.abs(uv.getY(j) - t) < 0.09),
        )
        if (indices.every((j) => j !== undefined)) {
          tri.push(...indices)
          continue
        }
      }
    }
    keep.push(a, b, c)
  }
  body.setIndex(keep)
  face.setIndex(tri)
}

// Average lighting across coincident vertices without welding texture seams.
function smoothNormals(g: BufferGeometry) {
  g.computeVertexNormals()
  const n = g.attributes.normal,
    groups = new Map<string, Vector3>()
  const v = new Vector3(),
    normals: Vector3[] = []
  for (let i = 0; i < n.count; i++) {
    const k = key(g, i),
      total = groups.get(k) ?? new Vector3()
    total.add(v.fromBufferAttribute(n, i))
    groups.set(k, total)
    normals.push(total)
  }
  normals.forEach((v, i) => {
    v.normalize()
    n.setXYZ(i, v.x, v.y, v.z)
  })
}

// Split indexed edges, not coincident positions. The two cheeks have
// separate islands and even vertices on the seam can have different UVs.
function refine(source: BufferGeometry) {
  const g = new BufferGeometry()
  const edge = new Map<number, number>()
  const { position, uv, skinIndex, skinWeight } = source.attributes
  const xyz: number[] = [],
    tex: number[] = [],
    ids: number[] = [],
    weights: number[] = [],
    tri: number[] = []
  for (let i = 0; i < position.count; i++) {
    xyz.push(position.getX(i), position.getY(i), position.getZ(i))
    tex.push(uv.getX(i), uv.getY(i))
    for (let j = 0; j < 4; j++) {
      ids.push(skinIndex.getComponent(i, j))
      weights.push(skinWeight.getComponent(i, j))
    }
  }
  function split(a: number, b: number) {
    const key = Math.min(a, b) * position.count + Math.max(a, b)
    const found = edge.get(key)
    if (found !== undefined) return found
    const id = xyz.length / 3
    edge.set(key, id)
    for (let j = 0; j < 3; j++) xyz.push((xyz[a * 3 + j] + xyz[b * 3 + j]) / 2)
    for (let j = 0; j < 2; j++) tex.push((tex[a * 2 + j] + tex[b * 2 + j]) / 2)
    const influence = new Map<number, number>()
    for (const p of [a, b])
      for (let j = p * 4; j < p * 4 + 4; j++) {
        influence.set(ids[j], (influence.get(ids[j]) ?? 0) + weights[j])
      }
    const best = [...influence].sort((a, b) => b[1] - a[1]).slice(0, 4)
    const sum = best.reduce((n, p) => n + p[1], 0)
    for (let j = 0; j < 4; j++) {
      ids.push(best[j]?.[0] ?? 0)
      weights.push((best[j]?.[1] ?? 0) / sum)
    }
    return id
  }
  const index = source.index!.array
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2],
      ab = split(a, b),
      bc = split(b, c),
      ac = split(a, c)
    tri.push(a, ab, ac, ab, b, bc, ac, bc, c, ab, bc, ac)
  }
  g.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new Float32BufferAttribute(tex, 2))
  g.setAttribute('skinIndex', new Uint16BufferAttribute(ids, 4))
  g.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4))
  g.setIndex(tri)
  source.dispose()
  return g
}

export function dressRosie(mesh: Mesh, knit?: Texture) {
  const old = mesh.material
  if (!(old instanceof MeshLambertMaterial)) return
  if (old.name === 'rosie_body' && knit) {
    knit.flipY = false
    knit.colorSpace = SRGBColorSpace
    knit.wrapS = knit.wrapT = MirroredRepeatWrapping
    old.userData.knit = knit
    // Project along the original outstretched sleeves, before skinning.
    // Sample a continuous stripe of the real knit from the side view.
    old.onBeforeCompile = (
      shader: import('three').WebGLProgramParametersWithUniforms,
    ) => {
      shader.uniforms.knit = { value: knit }
      shader.vertexShader =
        'varying vec4 vSleeve; varying float vFront;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float fall = 1.35-position.y;
        float lateral = abs(position.x);
        float along = fall*.84 + (lateral-.17)*.54;
        float across = (lateral-.17)*.84-fall*.54;
        float mask = smoothstep(.125,.165,lateral-max(fall,0.)*.275)
          *smoothstep(.848,.93,position.y)*(1.-smoothstep(1.342,1.385,position.y));
        // Blend planar projections at grazing angles so neither side
        // stretches into solid stripes on the turning shoulder.
        vFront=smoothstep(.34,.83,abs(normal.z));
        vSleeve=vec4(.53+8.1*across,.32+8.1*position.z,.35+2.36*along,mask);
      `,
        )
      shader.fragmentShader =
        'uniform sampler2D knit; varying vec4 vSleeve; varying float vFront;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec3 fibre=mix(texture2D(knit,vSleeve.yz).rgb,texture2D(knit,vSleeve.xz).rgb,vFront);
        diffuseColor.rgb = mix(diffuseColor.rgb, fibre*.91, vSleeve.w);
      `,
        )
    }
    return
  }
  const skin = old.name === 'rosie_face'
  if (!skin && old.name !== 'rosie_glasses') return
  if (!skin) {
    mesh.material = new MeshPhongMaterial({
      name: old.name,
      map: old.map,
      side: old.side,
      color: old.color,
      specular: 0x897364,
      shininess: 61,
    })
    old.dispose()
    return
  }
  const g = (mesh.geometry = refine(refine(mesh.geometry)))
  const p = g.attributes.position
  const delta = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    // Millimetres relative to the bridge on this particular rig.
    const x = Math.abs(1000 * p.getX(i) - 4),
      h = 1000 * p.getY(i) - 1496
    const front = smooth((1000 * p.getZ(i) - 93) / 40)
    const relief = (cx: number, cy: number, w: number, d: number) =>
      Math.exp(-(((x - cx) / w) ** 2 + ((h - cy) / d) ** 2))
    // Fit a single continuous sagittal profile from the forehead to
    // the chin. The old triangulation already contains an asymmetric
    // wedge at the nose, so replace its depth instead of adding to it.
    const z = p.getZ(i) * 1000
    const plane =
      148 -
      0.0059 * x * x -
      0.00095 * h * h +
      6 * relief(24, 17, 43, 13) -
      7 * relief(34, 0, 16, 9) +
      5 * relief(34, 0, 13, 4) +
      7 * relief(43, -27, 24, 16)
    const bridge =
      11 * relief(0, -18, 11, 21) +
      16 * relief(0, -29, 13, 11) +
      9 * relief(13, -36, 8, 8)
    const lips =
      12 * relief(0, -66, 28, 23) +
      5 * relief(0, -68, 17, 4.5) +
      6 * relief(0, -77, 19, 5)
    const chin = 18 * relief(0, -105, 28, 17)
    const mix =
      front *
      smooth((72 - x) / 26) *
      smooth((h + 123) / 16) *
      smooth((68 - h) / 23)
    p.setZ(i, (z + (plane + bridge + lips + chin - z) * mix * 0.9) * 0.001)
    const lid =
      front *
      smooth((21 - Math.abs(x - 34)) / 9) *
      smooth((h + 12) / 6) *
      smooth((14 - h) / 7)
    delta[i * 3 + 1] = (-2 - h + 0.005 * (x - 34) ** 2) * lid * 0.001
    delta[i * 3 + 2] = 0.001 * lid
  }
  smoothNormals(g)
  g.morphTargetsRelative = true
  g.morphAttributes.position = [new Float32BufferAttribute(delta, 3)]
  mesh.updateMorphTargets()
}
