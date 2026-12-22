import {
  BufferGeometry,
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
  mesh.material = new MeshPhongMaterial({
    name: old.name,
    map: old.map,
    side: old.side,
    color: old.color,
    specular: skin ? 0x211b19 : 0x897364,
    shininess: skin ? 21 : 61,
  })
  old.dispose()
  if (!skin) return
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
    const depth =
      3.3 * relief(34, 14, 22, 8) +
      2.5 * relief(34, 0, 13, 5) +
      4 * relief(43, -23, 24, 16) +
      2.8 * relief(12, -42, 6, 6) +
      2.7 * relief(6, -75, 16, 4) +
      3 * relief(4, -82, 18, 4) +
      3.1 * relief(2, -100, 29, 10)
    p.setZ(i, p.getZ(i) + depth * front * 0.001)
    const lid =
      front *
      smooth((21 - Math.abs(x - 34)) / 9) *
      smooth((h + 12) / 6) *
      smooth((14 - h) / 7)
    delta[i * 3 + 1] = (-2 - h + 0.005 * (x - 34) ** 2) * lid * 0.001
    delta[i * 3 + 2] = 0.001 * lid
  }
  g.computeVertexNormals()
  g.morphTargetsRelative = true
  g.morphAttributes.position = [new Float32BufferAttribute(delta, 3)]
  mesh.updateMorphTargets()
}
