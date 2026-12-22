import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import {
  Group,
  Texture,
  SkinnedMesh,
  Skeleton,
  Bone,
  MeshLambertMaterial,
} from 'three'
import { tailor } from '../game/src/cid/cast.ts'
import { blink, focus } from '../game/src/cid/moretti.ts'

const file = 'game/public/chapter/moretti.bin'
const bytes = gunzipSync(readFileSync(file))
const end = 20 + bytes.readUInt32LE(12)
const gltf = JSON.parse(bytes.subarray(20, end))

test('Joey retains the approved rig, likeness, portrait and final toast', () => {
  // e1475a0, approved 22 December 2026. A shared cast repack should
  // leave Joey alone. Compare any intentional changes against that build.
  const approved = {
    'chapter/moretti.bin':
      '818a55c42608c6e0609381b61b7a789cb8d9a5f6a77bcfb10eece7ca8137bde4',
    'chapter/joey.webp':
      '5d34b06d499abba5ebc93b1ce897e31ece7731f1b23fbda5e7d4dc4c39ccbf71',
    'art/moretti.webp':
      '72483085eed03b302cae16f6c3a21cd7634710c50847e02e3587a8578bf25136',
    'pub/09.webp':
      'c2a1770797378ee7e5d86c51fca89dd78174df9ae1508b1e5103eee070e68ce2',
    'pub/to-crystal.mp4':
      'ea69c58548a56bf201a873989b73243aa947a56cd794a2353dc45bfe2ade70d3',
  }
  for (const [asset, expected] of Object.entries(approved)) {
    const data = readFileSync('game/public/' + asset)
    assert.equal(
      createHash('sha256').update(data).digest('hex'),
      expected,
      asset,
    )
  }
})

test('Joey’s packed rig and portrait together fit the old rig budget', () => {
  assert(
    statSync(file).size + statSync('game/public/chapter/joey.webp').size <=
      522729,
  )
  assert.equal(gltf.buffers[0].byteLength, bytes.length - end - 8)
  for (const ref of [...gltf.images, ...gltf.accessors]) {
    const v = gltf.bufferViews[ref.bufferView]
    assert(v.byteOffset + v.byteLength <= gltf.buffers[0].byteLength)
    assert.equal(v.byteOffset % 4, 0)
  }
  assert.equal(gltf.skins[0].joints.length, 15)
})

test('Joey’s visible geometry blends neck, sleeves and seat, with a local blink', () => {
  // Use the shipped joint order. Browser tests cover image decoding and WebGL.
  const bones = gltf.skins[0].joints.map((i) =>
    Object.assign(new Bone(), { name: gltf.nodes[i].name }),
  )
  const root = new Group()
  for (const { name } of gltf.materials) {
    const m = new SkinnedMesh(
      undefined,
      new MeshLambertMaterial({
        name,
        map: new Texture({ width: 1024, height: 1024 }),
      }),
    )
    m.bind(new Skeleton(bones))
    root.add(m)
  }
  const original = globalThis.document
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({
        createImageData: () => ({ data: [] }),
        putImageData() {},
        drawImage() {},
      }),
    }),
  }
  try {
    tailor(root, 'moretti', undefined, new Texture())
  } finally {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
  }
  const links = new Set()
  let triangles = 0
  for (const m of root.children) {
    const { skinWeight: w, skinIndex: j, position, uv } = m.geometry.attributes
    triangles += m.geometry.index.count / 3
    for (const attr of [position, uv, w, m.geometry.attributes.normal])
      assert(attr.array.every(Number.isFinite))
    for (let i = 0; i < position.count; i++) {
      assert(Math.abs(w.getX(i) + w.getY(i) - 1) < 1e-5)
      if (w.getX(i) > 0 && w.getY(i) > 0)
        links.add(bones[j.getX(i)].name + '-' + bones[j.getY(i)].name)
    }
  }
  // The runtime replaces the packed geometry. Check what tailor actually
  // produced, including the corrected head position relative to the chest.
  assert.equal(triangles, 38700)
  assert.deepEqual(
    root.children.map((m) => [
      m.material.name,
      m.material.type,
      m.geometry.index.count / 3,
    ]),
    [
      ['moretti_face', 'MeshPhongMaterial', 13504],
      ['moretti_body', 'MeshPhongMaterial', 25196],
    ],
  )
  assert.deepEqual(
    bones.find((b) => b.name === 'head').position.toArray(),
    [0, 0.705, -0.021],
  )
  for (const pair of [
    'chest-head',
    'chest-arm_l_0',
    'chest-arm_r_0',
    'hips-leg_l_0',
    'hips-leg_r_0',
  ])
    assert(links.has(pair), pair)
  const face = root.children.find((m) => m.material.name === 'moretti_face')
  const p = face.geometry.attributes.position,
    d = face.geometry.morphAttributes.position[0]
  let changed = 0
  for (let i = 0; i < d.count; i++) {
    if (!d.getY(i)) continue
    changed++
    assert(Math.abs(p.getY(i) - 1.661) < 0.015 && p.getZ(i) < -0.05)
  }
  assert(changed > 0)
  assert.equal(blink(0), 0)
  assert(blink(1.94) > 0.9)
  assert.equal(blink(2.15), 0)
  // Only the two inserts may move across the atlas. The surrounding skin
  // must stay fixed and the player walking behind must restore neutral UVs.
  const look = focus(root)
  const uv = face.geometry.attributes.uv
  const rest = uv.array.slice()
  look(1, 1.57, -0.6, 0.83)
  assert.equal(face.morphTargetInfluences[0], 0.83)
  const moved = []
  for (let i = 0; i < uv.count; i++) {
    if (uv.getX(i) === rest[2 * i] && uv.getY(i) === rest[2 * i + 1]) continue
    moved.push(i)
    assert(Math.abs(p.getY(i) - 1.661) < 0.006 && p.getZ(i) < -0.05)
    assert(uv.getX(i) < rest[2 * i])
    assert(uv.getX(i) * 1024 > 0 && uv.getX(i) * 1024 < 72)
    assert(Math.abs(uv.getY(i) * 1024 - 850) < 26)
  }
  assert.equal(moved.length, 54)
  assert.equal(uv.updateRanges.length, 1)
  assert.equal(uv.updateRanges[0].count, moved.length * 2)
  look(-1, 1.57, -0.6)
  for (const i of moved) assert(uv.getX(i) > rest[i * 2])
  look(1, 1.57, 1)
  assert.deepEqual(uv.array, rest)
  assert.equal(face.morphTargetInfluences[0], 0)
})

test('The legacy portrait fallback can skip gaze tracking', () => {
  const root = new Group()
  root.add(
    new SkinnedMesh(
      undefined,
      new MeshLambertMaterial({ name: 'moretti_face' }),
    ),
  )
  assert.equal(focus(root), undefined)
})
