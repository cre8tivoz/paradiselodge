import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import test from 'node:test'
import { Frustum, Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three'
import { cullCast } from '../game/src/castBounds.ts'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { script } from '../game/src/dialogue/script.ts'
import { startLine, speaking } from '../game/src/dialogue/performance.ts'
import { perform, performances } from '../game/src/room/performance.ts'
import { custody } from '../game/src/prahran/custody.ts'
import { expression } from '../game/src/pub/stewart.ts'

// Exercise the shipped compressed geometry without a browser image decoder.
// The embedded WebP and its material are checked before removing the map.
async function load(id) {
  const b = gunzipSync(readFileSync('game/public/cast/' + id + '.bin'))
  const length = b.readUInt32LE(12)
  const json = JSON.parse(b.subarray(20, 20 + length))
  const image = json.images[0]
  const offset = 28 + length + json.bufferViews[image.bufferView].byteOffset
  assert.equal(b.toString('ascii', offset + 8, offset + 12), 'WEBP')
  assert.equal(json.materials[0].pbrMetallicRoughness.baseColorTexture.index, 0)
  delete json.materials[0].pbrMetallicRoughness.baseColorTexture
  b.fill(32, 20, 20 + length)
  b.write(JSON.stringify(json), 20, length)
  const g = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')
  perform(g, id)
  const root = g.scene
  const patches = root
    .getObjectsByProperty('isSkinnedMesh', true)
    .filter((m) => m.morphTargetInfluences?.length)
  assert.equal(patches.length, 2)
  const [face, lids] = patches
  assert.equal(face.morphTargetInfluences.length, 18)
  assert.equal(face.morphTargetInfluences, lids.morphTargetInfluences)
  if (id === 'rosie')
    for (const mesh of root.getObjectsByProperty('isSkinnedMesh', true))
      assert.equal(mesh.userData.rosie, true)
  const targets = face.morphTargetDictionary
  const value = (name) => face.morphTargetInfluences[targets[name]]
  const cues = g.animations.map((a) => a.name).filter((a) => /^\d/.test(a))
  const action = performances.get(root)
  return { root, action, value, cues }
}

test('the four game rigs decode and use the approved face channels', async (t) => {
  globalThis.matchMedia = () => ({ matches: false })
  t.after(() => {
    delete globalThis.matchMedia
  })
  const [joey, rosie, victor, ken] = await Promise.all(
    ['moretti', 'rosie', 'victor', 'stewart'].map(load),
  )
  const lines = Object.keys(script).filter((key) =>
    /^[0-9]+-(joey|rosie)-/.test(key),
  )
  assert.deepEqual([...joey.cues, ...rosie.cues].sort(), lines.sort())
  for (const actor of [joey, rosie, victor, ken]) {
    actor.action.look(0, 1.6, -2, 0.9)
    assert.equal(actor.value('blinkLeft'), 0.9)
    assert.equal(actor.value('blinkRight'), 0.9)
    for (const name of actor.cues) {
      const ctx = { currentTime: 1 }
      const end = startLine('/voices/one/' + name + '.mp3', ctx)
      let peak = 0
      for (let i = 0; i < 100; i++) {
        ctx.currentTime += 0.025
        actor.action.look(0, 1.6, -2)
        peak = Math.max(peak, actor.value('jawOpen'))
      }
      assert(peak > 0.05 && peak <= 1, name)
      end()
      actor.action.look(0, 1.6, -2)
      assert.equal(actor.value('jawOpen'), 0)
    }
  }
  const pair = custody(victor.root, joey.root)
  pair.land(25)
  pair.hold(1, 1.94, 1)
  assert(joey.value('blinkRight') > 0.9)
  pair.hold(1, 1.94, 1, true)
  assert(joey.value('smileLeft') > joey.value('smileRight'))
  assert.equal(joey.value('blinkRight'), 0)
  expression(ken.root)(0.51, 'rakov')
  ken.action.look(0, 1.6, -2)
  assert(ken.value('browKnit') > 0.5)
  assert.equal(ken.value('jawOpen'), 0)
  const stop = startLine(
    '/voices/stage2/4.09.mp3',
    { currentTime: 0 },
    {
      sampleRate: 44100,
      getChannelData: () => new Float32Array(4096).fill(0.16),
    },
  )
  ken.action.look(0, 1.6, -2)
  joey.action.look(0, 1.6, -2)
  assert(ken.value('jawOpen') > 0.01)
  assert.equal(joey.value('jawOpen'), 0)
  stop()
  ken.action.look(0, 1.6, -2)
  assert.equal(ken.value('jawOpen'), 0)
})
test('a late audio completion never cancels the next face', () => {
  const clock = { currentTime: 5 }
  const old = startLine('/voices/one/01-joey-reception.mp3', clock)
  const next = startLine('/voices/one/08-rosie-discovery.mp3', clock)
  old()
  clock.currentTime = 5.25
  assert.equal(speaking.name, '08-rosie-discovery')
  assert.equal(speaking.elapsed(), 0.25)
  next()
  assert.equal(speaking, undefined)
})

test('moving actors stay inside their render bounds', async (t) => {
  globalThis.matchMedia = () => ({ matches: false })
  t.after(() => {
    delete globalThis.matchMedia
  })
  const [joey, victor, ken, rosie] = await Promise.all(
    ['moretti', 'victor', 'stewart', 'rosie'].map(load),
  )
  const scene = new Scene()
  scene.add(joey.root, victor.root, ken.root, rosie.root)
  const pair = custody(victor.root, joey.root)
  cullCast(scene)
  const meshes = scene.getObjectsByProperty('isSkinnedMesh', true)
  const point = new Vector3()
  const behind = new PerspectiveCamera(60, 1, 0.1, 100)
  behind.position.z = -40
  behind.updateMatrixWorld()
  const frustum = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(
      behind.projectionMatrix,
      behind.matrixWorldInverse,
    ),
  )
  const check = () => {
    scene.updateMatrixWorld(true)
    scene.onBeforeRender()
    for (const mesh of meshes) {
      assert(mesh.frustumCulled)
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, point)
        if (!mesh.boundingSphere.containsPoint(point))
          assert.fail(mesh.material.name + ' clipped vertex ' + i)
      }
      assert.equal(frustum.intersectsObject(mesh), false)
    }
  }
  ken.root.rotation.y = 1.8
  rosie.root.position.set(1, -3.46, -2.62)
  rosie.action.look(1, 1.6, -1, 0.99)
  check()
  pair.land(25)
  pair.hold(1, 1.94, 1, true)
  check()

  // Moving back into view must not leave the old bounds behind.
  const face = meshes.find((m) => m.material.name === 'rosie_face')
  rosie.root.position.set(0, 0, -45)
  scene.updateMatrixWorld(true)
  scene.onBeforeRender()
  assert(frustum.intersectsObject(face))
  face.morphTargetInfluences[0] = 1.1
  scene.onBeforeRender()
  assert.equal(face.frustumCulled, false)
})
