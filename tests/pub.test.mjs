import assert from 'node:assert/strict'
import test from 'node:test'
import { Save } from '../game/src/core/save.ts'
import { finale, leads } from '../game/src/pub/case.ts'
import {
  open,
  route,
  spawn,
  distance,
  door,
  bar,
} from '../game/src/pub/layout.ts'

const handoff = {
  version: 1,
  current: 'scene5',
  completed: ['scene1', 'scene2', 'scene3', 'scene4'],
  evidence: ['diary', 'interview.name', 'cid.victor'],
}
class Store extends Save {
  constructor(initial) {
    super()
    this.data = initial
  }
  read() {
    return this.data
  }
  write(value) {
    this.data = value
  }
}
for (const first of leads)
  for (const second of leads.filter((k) => k !== first)) {
    test('Stewart, starting with ' + first + ' then ' + second, () => {
      const save = new Store(handoff)
      const c = finale(save)
      assert.equal(c.advance('office'), false)
      assert(c.advance('talk'))
      assert(c.advance(first))
      assert(!c.advance(first))
      assert(c.advance(second))
      assert(!c.advance('office'))
      assert(c.advance(leads.find((k) => ![first, second].includes(k))))
      for (const key of [
        'office',
        'fight',
        'catch',
        'arrest',
        'custody',
        'steps',
        'thanks',
        'room',
        'leave',
        'evening',
        'graham',
        'joe',
        'toast',
        'last',
      ]) {
        const reboot = finale(save)
        assert.deepEqual(reboot.choices, [key])
        assert.deepEqual(save.read().completed, handoff.completed)
        assert(reboot.advance(key))
      }
      const done = save.read()
      assert.deepEqual(done.completed, [...handoff.completed, 'scene5'])
      assert.deepEqual(done.evidence.slice(0, 3), handoff.evidence)
      const replay = finale(save)
      assert.equal(replay.campaign, false)
      assert(replay.advance('talk'))
      assert.deepEqual(save.read(), done)
    })
  }
test('a preview, a stale tab and a visit from an earlier chapter never roll back progress', () => {
  for (const prev of [
    undefined,
    { ...handoff, current: 'scene3', completed: ['scene1', 'scene2'] },
  ]) {
    const save = new Store(prev)
    const c = finale(save)
    while (c.choices.length) assert(c.advance(c.choices[0]))
    assert.deepEqual(save.read(), prev)
  }
  const save = new Store(handoff),
    first = finale(save),
    second = finale(save)
  first.advance('talk')
  first.advance('lighter')
  second.advance('talk')
  assert.deepEqual(finale(save).done, ['talk', 'lighter'])
})
test('the doorway, stools, pool table, office and both approach routes agree', () => {
  assert(open(spawn))
  assert(!open(door))
  assert(!open(bar))
  for (const p of [
    { x: 2, z: 0.2 },
    { x: 2.4, z: -1.4 },
    { x: -1, z: 1.88 },
    { x: 0.6, z: 4.5 },
    { x: 1.5, z: -3.7 },
  ])
    assert(!open(p))
  for (let x = -1; x < 3.2; x += 0.2)
    for (let z = -3.8; z < 6; z += 0.2) {
      if (!open({ x, z })) continue
      for (const chase of [false, true]) {
        let at = { x, z }
        for (const to of route(at, chase)) {
          for (let i = 0; i <= 50; i++) {
            const t = i / 50
            assert(
              open({
                x: at.x + (to.x - at.x) * t,
                z: at.z + (to.z - at.z) * t,
              }),
            )
          }
          at = to
        }
        assert(distance(at, chase ? door : bar) < (chase ? 1.85 : 2.7))
      }
    }
})
