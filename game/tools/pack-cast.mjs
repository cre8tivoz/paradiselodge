// Repack only the rig and colour maps used by the chapter. No runtime archive imports.
import fs from 'node:fs'
import { gzipSync } from 'node:zlib'
for (const id of ['moretti', 'rosie-rigged', 'mark', 'victor', 'stewart']) {
  if (process.argv[2] && id !== process.argv[2]) continue
  const model = id === 'stewart' ? 'sterling' : id
  const src = fs.readFileSync('archive/v1/public/models/' + model + '.glb')
  const end = 20 + src.readUInt32LE(12),
    gltf = JSON.parse(src.subarray(20, end))
  let payload = src.subarray(end + 8)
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
      gltf.images[i] = { ...gltf.images[i < 3 ? 0 : 3] }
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
  if (id !== 'rosie-rigged') {
    // tailor replaces visible geometry before the first draw, including for
    // the pool players. Keep a valid triangle for GLTFLoader to bind to
    // each material, the inverse bind matrices and the fallback maps.
    for (const mesh of gltf.meshes) {
      for (const { attributes, indices } of mesh.primitives) {
        for (const idx of [...Object.values(attributes), indices]) {
          const a = gltf.accessors[idx]
          const view = gltf.bufferViews[a.bufferView]
          view.byteLength = (view.byteLength / a.count) * 3
          a.count = 3
          if (idx === indices) {
            for (let i = 0; i < 3; i++)
              payload.writeUInt16LE(i, view.byteOffset + i * 2)
          }
          if (idx === attributes.POSITION) {
            const axes = [0, 1, 2].map((axis) =>
              [0, 1, 2].map((i) =>
                payload.readFloatLE(view.byteOffset + 12 * i + 4 * axis),
              ),
            )
            a.min = axes.map((values) => Math.min(...values))
            a.max = axes.map((values) => Math.max(...values))
          }
        }
      }
    }
    // Drop unused views instead of inflating zeroed texture blocks on load.
    const views = []
    const chunks = []
    let size = 0
    const indices = new Map()
    for (const ref of [...gltf.images, ...gltf.accessors]) {
      const index = ref.bufferView
      if (!indices.has(index)) {
        const view = gltf.bufferViews[index]
        const pad = (4 - (view.byteLength % 4)) % 4
        indices.set(index, views.length)
        views.push({ ...view, byteOffset: size })
        chunks.push(
          payload.subarray(view.byteOffset, view.byteOffset + view.byteLength),
          Buffer.alloc(pad),
        )
        size += view.byteLength + pad
      }
      ref.bufferView = indices.get(index)
    }
    gltf.bufferViews = views
    payload = Buffer.concat(chunks)
    gltf.buffers[0].byteLength = payload.length
  }
  const json = Buffer.from(JSON.stringify(gltf))
  const pad = Buffer.alloc((4 - (json.length % 4)) % 4, 32)
  const packed = Buffer.concat([
    src.subarray(0, 20),
    json,
    pad,
    src.subarray(end, end + 8),
    payload,
  ])
  packed.writeUInt32LE(payload.length, 20 + json.length + pad.length)
  packed.writeUInt32LE(packed.length, 8)
  packed.writeUInt32LE(json.length + pad.length, 12)
  const data = gzipSync(packed, { level: 9 })
  console.log(id, data.length)
  fs.writeFileSync('game/public/chapter/' + id + '.bin', data)
}
