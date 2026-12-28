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
let lastLine: string | undefined
let restart: (() => void) | undefined

export function pauseSpeech(value: boolean) {
  paused = value
  if (!context || context.state === 'closed') return
  if (value || document.hidden) void context.suspend().catch(() => {})
  else if (active) void context.resume().catch(() => {})
}

export function replayControl() {
  return lastLine && voiceLevel()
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
    context ??= new AudioContext()
    if (context.state !== 'running') void context.resume().catch(() => {})
  } catch {
    // Captions and controls remain available without Web Audio.
  }
}

export function stopVoices() {
  active?.abort()
  active = undefined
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

export async function playQueue(
  lines: (string | undefined)[],
  onReply?: () => void,
  onPlaying?: () => void,
) {
  stopVoices()
  if (!lines.length || !voiceLevel() || document.hidden) return
  unlockVoices()
  const ctx = context
  if (!ctx) return
  const request = new AbortController()
  active = request
  const { signal } = request
  // Start fetching both sides of a conversation on the same gesture.
  const queue = lines.map((line) => decode(ctx, line, signal))
  for (let index = 0; index < queue.length; index++) {
    if (index === 1) onReply?.()
    const buffer = await queue[index]
    if (signal.aborted) return
    if (!buffer) continue
    lastLine = lines[index]
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    gain.gain.value = voiceLevel()
    const settings = document.getElementById('audio-settings')
    const update = () =>
      gain.gain.setTargetAtTime(voiceLevel(), ctx.currentTime, 0.015)
    settings?.addEventListener('input', update)
    source.connect(gain).connect(ctx.destination)
    const repeat = await new Promise<boolean>((resolve) => {
      let replay = false
      let finish: () => void
      const cancel = () => {
        restart = undefined
        finish()
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.005)
        source.stop(ctx.currentTime + 0.025)
      }
      // Replay without discarding any replies already queued after this line.
      const again = () => {
        replay = true
        cancel()
      }
      restart = again
      signal.addEventListener('abort', cancel, { once: true })
      source.onended = () => {
        if (restart === again) restart = undefined
        finish()
        signal.removeEventListener('abort', cancel)
        settings?.removeEventListener('input', update)
        source.disconnect()
        gain.disconnect()
        resolve(replay)
      }
      source.start()
      if (ctx.state === 'running') onPlaying?.()
      finish = startLine(lines[index]!, ctx, buffer)
    })
    if (signal.aborted) return
    if (repeat) index--
  }
  if (active === request) active = undefined
}

window.addEventListener('pagehide', stopVoices)
document.addEventListener('visibilitychange', () => {
  pauseSpeech(paused)
})
