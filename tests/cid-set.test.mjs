import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, PlaneGeometry, Scene, Texture } from 'three'
import { colour, finishes, timber } from '../game/src/cid/finishes.ts'
import { points } from '../game/src/cid/layout.ts'

test('CID timber grain follows the long axis and continues across adjacent drawers', () => {
  const left = new BoxGeometry(0.6, 0.21, 0.04)
  const right = left.clone().translate(0.6, 0, 0)
  const upright = new BoxGeometry(0.05, 1.2, 0.05)
  for (const g of [left, right, upright]) colour(g, timber())
  function front(g) {
    const { position: p, uv, normal: n } = g.attributes
    const vertices = []
    for (let i = 0; i < n.count; i++) {
      if (n.getZ(i) === 1)
        vertices.push({
          x: p.getX(i),
          y: p.getY(i),
          u: uv.getX(i),
          v: uv.getY(i),
        })
    }
    return vertices.sort((a, b) => a.x - b.x || a.y - b.y)
  }
  const a = front(left),
    b = front(right),
    c = front(upright)
  for (let i = 0; i < 2; i++) {
    assert(Math.abs(a[i + 2].u - b[i].u) < 1e-6)
    assert(Math.abs(a[i + 2].v - b[i].v) < 1e-6)
  }
  assert.equal(a[0].u, a[1].u)
  assert.notEqual(a[0].v, a[1].v)
  assert.equal(c[0].v, c[1].v)
  assert.notEqual(c[0].u, c[1].u)
})

test('CID fittings batch by surface and only the timber picks up specular light', async () => {
  const scene = new Scene()
  const batch = await finishes({ loadAsync: async () => new Texture() })
  for (let i = 0; i < 5; i++) {
    for (const f of [timber(), { surface: 'carpet', tint: 0xffffff }, 'tube']) {
      batch.add(new PlaneGeometry(1, 1).translate(i, 0, 0), f)
    }
  }
  batch.install(scene)
  assert.equal(scene.children.length, 3)
  const floor = scene.getObjectByName('CID carpet')
  assert.equal(floor.castShadow, false)
  assert.equal(floor.receiveShadow, true)
  assert(floor.material.isMeshLambertMaterial)
  assert(scene.getObjectByName('CID walnut').material.isMeshPhongMaterial)
  assert(scene.getObjectByName('CID tube').material.isMeshBasicMaterial)
})

test('The intake and local board headings fit the narrowest landscape vertical view', () => {
  for (const [site, top, depth] of [
    ['hatch', 2.067, 1.62],
    ['board', 2.248, 1.28],
  ]) {
    const {
      target: [x, y, z],
      at,
    } = points[site]
    const pitch = Math.atan2(y - 1.57, Math.hypot(at.x - x, at.z - z))
    const heading = Math.atan2(top - 1.57, depth)
    assert(heading - pitch < (26 * Math.PI) / 180, site)
  }
})
