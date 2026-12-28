// One clock for the current recording and its facial track. The source may
// end after a skip, by which time another character may already be speaking.
export let speaking:
  | { name: string; elapsed: () => number; jaw?: () => number; actor?: string }
  | undefined
export function startLine(
  url: string,
  ctx: BaseAudioContext,
  buffer?: AudioBuffer,
) {
  const start = ctx.currentTime
  const line = {
    name: url.slice(url.lastIndexOf('/') + 1, -4),
    elapsed: () => ctx.currentTime - start,
  }
  // The later scenes use the actual mono recording as the jaw envelope.
  // Sample a short window around the playhead, including after frame drops.
  const ken = /stage2\/4\.0[23579]\.mp3$/.test(url)
  if (buffer && (ken || /stage1\/(2\.03|2\.08|3\.02|4\.11)\.mp3$/.test(url))) {
    const samples = buffer.getChannelData(0)
    Object.assign(line, {
      actor: ken ? 'stewart' : 'moretti',
      jaw: () => {
        const at = Math.round(line.elapsed() * buffer.sampleRate)
        const first = Math.max(0, at - 1400)
        const last = Math.min(samples.length, at + 900)
        let energy = 0
        for (let i = first; i < last; i += 4) energy += samples[i] ** 2
        return Math.min(
          0.52,
          Math.max(0, Math.sqrt(energy / 575) - 0.009) * 2.5,
        )
      },
    })
  }
  speaking = line
  lineChanges.dispatchEvent(new Event('change'))
  return () => {
    if (speaking !== line) return
    speaking = undefined
    lineChanges.dispatchEvent(new Event('change'))
  }
}

// Only the active WebGL scene subscribes. A visible speaker can finish a
// line while navigation is paused for a conversation.
export const lineChanges = new EventTarget()

// Modal cards pause walking. Redraw only while Joey is speaking, then
// restore his resting pose. Do not restart navigation or scene timers.
export function portraitFrames(signal: AbortSignal, render: () => void) {
  let frame = 0
  const tick = () => {
    frame = 0
    render()
    if (speaking?.jaw && !signal.aborted) frame = requestAnimationFrame(tick)
  }
  lineChanges.addEventListener(
    'change',
    () => {
      if (frame) cancelAnimationFrame(frame)
      if (frame || speaking?.jaw) tick()
    },
    { signal },
  )
  signal.addEventListener('abort', () => cancelAnimationFrame(frame))
}
