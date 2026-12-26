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
  const replay = new Save('paradise-lodge.v2.replay')
  replay.write({
    version: 1,
    current: 'scene1',
    completed: [],
    evidence: ['needle'],
  })
  assert.deepEqual(replay.read().evidence, ['needle'])
  replay.clear()
  assert.equal(replay.read(), undefined)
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
  move(p, 0, -2.36)
  assert(p.z > 1.5)
})
test('the chest, door and bed stop movement even on a long frame', () => {
  const p = { ...startPose, yaw: 0 }
  move(p, 0, 9)
  assert(p.z > 0.87 && p.z < 1)
  move(p, 0, -2.36)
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
  assert(p.x > 3.44 && p.x <= 3.49)
  move(p, 0, -8)
  assert(p.z > 6.57 && p.z <= 6.62)
  move(p, -12, 0)
  assert(p.x >= -4.31 && p.x < -4.23)
  assert(!hasSightLine(p, 1))
  assert(!hasSightLine(p, 7))
  move(p, 0, 8)
  assert(p.z > 5.31)
  move(p, 0, p.z - 6)
  move(p, 7.64, 0)
  move(p, 0, 4.52)
  move(p, -4, 0)
  assert(p.x < 0)
})

import {
  car,
  diary,
  exitSteps,
  gate,
  kitchen,
  pathTo,
  targets,
  viewpoints,
} from '../game/src/room/layout.ts'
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
import {
  stepsTo,
  route,
  distance,
  height,
  location,
  inReach,
} from '../game/src/room/layout.ts'
test('Miller clears both portico columns and can slide back towards the door', () => {
  for (const side of [-1, 1]) {
    const p = { ...viewpoints[10], x: 5, z: 1 + side * 1.25, yaw: Math.PI / 2 }
    move(p, 0, 0.84)
    assert(p.x > 4.16)
    assert(Math.hypot(p.x - 4.16, p.z - (1 + side * 1.41)) >= 0.448)
    assert(stepsTo(p, viewpoints[11]).length > 0)
    move(p, side * 1.25, 1)
    move(p, 0, 2.5)
    assert.equal(location(p), 'Foyer')
  }
})
test('the stone gateposts and iron fence stop free movement from the street', () => {
  for (const side of [-1, 1]) {
    for (const offset of [1.96, 3.15]) {
      const p = {
        ...viewpoints[9],
        x: 10.3,
        z: 1 + side * offset,
        yaw: Math.PI / 2,
      }
      move(p, 0, 1)
      assert(p.x > (offset === 1.96 ? 10.21 : 9.94))
      assert(stepsTo(p, viewpoints[10]).length > 0)
    }
  }
})
test('every leg can be walked continuously in both directions', () => {
  for (const order of [route, [...route].reverse()]) {
    let last = viewpoints[order[0]]
    const zones = new Set()
    for (const id of order.slice(1)) {
      const path = stepsTo(last, viewpoints[id])
      assert(path.length > 0, 'missing route to ' + id)
      for (const point of path) {
        assert(distance(point, last) < 0.041)
        assert(Math.abs(height(point) - height(last)) < 0.041)
        zones.add(location(point))
        last = point
      }
      assert(distance(last, viewpoints[id]) < 1e-6)
    }
    for (const place of [
      'Main stairs',
      'First floor',
      'Room 1A',
      'Verandah',
      'Back stairs',
      'Backyard',
      'Kitchen',
      'Hallway',
      'Foyer',
      'Parlour',
    ])
      assert(zones.has(place), place)
  }
})
test('Miller can steer down and up the rear flight and inspect the hammer only in the yard', () => {
  const p = { ...viewpoints[14], yaw: Math.PI / 2 }
  assert(!inReach(p, 15))
  move(p, 0, 3)
  assert.equal(p.level, 'rear')
  const h = height(p)
  move(p, 2, 0)
  assert.equal(p.level, 'rear')
  assert.equal(height(p), h)
  move(p, 0, 3.8)
  assert.equal(location(p), 'Backyard')
  assert(!inReach(p, 15))
  assert(inReach(viewpoints[15], 15))
  assert(!inReach(viewpoints[14], 7))
  assert(inReach(viewpoints[7], 7))
  move(p, 0, -6.8)
  assert.equal(location(p), 'Verandah')
})
test('the hammer opens a separate question without needing the gate', () => {
  const f = new CaseFile(),
    r = new DialogueRunner()
  f.file('hammer', 'yard')
  r.start(atDresser(f, true))
  r.choose('hammer')
  assert.match(r.current.line, /bag it/)
  assert(!f.has('lane'))
})
test('guided walks can resume from behind the coop, verandah windows and open door', () => {
  for (const [level, x, z] of [
    ['ground', -10.8, -2.3],
    ['upper', 2.26, -3.05],
    ['upper', -2.07, 0.36],
    ['upper', -0.5, 5.33],
    ['ground', 10.5, 3.4],
  ]) {
    assert(
      stepsTo({ x, z, level }, viewpoints[1]).length > 0,
      level + ' ' + x + ',' + z,
    )
  }
})

test('the lane gate has a direct walk to the back door, clear of the shed', () => {
  const start = viewpoints[gate]
  const end = viewpoints[kitchen]
  assert.deepEqual(pathTo(start, end), [end])
  assert(inReach(end, kitchen))
  assert.equal(end.z, targets[kitchen][2])
  let previous = start
  for (const point of stepsTo(start, end)) {
    assert(point.x > previous.x && point.z < previous.z)
    previous = point
  }
})

test('the walk from the diary goes straight down the steps to the car', () => {
  const end = viewpoints[car]
  const path = stepsTo(viewpoints[diary], end)
  assert(path.length > 0 && inReach(end, car))
  assert.deepEqual(pathTo(viewpoints[exitSteps], end), [end])
  let previous = viewpoints[diary]
  for (const point of path) {
    assert(point.x > previous.x)
    if (point.x >= viewpoints[exitSteps].x)
      assert.equal(point.z, viewpoints[exitSteps].z)
    previous = point
  }
  assert(Math.abs(viewpoints[exitSteps].yaw - end.yaw) < Math.PI / 24)
})
