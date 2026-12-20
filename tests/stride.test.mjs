import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Object3D, Vector3 } from 'three'
import { morettiGait } from '../game/src/room/stride.ts'
import { groundY } from '../game/src/room/layout.ts'

// Use the shipped skeleton, without needing a renderer or a texture loader.
function moretti() {
  const b = gunzipSync(readFileSync('game/public/chapter/moretti.bin'))
  const { nodes } = JSON.parse(
    b.subarray(20, 20 + b.readUInt32LE(12)).toString(),
  )
  function joint(i) {
    const data = nodes[i],
      bone = new Object3D()
    bone.name = data.name
    if (data.translation) bone.position.fromArray(data.translation)
    if (data.rotation) bone.quaternion.fromArray(data.rotation)
    for (const child of data.children ?? []) bone.add(joint(child))
    return bone
  }
  return joint(nodes.findIndex((n) => n.name === 'moretti_root'))
}
test('Moretti shifts his weight over each planted shoe without sliding on the stairs', () => {
  const man = moretti(),
    gait = morettiGait(man)
  const joint = (id) => man.getObjectByName(id).getWorldPosition(new Vector3())
  for (let i = 0; i < 17; i++) {
    let first
    for (let k = 0; k < 32; k++) {
      const x = 9.61 - (i + k / 32) * 0.33
      gait.walk(x, 0.53)
      const foot = joint(i % 2 === 0 ? 'foot_l' : 'foot_r')
      first ??= foot
      assert(foot.distanceTo(first) < 0.001)
      assert(Math.abs(foot.y - (groundY - 0.15 * (16 - i) + 0.071)) < 0.001)
      if (k === 16) {
        const hip = joint('hips')
        assert(Math.abs(hip.z - foot.z) < 0.08)
        assert(joint('head').x < hip.x)
      }
    }
  }
  gait.stand(0, 1, 1)
  assert(Math.abs(joint('foot_l').y - joint('foot_r').y) < 0.005)
})
