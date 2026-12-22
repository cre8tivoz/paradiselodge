// Repack only the rig and colour maps used by the chapter. No runtime archive imports.
import fs from 'node:fs'
import { gzipSync } from 'node:zlib'
for (const id of ['moretti', 'rosie-rigged', 'mark', 'victor', 'stewart']) {
  if (process.argv[2] && id !== process.argv[2]) continue
  const model = id === 'stewart' ? 'sterling' : id
  const src = fs.readFileSync('archive/v1/public/models/' + model + '.glb')
  const end = 20 + src.readUInt32LE(12),
    gltf = JSON.parse(src.subarray(20, end))
  const payload = src.subarray(end + 8)
  if (id !== 'rosie-rigged') {
    // Keep indices stable by aliasing redundant texture references to colour.
    for (const m of gltf.materials) {
      delete m.normalTexture
      delete m.pbrMetallicRoughness.metallicRoughnessTexture
      delete m.occlusionTexture
    }
    for (const i of [1, 2, 4, 5]) {
      const view = gltf.bufferViews[gltf.images[i].bufferView]
      payload.fill(0, view.byteOffset, view.byteOffset + view.byteLength)
      gltf.images[i] = gltf.images[i < 3 ? 0 : 3]
    }
  } else gltf.animations = gltf.animations.filter((a) => a.name === 'idle')
  // Remove subpixel noise in the archived vertex buffers before compression.
  for (const mesh of gltf.meshes)
    for (const primitive of mesh.primitives)
      for (const [key, idx] of Object.entries(primitive.attributes)) {
        const a = gltf.accessors[idx],
          v = gltf.bufferViews[a.bufferView]
        if (a.componentType !== 5126) continue
        const size = Number(a.type.at(-1)),
          scale =
            key === 'POSITION'
              ? id !== 'rosie-rigged' ||
                gltf.materials[primitive.material].name.startsWith('rosie_')
                ? 4096
                : 128
              : key === 'TEXCOORD_0'
                ? 4096
                : 1024
        for (let i = 0; i < a.count; i++)
          for (let j = 0; j < size; j++) {
            const offset =
              (v.byteOffset ?? 0) +
              (a.byteOffset ?? 0) +
              i * (v.byteStride ?? size * 4) +
              j * 4
            payload.writeFloatLE(
              Math.round(payload.readFloatLE(offset) * scale) / scale,
              offset,
            )
          }
      }
  const json = Buffer.from(JSON.stringify(gltf))
  const pad = Buffer.alloc((4 - (json.length % 4)) % 4, 32)
  const packed = Buffer.concat([
    src.subarray(0, 20),
    json,
    pad,
    src.subarray(end),
  ])
  packed.writeUInt32LE(packed.length, 8)
  packed.writeUInt32LE(json.length + pad.length, 12)
  const data = gzipSync(packed, { level: 9 })
  console.log(id, data.length)
  fs.writeFileSync('game/public/chapter/' + id + '.bin', data)
}
