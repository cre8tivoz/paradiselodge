import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BoxGeometry,
  CylinderGeometry,
  PlaneGeometry,
  Raycaster,
  Mesh,
  MeshBasicMaterial,
  DoubleSide,
  Vector3,
} from 'three'
import { kitchen, hallway, parlour } from '../game/src/room/domestic.ts'
import {
  eye,
  groundY,
  targets,
  viewpoints,
  diary,
  rosie,
} from '../game/src/room/layout.ts'

function geometry(...build) {
  const parts = []
  const material = new MeshBasicMaterial({ side: DoubleSide })
  function add(g, [sheet], x, y, z, angle = 0) {
    const mesh = new Mesh(g, material)
    mesh.name = sheet
    mesh.rotation.y = angle
    mesh.position.set(x, y, z)
    mesh.updateMatrixWorld()
    parts.push(mesh)
  }
  const kit = {
    add,
    block(s, x, y, z, w, h, d, angle = 0) {
      add(new BoxGeometry(w, h, d), s, x, y, z, angle)
    },
    pole(s, x, y, z, r, h, b = r) {
      add(new CylinderGeometry(r, b, h, 8), s, x, y, z)
    },
    round(s, x, y, z, w, h = w, d = w) {
      add(new BoxGeometry(2 * w, 2 * h, 2 * d), s, x, y, z)
    },
    rod() {},
    grid(s, w, h, point) {
      const g = new PlaneGeometry(1, 1, w, h)
      const { position, uv } = g.attributes
      for (let i = 0; i < uv.count; i++)
        position.setXYZ(i, ...point(uv.getX(i), 1 - uv.getY(i)))
      add(g, s, 0, 0, 0)
    },
  }
  for (const fn of build) fn(kit)
  return parts
}
test('both edges of the back door route see through the kitchen and hall at eye height', () => {
  const parts = geometry(kitchen, hallway)
  for (const z of [0.42, 1, 1.58]) {
    const ray = new Raycaster(
      new Vector3(-7.47, groundY + eye, z),
      new Vector3(1, 0, 0),
      0,
      9,
    )
    assert.equal(ray.intersectObjects(parts).length, 0)
  }
})
test('the guided diary sightline lands on the handwritten page and the lamps stay clear of Rosie', () => {
  const parts = geometry(parlour)
  for (const id of [diary, rosie]) {
    const { x, z } = viewpoints[id]
    const from = new Vector3(x, groundY + eye, z)
    const delta = new Vector3(...targets[id]).sub(from)
    const ray = new Raycaster(
      from,
      delta.clone().normalize(),
      0,
      delta.length() + 0.05,
    )
    const hit = ray.intersectObjects(parts)[0]
    if (id === diary) assert.equal(hit?.object.name, 'diary')
    else assert.equal(hit, undefined)
  }
})
test('new material crops remain on one atlas tile and away from the centre seam', () => {
  const meshes = geometry(kitchen, parlour).filter((m) => m.name === 'domestic')
  assert(meshes.length > 0)
  for (const { geometry: g } of meshes) {
    const a = g.attributes.uv
    for (const axis of ['getX', 'getY']) {
      const values = Array.from({ length: a.count }, (_, i) => a[axis](i))
      const min = Math.min(...values),
        max = Math.max(...values)
      assert(min > 0 && max < 1 && (max < 0.5 || min > 0.5))
    }
  }
})
