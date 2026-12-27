import assert from 'node:assert/strict'
import test from 'node:test'
import { readdirSync, statSync } from 'node:fs'
import { lines, clip } from '../game/src/dialogue/stage1.ts'
import { speaking, startLine } from '../game/src/dialogue/performance.ts'

test('Stage 1 has exactly the 56 approved takes across four sections', () => {
  const ids = Object.keys(lines)
  assert.deepEqual(
    ['2', '3', '4', 'E'].map(
      (prefix) => ids.filter((id) => id.startsWith(prefix)).length,
    ),
    [24, 14, 8, 10],
  )
  assert.deepEqual(
    ids.map(clip).sort(),
    readdirSync('game/public/voices/stage1')
      .map((file) => '/voices/stage1/' + file)
      .sort(),
  )
  for (const id of ids) assert(statSync('game/public' + clip(id)).size > 1000)
  assert.equal(lines['E.10'], 'To Crystal.')
  assert.equal(lines['E.04'], 'So what are you going to do with Room 1A now?')
})
test('Only visible Joey follows the audio clock and an old stop cannot silence the next line', () => {
  const ctx = { currentTime: 0 }
  const samples = new Float32Array(44100)
  samples.fill(0.13, 0, 16000)
  const buffer = { sampleRate: 44100, getChannelData: () => samples }
  const off = startLine(clip('3.01'), ctx, buffer)
  assert.equal(speaking.jaw, undefined)
  const end = startLine(clip('3.02'), ctx, buffer)
  off()
  ctx.currentTime = 0.18
  assert(speaking.jaw() > 0.2)
  ctx.currentTime = 0.8
  assert.equal(speaking.jaw(), 0)
  end()
  assert.equal(speaking, undefined)
})
