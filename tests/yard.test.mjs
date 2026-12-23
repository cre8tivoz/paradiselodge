import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BoxGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
} from 'three'
import { rearGarden } from '../game/src/room/yard.ts'
import { laneGate, shed } from '../game/src/room/outbuildings.ts'
import {
  eye,
  gate,
  groundY,
  hammer,
  targets,
  viewpoints,
} from '../game/src/room/layout.ts'

// Use the live dimensions, including the turns of the gate and its braces.
function structure(build) {
  const parts = []
  const mat = new MeshBasicMaterial({ side: DoubleSide })
  function add(g, [sheet], x, y, z, yaw = 0) {
    const mesh = new Mesh(g, mat)
    mesh.name = sheet
    mesh.rotation.y = yaw
    mesh.position.set(x, y, z)
    mesh.updateMatrixWorld()
    parts.push(mesh)
  }
  build({
    add,
    block(s, x, y, z, w, h, d, yaw) {
      add(new BoxGeometry(w, h, d), s, x, y, z, yaw)
    },
    pole() {},
    rod() {},
  })
  return parts
}
function look(id, point, meshes) {
  const { x, z } = viewpoints[id]
  const origin = new Vector3(x, groundY + eye, z)
  const delta = new Vector3(...point).sub(origin)
  const distance = delta.length()
  const hits = new Raycaster(
    origin,
    delta.normalize(),
    0,
    distance,
  ).intersectObjects(meshes)
  return hits
}
test('the hammer is in front of the shed and clear of the chicken wire', () => {
  const parts = structure(shed)
  assert.equal(look(hammer, targets[hammer], parts).length, 0)
  assert.equal(
    look(hammer, [-11.82, -3.02, 1.88], parts)[0]?.object.name,
    'weathering',
  )
})
test('the gate stands ajar beyond the walking limit, with a view into the lane', () => {
  const parts = structure(laneGate)
  const h = groundY + 1.2
  const leaf = look(gate, [-16.6, h, 6.51], parts)
  assert.ok(leaf.length)
  assert.ok(leaf[0].point.x < -15.05)
  assert.equal(look(gate, [-16.6, h, 5.71], parts).length, 0)
})
test('the return hedge stays outside the rear stair handrails', () => {
  let count = 0
  rearGarden({
    block() {},
    pole() {},
    rod() {},
    add(g, [sheet], x, y, z, yaw = 0) {
      if (sheet !== 'hedge' || x < -9.38) return
      g.rotateY(yaw).translate(x, y, z)
      g.computeBoundingBox()
      assert.ok(g.boundingBox.min.z - 0.04 > 6.755)
      count++
    },
  })
  assert.ok(count)
})
