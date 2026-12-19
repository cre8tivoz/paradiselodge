import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { CaseFile } from '../game/src/case/casefile.ts'
import { Save } from '../game/src/core/save.ts'
import { DialogueRunner } from '../game/src/dialogue/runner.ts'
import { atDresser } from '../game/src/dialogue/moretti.ts'
import { on } from '../game/src/core/events.ts'

test('the same exhibit cannot be filed twice', () => {
  const file = new CaseFile()
  const events = []
  const stop = on('evidence:filed', (e) => events.push(e))
  file.file('frame', '1a.frame')
  file.file('frame', '1a.frame')
  assert.equal(file.size, 1)
  assert.equal(events.length, 1)
  stop()
})

test('Moretti responds to the evidence in the case file', () => {
  const file = new CaseFile(),
    runner = new DialogueRunner()
  runner.start(atDresser(file))
  assert.deepEqual(
    runner.current.choices.map((c) => c.id),
    ['dust', 'rosie', 'leave'],
  )
  runner.cancel()
  file.file('frame', '1a.frame')
  file.file('note', '1a.note')
  runner.start(atDresser(file))
  assert.deepEqual(
    runner.current.choices.map((c) => c.id),
    ['angle', 'flight', 'leave'],
  )
  runner.choose('angle')
  assert.equal(runner.current.id, 'angle')
  runner.choose('again')
  runner.choose('flight')
  assert.equal(runner.current.id, 'flight')
})

test('chapter transfers keep evidence and never touch v1 saves', () => {
  const storage = new Map([['paradise-lodge.save', 'untouched']])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => storage.get(k),
      setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.delete(k),
    },
  })
  const save = new Save()
  assert.equal(save.read(), undefined)
  save.completeScene('scene1', ['frame'])
  assert.equal(save.read().current, 'scene2')
  assert.deepEqual(save.read().evidence, ['frame'])
  save.clear()
  assert.equal(storage.get('paradise-lodge.save'), 'untouched')
  delete globalThis.localStorage
})

test('one active brief, correct name and an independent game', () => {
  assert.equal(readFileSync('CLAUDE.md', 'utf8').trim(), '@AGENTS.md')
  const files = readdirSync('game', { recursive: true }).filter((p) =>
    /\.(ts|html|css)$/.test(p),
  )
  const src = files.map((p) => readFileSync('game/' + p, 'utf8')).join('\n')
  assert.match(src, /Crystal Beckham/)
  assert.doesNotMatch(
    src,
    /Crystal Vance|archive\/v1|\.r2\.dev|MOVING-FORWARD\.md|BRIEF\.md/i,
  )
})

import { move, startPose, hasSightLine } from '../game/src/room/layout.ts'
test('the open doorway is wide enough to cross beside the chest', () => {
  const p = { ...startPose, yaw: 0 }
  move(p, -1.145, 0)
  move(p, 0, 4)
  assert(p.z < 0)
  move(p, 0, -2)
  assert(p.z > 1.5)
})
test('the chest, door and bed stop movement even on a long frame', () => {
  const p = { ...startPose, yaw: 0 }
  move(p, 0, 9)
  assert(p.z > 0.87 && p.z < 1)
  move(p, 0, -2)
  move(p, 3, 0)
  assert(p.x < 0.2)
  const atDoor = { ...p, x: -1.45, z: 0.57 }
  move(atDoor, -3, 0)
  assert(atDoor.x > -1.62)
})

test('the open door and jambs occlude the officer and clues behind them', () => {
  assert.equal(hasSightLine({ x: -2.08, z: 1.4 }, 0), false)
  assert.equal(hasSightLine({ x: -2.08, z: 0.55 }, 1), false)
  assert.equal(hasSightLine({ x: 1.42, z: 0.88 }, 0), false)
  assert.equal(hasSightLine({ x: -1.36, z: 0.66 }, 0), true)
  for (const i of [0, 1, 2]) assert.equal(hasSightLine(startPose, i), true)
})

test('walk through both leaves, round the verandah and back without crossing the rail or house', () => {
  const p = { ...startPose, yaw: 0 }
  move(p, 0, 1.76)
  move(p, 3, 0)
  move(p, 0, 1.5)
  assert(p.z > 0.94)
  move(p, 0, -3)
  assert(p.z < 2.02)
  p.z = 1.48
  move(p, 4, 0)
  assert.equal(p.x, 3.49)
  move(p, 0, -8)
  assert.equal(p.z, 6.62)
  move(p, -12, 0)
  assert.equal(p.x, -4.08)
  assert(!hasSightLine(p, 1))
  assert(hasSightLine(p, 7))
  move(p, 0, 8)
  assert(p.z > 5.31)
  move(p, 0, p.z - 6)
  move(p, 7.4, 0)
  move(p, 0, 4.52)
  move(p, -4, 0)
  assert(p.x < 0)
})

import { viewpoints } from '../game/src/room/layout.ts'
test('each guided stop sees its target and the lane unlocks a question for Moretti', () => {
  for (const [id, p] of Object.entries(viewpoints))
    assert(hasSightLine(p, Number(id)), id)
  const file = new CaseFile()
  file.file('lane', '1a.lane')
  const runner = new DialogueRunner()
  runner.start(atDresser(file, true))
  runner.choose('lane')
  assert.match(runner.current.line, /Rosie/)
})

test('Crystal’s observations are independent, survive reloading and unlock Moretti’s response', () => {
  const file = new CaseFile()
  file.file('needle', '1a.needle')
  file.file('sling', '1a.sling')
  file.file('temple', '1a.temple')
  assert.equal(file.file('needle', '1a.needle'), undefined)
  assert.deepEqual(file.listIds(), ['needle', 'sling', 'temple'])
  const restored = new CaseFile()
  for (const id of file.listIds()) restored.file(id, 'prior_save')
  const runner = new DialogueRunner()
  runner.start(atDresser(restored))
  runner.choose('bed')
  assert.match(runner.current.line, /temple/)
})

import { placeCrystal } from '../game/src/room/crystal.ts'
test('Crystal uses both reference sheets and the baked light fits the model', () => {
  const sources = new Set()
  let points = 0
  placeCrystal((mesh, [key]) => {
    sources.add(key)
    points += mesh.attributes.position.count
    assert(mesh.attributes.position.array.every(Number.isFinite))
    if (key === 'figure' || key === 'detail')
      assert(
        mesh.attributes.uv.array.every((value) => value >= 0 && value <= 1),
      )
    mesh.dispose()
  })
  assert(sources.has('detail') && sources.has('figure'))
  assert.equal(
    readFileSync('game/public/room/crystal-light.bin').length,
    points,
  )
})
