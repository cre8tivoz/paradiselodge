import { startLine } from '../game/src/dialogue/performance.ts'
import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import {
  Bone,
  Group,
  Texture,
  MeshLambertMaterial,
  Skeleton,
  SkinnedMesh,
  Vector3,
  Mesh,
  MeshBasicMaterial,
} from 'three'
import { tailor, stance } from '../game/src/cid/cast.ts'
import { expression } from '../game/src/pub/stewart.ts'
import { chasePose } from '../game/src/prahran/victor.ts'
import { custody } from '../game/src/prahran/custody.ts'
import {
  custodyView,
  laneView,
  gate,
  inSight,
} from '../game/src/prahran/layout.ts'
import { PerspectiveCamera } from 'three'
import { placeCrystal, compressQuilt } from '../game/src/room/crystal.ts'
const dir = 'game/public/chapter/'
// Compose actual bind transforms. A list of joint names alone cannot catch
// a foot crossing the wrong side of a rail or a shoulder dislocating.
function actor(role) {
  const b = gunzipSync(readFileSync(dir + role + '.bin'))
  const { nodes, skins, materials } = JSON.parse(
    b.subarray(20, 20 + b.readUInt32LE(12)),
  )
  const joints = nodes.map((n) => {
    const bone = new Bone()
    bone.name = n.name
    if (n.translation) bone.position.fromArray(n.translation)
    if (n.rotation) bone.quaternion.fromArray(n.rotation)
    return bone
  })
  const root = new Group()
  nodes.forEach((n, i) => {
    for (const j of n.children ?? []) joints[i].add(joints[j])
  })
  for (const j of joints) if (!j.parent) root.add(j)
  root.updateMatrixWorld(true)
  const skeleton = new Skeleton(skins[0].joints.map((i) => joints[i]))
  for (const { name } of materials) {
    const m = new SkinnedMesh(
      undefined,
      new MeshLambertMaterial({
        name,
        map: new Texture({ width: 1024, height: 1024 }),
      }),
    )
    m.bind(skeleton)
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
    tailor(root, role, undefined, new Texture())
  } finally {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
  }
  return root
}
for (const name of ['mark', 'stewart', 'victor']) {
  test(
    name +
      ' uses a continuous neck, weighted shoulders and one eyelid shape within the original transfer budget',
    () => {
      const m = actor(name)
      const parts = m.children.filter((o) => o.isSkinnedMesh && o.visible)
      assert.equal(parts.length, 2)
      const pairs = new Set()
      let n = 0
      for (const part of parts) {
        const g = part.geometry
        assert.equal(part.material.type, 'MeshPhongMaterial')
        n += g.index.count / 3
        for (const attr of Object.values(g.attributes))
          assert(attr.array.every(Number.isFinite))
        const { skinWeight: w, skinIndex: j } = g.attributes
        const ids = part.skeleton.bones
        for (let i = 0; i < w.count; i++) {
          assert(Math.abs(w.getX(i) + w.getY(i) - 1) < 1e-5)
          if (w.getX(i) * w.getY(i) > 0)
            pairs.add(ids[j.getX(i)].name + '-' + ids[j.getY(i)].name)
        }
      }
      for (const pair of ['chest-head', 'chest-arm_l_0', 'chest-arm_r_0'])
        assert(pairs.has(pair), pair)
      const face = parts.find((o) => o.material.name.endsWith('_face'))
      assert.equal(face.morphTargetInfluences.length, 1)
      assert(n < 46000, n)
      const transfer =
        statSync(dir + name + '.bin').size + statSync(dir + name + '.webp').size
      assert(transfer < (name === 'stewart' ? 582000 : 520000))
      if (name === 'victor') return
      const pose = stance(m, name === 'mark')
      const head = m.getObjectByName('head')
      pose(0.001, 1, 1.8)
      const q = head.quaternion.clone()
      pose(-0.001, 1, 1.8, false)
      assert(q.angleTo(head.quaternion) < 0.001)
      assert.equal(face.morphTargetInfluences[0], 0)
    },
  )
}
test('Rakov braces at the rail and his shoes clear the low paling', () => {
  const m = actor('victor')
  const pose = chasePose(m, new Mesh(undefined, new MeshBasicMaterial()))
  const body = m.children.find((o) => o.material?.name.endsWith('_body'))
  const p = body.geometry.attributes.position,
    v = new Vector3()
  let high = Infinity,
    contact = 0,
    landing = Infinity
  for (let d = 15; d <= 26; d += 0.01) {
    const pos = pose(d, 1, 0.04)
    if (pos.z > -16.12) continue
    if (pos.z < -18.53) break
    m.updateMatrixWorld(true)
    let hand = Infinity
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0.89) continue
      body.getVertexPosition(i, v).applyMatrix4(body.matrixWorld)
      if (p.getY(i) < 0.74 && Math.abs(v.z + 17) < 0.038)
        high = Math.min(high, v.y)
      if (p.getY(i) < 0.24 && pos.z < -18.4) landing = Math.min(landing, v.y)
      if (p.getY(i) > 0.74 && p.getX(i) < -0.198)
        hand = Math.min(hand, Math.hypot(v.x + 1.77, v.y - 1.17, v.z + 17))
    }
    if (hand < 0.025) contact++
  }
  assert(high > 1.17 && high < 1.6)
  assert(contact >= 12)
  assert(landing >= -0.015 && landing < 0.04)
})
test('Crystal’s heels and calves reach the quilt and the light bake covers every vertex', () => {
  let count = 0
  const support = [Infinity, Infinity, Infinity, Infinity]
  placeCrystal((g, s, x, y, z) => {
    const pos = g.attributes.position
    count += pos.count
    for (let i = 0; i < pos.count; i++) {
      const px = x + pos.getX(i),
        py = y + pos.getY(i),
        pz = z + pos.getZ(i)
      if (pz < 2.93 || pz > 3.31) continue
      if (pz > 3.05 && pz < 3.18) continue
      const id = (px < 1.025 ? 0 : 1) + (pz > 3.18 ? 2 : 0)
      support[id] = Math.min(support[id], py - compressQuilt(px, pz, 0.706))
    }
  })
  assert.equal(count, statSync('game/public/room/crystal-light.bin').size)
  for (const delta of support) assert(Math.abs(delta) < 0.004, delta)
})

test('Rosie’s actual face keeps four normalised influences and both UV islands after subdivision', async () => {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
  const { dressRosie, joinFace } = await import('../game/src/room/rosie.ts')
  const data = gunzipSync(readFileSync(dir + 'rosie-rigged.bin'))
  const end = 20 + data.readUInt32LE(12)
  const gltf = JSON.parse(data.subarray(20, end))
  const primitive = gltf.meshes
    .flatMap((m) => m.primitives)
    .find((p) => gltf.materials[p.material].name === 'rosie_face')
  // Decode just the interleaved accessors, without a browser image decoder.
  const parser = new GLTFLoader()
  const doc = {
    asset: gltf.asset,
    accessors: gltf.accessors,
    bufferViews: gltf.bufferViews,
    buffers: gltf.buffers,
  }
  const bytes = Buffer.from(JSON.stringify(doc))
  const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4, 32)
  const buffer = Buffer.concat([
    data.subarray(0, 20),
    bytes,
    padding,
    data.subarray(end),
  ])
  buffer.writeUInt32LE(buffer.length, 8)
  buffer.writeUInt32LE(bytes.length + padding.length, 12)
  const { parser: reader } = await parser.parseAsync(
    buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.length),
    '',
  )
  const m = new SkinnedMesh(
    undefined,
    new MeshLambertMaterial({ name: 'rosie_face' }),
  )
  for (const [key, attr] of Object.entries({
    POSITION: 'position',
    TEXCOORD_0: 'uv',
    JOINTS_0: 'skinIndex',
    WEIGHTS_0: 'skinWeight',
  }))
    m.geometry.setAttribute(
      attr,
      await reader.getDependency('accessor', primitive.attributes[key]),
    )
  m.geometry.setIndex(await reader.getDependency('accessor', primitive.indices))
  const torso = gltf.meshes
    .flatMap((m) => m.primitives)
    .find((p) => gltf.materials[p.material].name === 'rosie_body')
  const body = new Mesh().geometry
  body.setAttribute(
    'position',
    await reader.getDependency('accessor', torso.attributes.POSITION),
  )
  body.setIndex(await reader.getDependency('accessor', torso.indices))
  const faces = (m.geometry.index.count + body.index.count) / 3
  joinFace(m.geometry, body)
  const joined = m.geometry.index.count / 3
  assert.equal(joined, 920)
  assert.equal(joined + body.index.count / 3, faces)
  const original = m.geometry.attributes.uv
  m.normalizeSkinWeights()
  dressRosie(m)
  const g = m.geometry,
    w = g.attributes.skinWeight,
    uv = g.attributes.uv
  assert.equal(g.index.count / 3, joined * 16)
  for (let i = 0; i < original.count; i++) {
    assert.equal(uv.getX(i), original.getX(i))
    assert.equal(uv.getY(i), original.getY(i))
  }
  const blink = g.morphAttributes.position[0]
  const sides = new Set()
  for (let i = 0; i < w.count; i++) {
    assert(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) < 1e-5)
    if (blink.getY(i) !== 0) sides.add(Math.sign(g.attributes.position.getX(i)))
  }
  assert.equal(sides.size, 2)
  // UV islands stay separate but no longer create a centre lighting seam.
  const { position: p, normal: n } = g.attributes
  const seams = new Map()
  let shared = 0,
    tip = 0
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)]
      .map((x) => Math.round(x * 1e5))
      .join(',')
    const j = seams.get(key)
    if (j !== undefined && Math.abs(uv.getY(i) - uv.getY(j)) > 0.01) {
      const a = new Vector3().fromBufferAttribute(n, i)
      const b = new Vector3().fromBufferAttribute(n, j)
      assert(a.distanceTo(b) < 1e-5)
      shared++
    }
    seams.set(key, i)
    if (p.getZ(i) > p.getZ(tip)) tip = i
  }
  assert(shared > 10)
  assert(p.getY(tip) > 1.45 && p.getY(tip) < 1.48)
  assert(p.getZ(tip) < 0.18)
})

test('The three portraits taper above the temples and meet at a single crown', async () => {
  const { likeness } = await import('../game/src/cid/likeness.ts')
  const { sections } = await import('../game/src/cid/moretti.ts')
  const halfWidths = {}
  for (const role of ['mark', 'victor', 'stewart']) {
    const fit = likeness(role)
    const width = (h) =>
      fit(
        Math.PI / 2,
        sections.find((s) => s[0] === h),
      ).x
    const cap = sections.at(-1)
    const peak = fit(0, cap)
    for (let i = -56; i <= 56; i++) {
      const p = fit((i * Math.PI) / 56, cap)
      assert(Math.hypot(p.x - peak.x, p.y - peak.y, p.z - peak.z) < 0.001)
    }
    assert(width(104) < 0.82 * width(18))
    assert(width(-97) < width(-21))
    halfWidths[role] = width(18)
  }
  assert(halfWidths.victor < halfWidths.mark)
  assert(halfWidths.mark < halfWidths.stewart)
})

test('Grey Street constables hold the same line on arrival and return and leave the approved uniform untouched', async () => {
  const { cast } = await import('../game/src/room/chapter.ts')
  const { groundY } = await import('../game/src/room/layout.ts')
  const scene = new Group()
  const joey = actor('moretti')
  const uniform = joey.children.find((m) => m.material?.name.endsWith('_body'))
  const original = uniform.geometry.attributes.position.array.slice()
  const duty = cast(scene, joey, new Texture(), new Texture())
  const actors = scene.children.filter((m) => m.isGroup)
  assert.equal(actors.length, 2)
  const tape = scene.getObjectByName('Police line')
  const pos = tape.geometry.attributes.position
  const v = new Vector3()
  const soles = actors.map((actor) => {
    const body = actor.children.find((m) => m.material?.name.endsWith('_body'))
    assert.notEqual(body.geometry, uniform.geometry)
    assert.notEqual(body.skeleton, uniform.skeleton)
    return body.skeleton.getBoneByName('foot_l')
  })
  const first = []
  for (const departing of [false, true]) {
    for (let i = 0; i <= 36; i++) {
      const x = departing ? 7 + i * 0.25 : 16 - i * 0.25
      duty.update({ x, z: 1, level: 'ground' }, true, departing, 0.05, true)
      const low = Math.min(
        ...Array.from(
          { length: pos.count },
          (_, i) => pos.getY(i) - groundY + 2.55,
        ),
      )
      if (i === 0) assert(low < 1.13)
      // Moretti reaches the tape ahead of Miller on the way in.
      if (x >= 10.25 && x <= 12.68)
        assert(low > 1.85, `clearance ${low} at ${x}`)
      for (const [j, officer] of actors.entries()) {
        const foot = soles[j].getWorldPosition(v)
        first[j] ??= foot.clone()
        assert(foot.distanceTo(first[j]) < 1e-5)
        const wrist = officer.getObjectByName(j ? 'hand_r' : 'hand_l')
        wrist.getWorldPosition(v)
        const end = new Vector3()
        const distances = [0, 32].map((k) =>
          end
            .fromBufferAttribute(pos, k)
            .lerp(new Vector3().fromBufferAttribute(pos, k + 33), 0.5)
            .distanceTo(v),
        )
        assert(Math.min(...distances) < 0.118)
      }
    }
  }
  duty.update({ x: 1, z: 1, level: 'ground' }, false, false, 0, false)
  assert(actors.every((m) => !m.visible))
  assert(!tape.visible)
  duty.dispose()
  assert(actors.every((m) => !m.parent))
  assert.deepEqual(uniform.geometry.attributes.position.array, original)
})

test('Principal rigs and likenesses stay pinned, including Ken’s daytime pub projection', () => {
  // Keep the cast independent of background and supporting role changes.
  const approved = {
    'chapter/mark.bin':
      '9484ce2ad35fd51507a8b17147bceba9286f87dc94f1a3a1e92389daab42a5c5',
    'chapter/mark.webp':
      'a9ddfd04ce4f01b0a364fde090f553964c542f47364ed099e9f8be3e59991cc8',
    'chapter/victor.bin':
      'd276784ad522b6e27260eec097199016debef09cd254ae9226a015125bb6622f',
    'chapter/victor.webp':
      '2562c80b60fbe59a253f8c69c47684c9cd74dab086017451f1ab3fa2539ca027',
    'chapter/stewart.bin':
      'acd0ba661f79daf2e2e39f268190df5b1e0ab4fcf60367e98f08903d6c47916c',
    'chapter/stewart.webp':
      'd5935e53029eb550eae7bbb19ab9d9ac44fa764f364ae3ba67d5ba7d6f3c9de2',
    'chapter/rosie-rigged.bin':
      '58c38f0f294b84a14b8c06b9ea13e7e37206668977fdad73d37ddf55824f1a6e',
    'chapter/knit.webp':
      'eff7969131da2303f48c075ff74212c160a2c71a4991836bbececa0e2e197702',
    'room/crystal-sheet.webp':
      '5bc8a24ae89ca5f296f94f31d77abefa5072fc11bacda86515f6a552f879a506',
    'room/crystal-light.bin':
      'f931fe6ea7d1fe079bcee7e245d042afd379e6e13fb50616a335fae92cb294cb',
  }
  for (const [path, sum] of Object.entries(approved)) {
    assert.equal(
      createHash('sha256')
        .update(readFileSync('game/public/' + path))
        .digest('hex'),
      sum,
      path,
    )
  }
})

test('Joey holds the same runner down to Miller’s right and looks up without releasing him', () => {
  const rakov = actor('victor')
  const joey = actor('moretti')
  const pose = chasePose(rakov, new Mesh(undefined, new MeshBasicMaterial()))
  const pair = custody(rakov, joey)
  const at = (actor, bone) =>
    actor.getObjectByName(bone).getWorldPosition(new Vector3())
  pair.land(21)
  assert(!joey.visible)
  for (const m of [22.7, 23, 24, 24.5, 25]) {
    pose(m, 1, 0.08)
    pair.land(m)
  }
  assert(joey.visible)
  const eye = new Vector3(gate.x, 1.76, -16.842)
  const head = joey.getObjectByName('head')
  const gaze = () =>
    -head
      .getWorldDirection(new Vector3())
      .dot(eye.clone().sub(at(joey, 'head')).normalize())
  // The cast geometry is offset from its original bones. Check the actual
  // bind-space centres at the cuff as the palm rotates onto the jacket.
  function checkWrists(man) {
    const body = man.children.find((m) => m.material?.name.endsWith('_body'))
    man.updateMatrixWorld(true)
    const skin = (name, point) => {
      const bone = man.getObjectByName(name)
      const i = body.skeleton.bones.indexOf(bone)
      return point
        .applyMatrix4(body.bindMatrix)
        .applyMatrix4(body.skeleton.boneInverses[i])
        .applyMatrix4(bone.matrixWorld)
    }
    for (const [id, sign] of [
      ['l', -1],
      ['r', 1],
    ]) {
      const cuff = skin(
        'arm_' + id + '_1',
        new Vector3(sign * 0.28, 0.938, -0.014),
      )
      const palm = skin('hand_' + id, new Vector3(sign * 0.283, 0.938, -0.022))
      assert(cuff.distanceTo(palm) < 0.005)
    }
  }
  checkWrists(rakov)
  const down = gaze()
  for (const t of [0, 0.4, 0.7, 1, 2.6]) {
    pair.hold(t / 0.65, t)
    checkWrists(joey)
    assert(at(joey, 'hand_r').distanceTo(at(rakov, 'hand_l')) < 0.09)
  }
  assert(gaze() > 0.9 && gaze() > down + 0.3)
  // The head should settle back between the shoulders as he straightens.
  assert(head.position.z > 0 && head.position.y < 0.68)
  assert(at(joey, 'leg_r_1').distanceTo(at(joey, 'hand_r')) > 0.25)
  const face = joey.children.find((m) => m.material?.name === 'moretti_face')
  const smile = face.morphTargetDictionary.smile
  assert.equal(face.morphTargetInfluences[smile], 0)
  pair.hold(1, 1.94, 1)
  assert(face.morphTargetInfluences[0] > 0.9)
  assert.equal(face.morphTargetInfluences[smile], 1)
  const delta = face.geometry.morphAttributes.position[smile]
  const p = face.geometry.attributes.position
  const corners = [0, 0]
  for (let i = 0; i < p.count; i++) {
    if (
      Math.abs(p.getY(i) - 1.595) < 0.01 &&
      Math.abs(Math.abs(p.getX(i)) - 0.028) < 0.006
    ) {
      const side = Number(p.getX(i) > 0)
      corners[side] = Math.max(corners[side], delta.getY(i))
    }
    if (p.getY(i) < 1.55 || p.getY(i) > 1.68) assert.equal(delta.getY(i), 0)
  }
  for (const rise of corners) assert(rise > 0.004 && rise < 0.009)
  assert(at(joey, 'hand_r').distanceTo(at(rakov, 'hand_l')) < 0.09)
  assert(at(joey, 'leg_l_1').y < 0.09)
  for (const man of [joey, rakov]) {
    man.updateMatrixWorld(true)
    const foot = { foot_l: Infinity, foot_r: Infinity }
    if (man === rakov) foot.head = Infinity
    const v = new Vector3()
    man.traverse((mesh) => {
      if (!mesh.isSkinnedMesh) return
      const ids = mesh.geometry.attributes.skinIndex
      for (let i = 0; i < ids.count; i++) {
        const name = mesh.skeleton.bones[ids.getX(i)].name
        if (!(name in foot)) continue
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)
        foot[name] = Math.min(foot[name], v.y)
      }
    })
    for (const y of Object.values(foot)) assert(Math.abs(y + 0.04) < 0.03)
  }
  for (const aspect of [390 / 844, 1024 / 768, 1200 / 675, 844 / 390]) {
    const cam = new PerspectiveCamera(
      aspect < 0.8 ? 67 : aspect > 2 ? 52 : 58,
      aspect,
      0.035,
      50,
    )
    cam.position.copy(eye)
    for (const view of [laneView, custodyView]) {
      cam.rotation.set(view.pitch, view.yaw, 0, 'YXZ')
      cam.updateMatrixWorld()
      const found = view === custodyView
      assert.equal(inSight(view.yaw, view.pitch, aspect), found)
      for (const joint of [
        at(joey, 'head'),
        at(rakov, 'head'),
        at(joey, 'hand_r'),
      ]) {
        const { x, y, z } = joint.project(cam)
        assert.equal(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1, found)
      }
    }
  }
})

test('Stewart can blink while answering and keeps his jaw still during Miller’s accusation', () => {
  const ken = actor('stewart')
  const react = expression(ken)
  const face = ken.children.find((o) => o.material?.name.endsWith('_face'))
  const weights = face.morphTargetInfluences
  assert.equal(weights.length, 3)
  weights[0] = 0.7
  react(0.75, 'rakov')
  assert.equal(weights[1], 0)
  const finish = startLine(
    '/voices/stage2/4.09.mp3',
    { currentTime: 0 },
    {
      sampleRate: 44100,
      getChannelData: () => new Float32Array(4096).fill(0.2),
    },
  )
  react(0.75, 'rakov')
  finish()
  assert.equal(weights[0], 0.7)
  assert(weights[1] > 0 && weights[2] > 0.5)
  react(0.75, 'office')
  assert.equal(weights[1], 0)
  assert.equal(weights[2], 1)
  for (const morph of face.geometry.morphAttributes.position.slice(1)) {
    assert(morph.array.every(Number.isFinite))
    for (let i = 0; i < morph.count; i++) {
      if (face.geometry.attributes.position.getY(i) < 1.5)
        assert.equal(new Vector3().fromBufferAttribute(morph, i).length(), 0)
    }
  }
})
