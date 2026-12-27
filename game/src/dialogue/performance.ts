// One clock for the current recording and its facial track. The source may
// end after a skip, by which time another character may already be speaking.
export let speaking: { name: string; elapsed: () => number } | undefined
export function startLine(url: string, ctx: BaseAudioContext) {
  const start = ctx.currentTime
  const line = {
    name: url.slice(url.lastIndexOf('/') + 1, -4),
    elapsed: () => ctx.currentTime - start,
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
