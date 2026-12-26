import test from 'node:test'
import assert from 'node:assert/strict'
import { foyer, staircase } from '../game/src/room/interiors.ts'
import {
  corner,
  doors,
  height,
  inReach,
  move,
  sill,
  stepsTo,
  viewpoints,
} from '../game/src/room/layout.ts'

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

test('the stairwell and external corner stones stay behind the bedroom paper', async () => {
  const { buildChapter } = await import('../game/src/room/chapter.ts')
  const { verandah } = await import('../game/src/room/verandah.ts')
  const kit = {
    add() {},
    pole() {},
    rod() {},
    round() {},
    grid() {},
    block([sheet, kind], x, y, z, w, h, d, angle = 0) {
      // Inspect only the solid faces alongside the upper room. A coplanar
      // face can shimmer even when its centre is hidden by the open door.
      if (y + h / 2 <= 0 || y - h / 2 >= 3.18) return
      const across = Math.abs(Math.sin(angle)) > 0.99
      const dx = (across ? d : w) / 2,
        dz = (across ? w : d) / 2
      if (kind === 17 && z < 0 && x + dx > -2.3 && x - dx < -1.86) {
        assert(
          z + dz < -0.001,
          'stairwell projects into 1A at ' + [sheet, x, y, z],
        )
      }
      if (kind === 15 && x > 1.95 && z > 5.05) {
        assert(
          x - dx > 1.951 || z - dz > 5.051,
          'stonework projects through the bed corner',
        )
      }
    },
  }
  buildChapter(kit, () => {})
  verandah(kit)
})

test('Face the verandah lifts the view at the sill without walking backwards', () => {
  const print = viewpoints[sill]
  const exit = viewpoints[doors]
  assert.equal(exit.x, print.x)
  assert.equal(exit.z, print.z)
  assert(inReach(exit, doors))
  assert(exit.pitch > print.pitch)
  assert(Math.abs(exit.yaw - print.yaw) < (2 * Math.PI) / 180)
  const path = stepsTo(exit, viewpoints[corner])
  const threshold = path.findIndex((p) => p.x > 2.05)
  assert(threshold > 0)
  for (const [i, point] of path.slice(0, threshold + 1).entries()) {
    assert(point.x >= (path[i - 1] ?? exit).x)
    assert.equal(point.z, exit.z)
  }
})
