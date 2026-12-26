import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, statSync } from 'node:fs'
import { script, clueLines, voiceClip } from '../game/src/dialogue/script.ts'
import { getEvidence } from '../game/src/case/evidence.ts'
import { atDresser, observations } from '../game/src/dialogue/moretti.ts'

test('each of the 68 approved Chapter One captions resolves to its own recording', () => {
  const paths = Object.values(script).map(voiceClip)
  assert.equal(new Set(paths).size, 68)
  assert.deepEqual(
    paths.sort(),
    readdirSync('game/public/voices/one')
      .map((name) => '/voices/one/' + name)
      .sort(),
  )
  for (const path of paths) assert(statSync('game/public' + path).size > 1000)
  assert.equal(voiceClip('Ask something else'), undefined)
})

test('clue narration matches Miller’s text and leaves handwriting silent', () => {
  for (const [id, lines] of Object.entries(clueLines)) {
    if (id === 'bed') continue
    const caption = getEvidence(id).examine.replace(/^“[^”]+”\.? /, '')
    assert.equal(lines.join(' '), caption)
    assert(voiceClip(observations[id]))
  }
})

test('all question and answer branches resolve, except navigation controls', () => {
  for (const has of [() => false, () => true, (id) => id === 'needle']) {
    for (const [outside, arrival] of [
      [false, false],
      [true, false],
      [true, true],
    ]) {
      const graph = atDresser({ has }, outside, arrival)
      for (const node of Object.values(graph.nodes)) {
        if (node.line) assert(voiceClip(node.line))
        for (const choice of node.choices ?? []) {
          assert.equal(Boolean(voiceClip(choice.label)), node.id === 'ask')
        }
      }
    }
  }
})
