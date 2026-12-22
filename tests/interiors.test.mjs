import test from 'node:test'
import assert from 'node:assert/strict'
import { foyer, staircase } from '../game/src/room/interiors.ts'
import { height, move, stepsTo, viewpoints } from '../game/src/room/layout.ts'

test('both edges of the main flight clear the rails and the leadlight sill', () => {
  for (const side of [-1, 1]) {
    const p = { ...viewpoints[12], yaw: 0 }
    move(p, 0, 2)
    assert.equal(p.level, 'inner')
    move(p, side * 1.5, 0)
    assert(Math.abs(p.x + 2.91) < 0.39)
    move(p, 0, 6)
    assert.equal(p.level, 'upper')
    assert(p.z >= -5.69 && p.z < -5.3)
    assert(stepsTo(p, viewpoints[13]).length)
    move(p, 0, -7)
    assert.equal(p.level, 'ground')
    assert(stepsTo(p, viewpoints[11]).length)
  }
})

test('pressed metal stops at the well and the runner follows all twenty treads', () => {
  const tiles = [],
    treads = []
  const kit = {
    block() {},
    pole() {},
    rod() {},
    add(g, [sheet], x, y, z) {
      if (sheet !== 'interiors') return
      g.translate(x, y, z)
      g.computeBoundingBox()
      const bounds = g.boundingBox
      if (g.attributes.uv.getY(0) < 0.5) tiles.push(bounds)
      else if (x === -2.91 && bounds.max.y - bounds.min.y < 0.001)
        treads.push(bounds)
    },
  }
  foyer(kit)
  staircase(kit)
  assert(tiles.length > 0)
  assert(!tiles.some((b) => b.min.x < -2.17 && b.max.x > -3.65 && b.min.z < 0))
  assert.equal(treads.length, 20)
  for (const [i, b] of treads.entries()) {
    const z = -0.1 - (i + 1) * 0.2375
    const h = height({ level: 'inner', x: -2.91, z })
    assert(Math.abs(b.max.y - h - 0.006) < 0.001)
    if (i) assert(b.max.z >= treads[i - 1].min.z)
  }
})
