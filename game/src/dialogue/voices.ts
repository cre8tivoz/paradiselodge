import { startLine } from './performance.ts'
import { voiceLevel } from '../audio.ts'
import { voiceClip } from './script.ts'

// Keep dialogue independent of the music switch, including on iOS. No recordings load on the title screen.
for (const control of document.querySelectorAll<HTMLElement>(
  '#voice-volume, [for="voice-volume"]',
))
  control.hidden = false

let context: AudioContext | undefined
let active: AbortController | undefined
let paused = false
// Count only foreground time, including when the browser freezes JS entirely.
let frozenAt: number | undefined
let frozenTime = 0
const elapsed = () => (frozenAt ?? performance.now()) - frozenTime
let lastLine: string | undefined
let skip: (() => void) | undefined
let restart: (() => void) | undefined

export function pauseSpeech(value: boolean) {
  paused = value
  if (paused || document.hidden) frozenAt ??= performance.now()
  else if (frozenAt !== undefined) {
    frozenTime += performance.now() - frozenAt
    frozenAt = undefined
  }
  if (!context || context.state === 'closed') return
  if (value || document.hidden) void context.suspend().catch(() => {})
  else if (active) void context.resume().catch(() => {})
}

export function replayControl() {
  return lastLine && (!active || restart) && voiceLevel()
    ? '<button type="button" data-replay>Replay last line</button>'
    : ''
}

document.addEventListener('click', (event) => {
  if (!(event.target as Element).closest('[data-replay]') || !lastLine) return
  const clip = lastLine
  const again = restart
  document
    .querySelector<HTMLButtonElement>('#modal .option[data-action=dismiss]')
    ?.click()
  if (again) again()
  else void playClips(clip)
})

export function unlockVoices() {
  if (paused || !voiceLevel() || !window.AudioContext || document.hidden) return
  try {
    if (!context) {
      context = new AudioContext()
      context.onstatechange = () =>
        document.dispatchEvent(new Event('voice-state'))
    }
    if (context.state !== 'running') void context.resume().catch(() => {})
  } catch {
    // Captions and controls remain available without Web Audio.
  }
}

export function stopVoices() {
  active?.abort()
  active = undefined
  lastLine = restart = skip = undefined
}

async function decode(
  ctx: AudioContext,
  url: string | undefined,
  signal: AbortSignal,
) {
  if (!url) return
  try {
    const response = await fetch(url, { signal })
    if (response.ok)
      return await ctx.decodeAudioData(await response.arrayBuffer())
  } catch {
    // A skipped or unavailable line must never hold up the investigation.
  }
}

export function speak(...lines: string[]) {
  return playClips(...lines.map(voiceClip))
}

export function playClips(...lines: (string | undefined)[]) {
  return playQueue(lines)
}

export function voiceBlocked() {
  return (
    !!voiceLevel() &&
    context?.state === 'suspended' &&
    !paused &&
    !document.hidden
  )
}

export function skipLine() {
  skip?.()
}

document.getElementById('audio-settings')?.addEventListener('input', () => {
  if (!voiceLevel()) stopVoices()
})

// Start the deadline when this line takes its turn, even if it was
// prefetched. A paused tab consumes none of its remaining allowance.
function ready(
  ctx: AudioContext,
  decoded: Promise<AudioBuffer | undefined>,
  signal: AbortSignal,
) {
  return new Promise<AudioBuffer | undefined>((resolve) => {
    const deadline = elapsed() + 8500
    let buffer: AudioBuffer | undefined
    let settled = false
    const finish = (result?: AudioBuffer) => {
      settled = true
      clearInterval(timer)
      signal.removeEventListener('abort', cancel)
      resolve(result)
    }
    const cancel = () => finish()
    const check = () => {
      if (settled || paused || document.hidden) return
      if (elapsed() >= deadline) cancel()
      else if (buffer && ctx.state === 'running') finish(buffer)
    }
    const timer = setInterval(check, 40)
    signal.addEventListener('abort', cancel, { once: true })
    decoded.then((value) => {
      buffer = value
      if (settled) return
      if (!buffer) cancel()
      else check()
    })
  })
}

export async function playQueue(
  lines: (string | undefined)[],
  onLine?: (index: number, audible: boolean) => void,
) {
  stopVoices()
  if (!lines.length || !voiceLevel() || !window.AudioContext) return
  unlockVoices()
  const ctx = context
  if (!ctx) return
  const owner = new AbortController()
  active = owner
  const queue = lines.map((url) => decode(ctx, url, owner.signal))
  try {
    for (
      let index = 0;
      index < queue.length && !owner.signal.aborted;
      index++
    ) {
      const line = new AbortController()
      const cancel = () => line.abort()
      owner.signal.addEventListener('abort', cancel)
      skip = cancel
      let repeat = false
      // Replaying during a delayed answer reuses the decoded question
      // and leaves the in-flight answer owned by this exchange.
      restart =
        index === 1 && lastLine && onLine
          ? () => {
              repeat = true
              cancel()
            }
          : undefined
      const buffer = await ready(ctx, queue[index], line.signal)
      if (owner.signal.aborted) return
      if (repeat) {
        owner.signal.removeEventListener('abort', cancel)
        index = -1
        continue
      }
      if (!buffer || line.signal.aborted || !voiceLevel()) {
        onLine?.(index, false)
        owner.signal.removeEventListener('abort', cancel)
        continue
      }
      const url = lines[index]!
      lastLine = url
      const source = ctx.createBufferSource()
      const gain = ctx.createGain()
      source.buffer = buffer
      gain.gain.value = voiceLevel()
      const settings = document.getElementById('audio-settings')
      const update = () =>
        gain.gain.setTargetAtTime(voiceLevel(), ctx.currentTime, 0.015)
      settings?.addEventListener('input', update)
      source.connect(gain).connect(ctx.destination)
      await new Promise<void>((resolve) => {
        const began = ctx.currentTime
        let finish: (() => void) | undefined
        const sync = () => {
          if (ctx.state === 'running') {
            finish ??= startLine(url, ctx, buffer, began)
          } else {
            finish?.()
            finish = undefined
          }
        }
        const end = () => {
          source.onended = null
          finish?.()
          ctx.removeEventListener('statechange', sync)
          settings?.removeEventListener('input', update)
          line.signal.removeEventListener('abort', stop)
          owner.signal.removeEventListener('abort', cancel)
          source.disconnect()
          gain.disconnect()
          resolve()
        }
        const stop = () => {
          source.stop()
          end()
        }
        restart = () => {
          repeat = true
          cancel()
        }
        line.signal.addEventListener('abort', stop)
        source.onended = end
        ctx.addEventListener('statechange', sync)
        onLine?.(index, true)
        source.start()
        sync()
      })
      if (repeat) index--
    }
  } finally {
    if (active === owner) {
      active = undefined
      restart = skip = undefined
    }
    owner.abort()
  }
}

window.addEventListener('pagehide', stopVoices)
document.addEventListener('visibilitychange', () => pauseSpeech(paused))
