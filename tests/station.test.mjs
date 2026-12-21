import test from 'node:test'
import assert from 'node:assert/strict'
import { Save } from '../game/src/core/save.ts'
import {
  investigation,
  lookup,
  order,
  records,
  tasks,
} from '../game/src/cid/progress.ts'
import {
  open,
  path,
  clear,
  points,
  spawn,
  visible,
} from '../game/src/cid/layout.ts'

function fresh() {
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => data.get(k),
      setItem: (k, v) => data.set(k, v),
      removeItem: (k) => data.delete(k),
    },
  })
  return new Save()
}
test('Terminal lookups unlock only on evidence, even when typed', () => {
  const s = fresh()
  s.completeScene('scene1', ['frame', 'diary', 'hammer'])
  let c = investigation()
  assert.equal(c.file('mark'), false)
  assert.equal(c.file('victor'), false)
  assert.equal(c.finish(), false)
  c.file('hammerIn')
  assert.equal(lookup('beckham, crystal', c.done), 'crystal')
  assert.equal(lookup('2', c.done), undefined)
  c.file('coffee')
  assert(!c.file('prints'))
  c.file('crystal')
  c = investigation()
  assert.equal(c.next(), 'prints')
  assert(c.file('prints'))
  assert(!c.file('prints'))
  assert.equal(lookup('Rakov', c.done), 'victor')
  assert.equal(lookup('victor rakov', c.done), 'victor')
  c.file('victor')
  assert(!c.file('statement'))
  c.file('venues')
  c.file('identified')
  assert.equal(lookup('Mark', c.done), undefined)
  assert.equal(c.finish(), false)
  c.file('statement')
  assert.equal(lookup('Mark', c.done), 'mark')
  assert.match(records.mark.join(' '), /no criminal record/i)
  assert.equal(c.finish(), false)
  c.file('mark')
  assert.equal(c.site, 'exit')
  assert(c.finish())
  const original = s.read()
  assert.deepEqual(original.completed, ['scene1', 'scene2'])
  assert.equal(original.current, 'scene3')
  assert(
    original.evidence.includes('cid.mark') &&
      original.evidence.includes('frame'),
  )
  const replay = investigation()
  assert.equal(replay.done.size, 0)
  for (const task of order) assert(replay.file(task))
  assert(replay.finish())
  assert.deepEqual(s.read(), original)
})
test('A review on a fresh device keeps the campaign untouched', () => {
  const s = fresh()
  const preview = investigation()
  assert.equal(preview.clues.length, 10)
  for (const task of order) assert(preview.file(task))
  assert(preview.finish())
  assert.equal(s.read(), undefined)
})
test('Guided walking reaches every station from each stop without crossing furniture', () => {
  assert(open(spawn))
  for (const [id, q] of Object.entries(points)) {
    assert(open(q.at))
    assert(visible(q.at, id))
    for (const p of [spawn, ...Object.values(points).map((k) => k.at)]) {
      let last = p
      for (const next of path(p, q.at)) {
        assert(clear(last, next))
        last = next
      }
      assert.deepEqual(last, q.at)
    }
  }
  assert(!visible(spawn, 'guest'))
  assert(!open({ x: 0, z: -2 }))
  assert(!open({ x: 2.17, z: 2 }))
})

test('Mark gives his occupation in person', () => {
  assert.doesNotMatch(tasks.identified[2], /Espy|bouncer|the door/i)
  assert.match(tasks.statement[2], /work the door at the Espy/i)
  assert.doesNotMatch(records.mark.join(' '), /Espy|bouncer|the door/i)
})

test('Interview preview protects both the campaign and the full chapter preview', () => {
  const s = fresh()
  const general = investigation(s)
  general.file('hammerIn')
  s.completeScene('scene1', ['frame', 'diary', 'hammer'])
  const initial = s.read()
  const scene = investigation(s, true)
  assert.equal(scene.site, 'guest')
  assert.equal(scene.next(), 'statement')
  assert(!scene.file('mark'))
  assert(scene.file('statement'))
  assert(scene.file('mark'))
  assert(scene.finish())
  assert.deepEqual(s.read(), initial)
  assert.equal(investigation(s, true).next(), 'statement')
  s.clear()
  assert.equal(investigation(s).next(), 'crystal')
})
