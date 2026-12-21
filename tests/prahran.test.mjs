import assert from 'node:assert/strict'
import test from 'node:test'
import { route, open, gate, spawn, lead } from '../game/src/prahran/layout.ts'

test('Guidance can resume from anywhere accessible, without crossing the house or fence', () => {
  for (let x = -4; x <= 4.7; x += 0.2)
    for (let z = -16.55; z <= 7.2; z += 0.2) {
      if (!open({ x, z })) continue
      let from = { x, z }
      for (const to of route(from)) {
        for (let i = 1; i <= 48; i++) {
          const step = {
            x: from.x + ((to.x - from.x) * i) / 48,
            z: from.z + ((to.z - from.z) * i) / 48,
          }
          assert(open(step), JSON.stringify({ from, to, step }))
        }
        from = to
      }
      assert.deepEqual(from, gate)
    }
})
test('Rakov cannot clear the fence before the player reaches the yard', () => {
  assert.equal(lead(spawn), 0)
  assert(lead({ x: 2.5, z: 4.4 }) > 0)
  assert(lead({ x: 2.5, z: -10 }) < 17)
  assert.equal(lead(gate), 25)
  assert(!open({ x: 1, z: 4 }))
  assert(!open({ x: 0, z: -1 }))
  assert(!open({ x: -1.51, z: -17 }))
})
