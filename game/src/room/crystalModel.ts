// The Paradise Lodge • Room 1A. Static, posed, and already in room coordinates.
// Source geometry generated with Meshy AI (CC BY 4.0). See /cast/crystal-credits.txt.
import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  NoColorSpace,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export async function crystalModel(url = '/cast/crystal.bin') {
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error('Missing Crystal mesh')
  const bytes = await new Response(
    response.body.pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer()
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes, '')
  gltf.scene.updateMatrixWorld(true)
  const mesh = gltf.scene.getObjectByProperty('isMesh', true)
  if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial))
    throw new Error('Invalid Crystal asset')
  const texture = mesh.material.map
  if (!texture) throw new Error('Missing Crystal texture')
  texture.colorSpace = NoColorSpace
  texture.needsUpdate = true
  // The room shader reads world positions. Unpack normalised meshopt attributes
  // into floats before baking the node transform exactly once.
  const source = mesh.geometry as BufferGeometry
  if (!source.index || !['position', 'normal', 'color', 'uv'].every((name) => source.hasAttribute(name)))
    throw new Error('Incomplete Crystal geometry')
  const geo = new BufferGeometry()
  geo.setIndex(source.getIndex())
  const v = new Vector3()
  for (const name of ['position', 'normal', 'color', 'uv']) {
    const src = source.getAttribute(name)
    const dim = name === 'uv' ? 2 : 3
    const dst = new Float32BufferAttribute(new Float32Array(dim * src.count), dim)
    for (let i = 0; i < src.count; i++) {
      if (dim === 2) dst.setXY(i, src.getX(i), src.getY(i))
      else {
        v.fromBufferAttribute(src, i)
        if (name === 'color') {
          v.set(v.x ** 0.53, v.y ** 0.53, v.z ** 0.53)
        }
        dst.setXYZ(i, v.x, v.y, v.z)
      }
    }
    geo.setAttribute(name === 'color' ? 'tone' : name, dst)
  }
  geo.applyMatrix4(mesh.matrixWorld)
  geo.computeBoundingSphere()
  source.dispose()
  mesh.material.dispose()
  return { geometry: geo, texture }
}
