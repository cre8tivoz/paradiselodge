import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Object3D, Vector3 } from 'three'
import { stance } from '../game/src/cid/cast.ts'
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

for (const site of ['CID', 'Room 1A']) {
  test(`Joey turns with his shoulders and releases the look behind him in ${site}`, () => {
    const man = moretti()
    const pose =
      site === 'CID' ? stance(man, false, true) : morettiGait(man).stand
    man.position.set(-2.41, 0, -1.48)
    man.rotation.y = Math.PI + 0.66
    pose(0, 0, 1)
    const head = man.getObjectByName('head')
    const chest = man.getObjectByName('chest')
    const feet = ['foot_l', 'foot_r'].map((id) => man.getObjectByName(id))
    const planted = feet.map((foot) => foot.getWorldPosition(new Vector3()))
    const forward = (joint) => joint.getWorldDirection(new Vector3()).negate()
    const front = forward(man)
    const rad = Math.PI / 180
    let previous
    // Sweep through both sides of atan2's discontinuity with time held
    // constant, so this measures tracking independently of breathing.
    for (let degrees = 0; degrees <= 360; degrees++) {
      const bearing = man.rotation.y - Math.PI + degrees * rad
      pose(
        man.position.x + Math.sin(bearing),
        man.position.z + Math.cos(bearing),
        1,
      )
      const facing = forward(head)
      assert(facing.angleTo(forward(chest)) < 17 * rad, 'excessive neck twist')
      if (previous) assert(previous.angleTo(facing) < 2 * rad, 'visible snap')
      if (degrees >= 120 && degrees <= 240)
        assert(facing.angleTo(front) < 7 * rad, 'tracking behind')
      if (degrees === 45 || degrees === 315) {
        const sign = degrees === 45 ? 1 : -1
        assert(
          sign * chest.rotation.y > 0.18 && sign * head.rotation.y > 0.12,
          'uncoordinated turn',
        )
      }
      for (const [i, foot] of feet.entries())
        assert(
          foot.getWorldPosition(new Vector3()).distanceTo(planted[i]) < 1e-6,
        )
      previous = facing
    }
  })
}
