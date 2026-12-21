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
const start = ['hammer', 'temple'],
  rest = ['staged', 'search', 'diary', 'swing', 'name']
const room = ['needle', 'frame', 'sling']
test('A chase save resumes at the table and the chapter ends only on filing', () => {
  const save = slot()
  const clues = ['diary', 'hammer', 'cid.statement', 'prahran.custody']
  for (const scene of ['scene1', 'scene2', 'scene3'])
    save.completeScene(scene, clues)
  const r = record(save)
  assert.equal(r.ask('name'), false)
  for (const t of start) assert(r.ask(t))
  assert.equal(r.ask('temple'), false)
  assert(r.ask('needle'))
  assert.equal(r.ask('staged'), false)
  const resumed = record(save)
  assert.deepEqual(resumed.choices, ['sling', 'frame'])
  assert.equal(resumed.finish(), false)
  for (const t of [...room.slice(1), ...rest]) {
    assert(resumed.ask(t))
    assert.equal(save.read().current, 'scene4')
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
test('All six orders for the three room exhibits reach the same admission', () => {
  const save = slot()
  for (const a of room)
    for (const b of room) {
      if (a === b) continue
      const r = record(save)
      for (const t of [...start, a, b]) assert(r.ask(t))
      assert(!r.ask('staged'))
      assert(r.ask(room.find((t) => t !== a && t !== b)))
      assert.deepEqual(r.choices, ['staged'])
    }
})
