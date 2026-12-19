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
