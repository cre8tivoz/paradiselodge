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
      assert(!c.advance('talk'))
      assert(c.advance('introduce'))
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
        'challenge',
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
      assert(replay.advance('introduce'))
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
  first.advance('introduce')
  first.advance('talk')
  first.advance('lighter')
  second.advance('introduce')
  second.advance('talk')
  assert.deepEqual(finale(save).done, ['introduce', 'talk', 'lighter'])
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

import {
  intervention,
  escape,
  seat,
  splitAt,
  escapeAt,
  footfall,
  stepLength,
  latch,
} from '../game/src/pub/blocking.ts'

test('the pub run plants the stance foot and alternates the recovery leg', () => {
  const cycle = stepLength * 2
  for (const leg of [0, 1]) {
    const start = stepLength * leg
    const anchor = footfall(start, leg).forward
    for (let i = 0; i < 34; i++) {
      const delta = (i * cycle) / 100
      const planted = footfall(start + delta, leg)
      assert.equal(planted.rise, 0)
      assert(Math.abs(planted.forward + delta - anchor) < 1e-6)
    }
    for (let i = 0; i <= 100; i++) {
      const step = footfall(start + (i * cycle) / 100, leg)
      assert(step.rise >= 0 && step.rise < 0.21)
      assert(Math.abs(step.forward) < 0.48)
    }
    assert(footfall(start + 0.67 * cycle, leg).rise > 0.16)
  }
})

test('Moretti runs round the pool table, braces and gets between the two men', () => {
  let last = intervention(0)
  assert.equal(last.split, 0)
  for (let step = 1; step <= 300; step++) {
    const t = step / 100,
      now = intervention(t)
    assert(distance(now, last) < 0.06)
    assert(distance(now, seat) > 0.65)
    // Clearance from the nearest point on the actual cushion, including the rounded path past its corner.
    assert(
      Math.hypot(Math.max(0, 1.109 - now.x), Math.max(0, -0.29 - now.z)) > 0.25,
    )
    assert(now.split >= last.split)
    last = now
  }
  assert.equal(intervention(splitAt).split, 1)
  assert.equal(last.speed, 0)
})
test('Stewart must clear the counter before crossing to the office latch', () => {
  let last = escape(0)
  assert.equal(distance(last, bar), 0)
  for (let step = 1; step < 320; step++) {
    const now = escape(step / 100)
    assert(distance(now, last) < 0.034)
    assert(now.x < -2.47 || now.z < -3.88)
    if (now.lock > 0.98) assert(distance(now, latch) < 0.67)
    last = now
  }
  assert.equal(escape(escapeAt).lock, 1)
  assert(distance(last, door) < 0.16)
  assert.deepEqual(escape(escapeAt), escape(300))
})

import { Encounter } from '../game/src/pub/encounter.ts'
import { bearing } from '../game/src/pub/blocking.ts'

test('the pub stays live until Miller looks, intervenes and closes the distance', () => {
  const story = new Encounter(false)
  const p = { ...seat, yaw: 1.2, pitch: 0 }
  const run = (seconds, moving = false) => {
    for (let i = 0; i < seconds * 30; i++) story.step(1 / 30, p, moving, 0.3)
  }
  story.change('accusation')
  run(5)
  assert.equal(story.phase, 'accusation')
  run(4)
  assert.equal(story.phase, 'noise')
  assert.equal(story.fight, -1)
  p.yaw = bearing
  run(1)
  assert.equal(story.phase, 'separate')
  p.x += 0.4
  run(0.3, true)
  assert.equal(story.phase, 'separate')
  run(3)
  assert.equal(story.phase, 'warning')
  const t = story.fight
  run(6)
  assert(story.fight > t + 5)
  assert.equal(story.flight, -1)
  p.yaw = 1.22
  run(1)
  assert.equal(story.phase, 'chase')
  assert(!story.canCatch({ x: -0.25, z: -3.4 }))
  run(15)
  assert(!story.canCatch(p))
  assert(story.canCatch({ x: -0.25, z: -3.4 }))
})
test('legacy preview links start fresh without advancing an active campaign', () => {
  const active = {
    ...handoff,
    evidence: [...handoff.evidence, 'pub.talk', 'pub.diary'],
  }
  const save = new Store(active)
  const trial = finale(save, true)
  assert.deepEqual(trial.done, [])
  while (trial.choices.length) assert(trial.advance(trial.choices[0]))
  assert.deepEqual(save.read(), active)
})

test('forward from either edge of the doorway clears the first stool', () => {
  for (let x = -1; x <= 0.6; x += 0.01) {
    if (!open({ x, z: 3.52 })) continue
    for (let z = 3.51; z >= 2.67; z -= 0.01) assert(open({ x, z }))
  }
})

test('old bar, office and custody saves keep their place after the new lines', () => {
  const beats = [
    'talk',
    'diary',
    'rakov',
    'lighter',
    'office',
    'fight',
    'catch',
    'arrest',
    'custody',
  ]
  for (const [count, next] of [
    [1, 'diary'],
    [4, 'office'],
    [7, 'challenge'],
    [8, 'custody'],
    [9, 'steps'],
  ]) {
    const original = {
      ...handoff,
      evidence: [
        ...handoff.evidence,
        ...beats.slice(0, count).map((k) => 'pub.' + k),
      ],
    }
    const save = new Store(original)
    const story = finale(save)
    assert.equal(story.choices[0], next)
    assert.equal(save.read(), original)
    assert(story.advance(next))
    assert.deepEqual(finale(save).done, story.done)
  }
})

test('a delayed accusation or warning holds the encounter until speech finishes', () => {
  const story = new Encounter(false)
  const p = { ...seat, yaw: 1.22, pitch: 0 }
  for (const [phase, next] of [
    ['accusation', 'noise'],
    ['warning', 'chase'],
  ]) {
    story.change(phase)
    story.speech = 'pending'
    story.step(12, p, false, 0.3)
    assert.equal(story.phase, phase)
    story.speech = 'finished'
    story.step(0.01, p, false, 0.3)
    assert.equal(story.phase, next)
  }
})
