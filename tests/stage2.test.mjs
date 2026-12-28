import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import { recording, replies } from '../game/src/dialogue/stage2.ts'
import { lines, clip } from '../game/src/dialogue/stage1.ts'
import { speaking, startLine } from '../game/src/dialogue/performance.ts'
test('Stage 2 completes all 78 dialogue IDs without replacing an approved recording', () => {
  const ids = Object.keys(replies)
  assert.equal(ids.length, 22)
  assert.deepEqual(
    readdirSync('game/public/voices/stage2').sort(),
    ids.map((id) => id + '.mp3').sort(),
  )
  for (const id of Object.keys(lines)) assert.equal(recording(id), clip(id))
  for (const id of ids)
    assert(readFileSync('game/public' + recording(id)).length > 1000)
  for (const [ch, total] of [
    ['2', 30],
    ['3', 23],
    ['4', 15],
    ['E', 10],
  ])
    for (let i = 1; i <= total; i++) {
      const id = ch + '.' + String(i).padStart(2, '0')
      assert.notEqual(id in replies, id in lines, id)
    }
})
test('Ken has a jaw envelope at the bar only and never moves Joey’s mouth', () => {
  const buffer = {
    sampleRate: 44100,
    getChannelData: () => new Float32Array(4096).fill(0.16),
  }
  for (const id of Object.keys(replies)) {
    const done = startLine(recording(id), { currentTime: 0 }, buffer)
    if (['4.02', '4.03', '4.05', '4.07', '4.09'].includes(id)) {
      assert.equal(speaking.actor, 'stewart')
      assert(speaking.jaw() > 0)
    } else assert.equal(speaking.jaw, undefined)
    done()
  }
})
