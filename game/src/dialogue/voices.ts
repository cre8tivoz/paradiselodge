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

export function unlockVoices() {
  if (!voiceLevel() || !window.AudioContext || document.hidden) return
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

export async function playClips(...lines: (string | undefined)[]) {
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
  for (const [index, pending] of queue.entries()) {
    const buffer = await pending
    if (signal.aborted) return
    if (!buffer) continue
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
      let finish: () => void
      const cancel = () => {
        finish()
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.005)
        source.stop(ctx.currentTime + 0.025)
      }
      signal.addEventListener('abort', cancel, { once: true })
      source.onended = () => {
        finish()
        signal.removeEventListener('abort', cancel)
        settings?.removeEventListener('input', update)
        source.disconnect()
        gain.disconnect()
        resolve()
      }
      source.start()
      finish = startLine(lines[index]!, ctx, buffer)
    })
  }
  if (active === request) active = undefined
}

window.addEventListener('pagehide', stopVoices)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopVoices()
})
