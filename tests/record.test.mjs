import test from 'node:test'
import assert from 'node:assert/strict'
import { Save } from '../game/src/core/save.ts'
import { record } from '../game/src/interview/record.ts'

function slot() {
  const bytes = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => bytes.get(k),
      setItem: (k, v) => bytes.set(k, v),
      removeItem: (k) => bytes.delete(k),
    },
  })
  return new Save()
}
const start = ['hammer', 'temple', 'arrival', 'search', 'who', 'pressure']
const rest = ['name', 'blackmail', 'filed']
const room = ['needle', 'frame', 'sling', 'sill', 'diary']
test('A chase save resumes at the table and the chapter ends only on Miller’s reply to Joey', () => {
  const save = slot()
  const clues = ['diary', 'hammer', 'cid.statement', 'prahran.custody']
  for (const scene of ['scene1', 'scene2', 'scene3'])
    save.completeScene(scene, clues)
  const r = record(save)
  assert.equal(r.ask('name'), false)
  for (const t of start) assert(r.ask(t))
  assert.equal(r.ask('temple'), false)
  assert(r.ask('needle'))
  assert.equal(r.ask('name'), false)
  const resumed = record(save)
  assert.deepEqual(resumed.choices, ['sill', 'sling', 'frame', 'diary'])
  assert.equal(resumed.finish(), false)
  for (const t of [...room.slice(1), ...rest]) {
    assert(resumed.ask(t))
    assert.equal(save.read().current, 'scene4')
    if (t !== 'filed') assert(!resumed.finish())
  }
  assert(record(save).finish())
  const final = save.read()
  assert.equal(final.current, 'scene5')
  assert.deepEqual(final.completed, ['scene1', 'scene2', 'scene3', 'scene4'])
  for (const clue of [...clues, 'interview.name'])
    assert(final.evidence.includes(clue))
  const replay = record(save)
  for (const t of [...start, ...room, ...rest]) assert(replay.ask(t))
  assert(replay.finish())
  assert.deepEqual(save.read(), final)
})
test('Direct visits cannot overwrite a Lodge or CID save', () => {
  const save = slot()
  const before = save.completeScene('scene1', ['frame'])
  const preview = record(save)
  for (const t of [...start, ...room, ...rest]) assert(preview.ask(t))
  assert(preview.finish())
  assert.deepEqual(save.read(), before)
})
test('All 120 photo orders withhold Stewart until the last print turns', () => {
  const save = slot()
  function check(order, left) {
    if (left.length) {
      for (const t of left)
        check(
          [...order, t],
          left.filter((v) => v !== t),
        )
      return
    }
    const r = record(save)
    for (const key of start) assert(r.ask(key))
    for (const key of order) {
      assert(!r.ask('name'))
      assert(r.ask(key))
      assert(!r.ask(key))
    }
    assert.deepEqual(r.choices, ['name'])
  }
  check([], room)
})
test('An older unfinished interview keeps the hammer and injury without carrying over the old confession', () => {
  const save = slot()
  save.completeScene('scene3', [
    'hammer',
    'interview.hammer',
    'interview.temple',
    'interview.staged',
    'interview.search',
    'interview.name',
  ])
  const r = record(save)
  assert.deepEqual(r.choices, ['arrival'])
  assert(r.ask('arrival'))
  assert.deepEqual(save.read().evidence, [
    'hammer',
    'interview.hammer',
    'interview.temple',
    'interview.arrival',
  ])
})
