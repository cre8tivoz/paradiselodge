// Each cue plays once. Waiting over evidence never restarts a piece.
const cues = {
  'paradise-lodge': 0.135,
  'st-kilda-precinct': 0.12,
  'prahran-laneway': 0.22,
  'interview-tape': 0.105,
  'mahoneys-end': 0.18,
  'grey-street-opening': 0.26,
  'last-orders-opening': 0.26,
  'grey-street': 0.26,
  'last-orders': 0.26,
}
type Cue = keyof typeof cues
const preference = 'paradise-lodge.music'
let muted = false
// Keep the same audition through chapter navigations in this tab.
const choice = new URLSearchParams(location.search).get('theme')
const themeKey = 'paradise-lodge.theme'
let selected = choice
try {
  muted = localStorage.getItem(preference) === 'off'
  if (choice === 'grey-street' || choice === 'last-orders')
    sessionStorage.setItem(themeKey, choice)
  else selected = sessionStorage.getItem(themeKey)
} catch {
  // Storage may be disabled.
}
const theme = selected === 'grey-street' ? 'grey-street' : 'last-orders'
const opening: Cue = `${theme}-opening`

let context: AudioContext | undefined
let output: GainNode | undefined
let current: Cue | undefined
let pending: AbortController | undefined
let playing: { source: AudioBufferSourceNode; gain: GainNode } | undefined
let paused = false
let level = 1

// Prime from the player's gesture, including after navigation to Interview Room 1.
function unlock() {
  if (muted || !window.AudioContext) return
  try {
    if (!context) {
      context = new AudioContext()
      output = context.createGain()
      output.gain.value = level
      output.connect(context.destination)
    }
    if (!paused && !document.hidden && context.state !== 'running')
      void context.resume().catch(() => {})
  } catch {
    // Audio is optional on every route.
  }
}
function sync() {
  if (!context) return
  if (paused || document.hidden || muted) void context.suspend().catch(() => {})
  else unlock()
}
document.addEventListener('visibilitychange', sync)
window.addEventListener(
  'pagehide',
  () => void context?.suspend().catch(() => {}),
)
window.addEventListener('pageshow', sync)
for (const event of ['click', 'keydown']) {
  document.addEventListener(
    event,
    () => {
      if (current && !paused && context?.state !== 'running') unlock()
    },
    true,
  )
}

function volume(value: number) {
  level = value
  if (output && context)
    output.gain.setTargetAtTime(value, context.currentTime, 0.1)
}

function fade(seconds: number) {
  pending?.abort()
  pending = undefined
  if (!playing) return
  const { source, gain } = playing
  playing = undefined
  const now = gain.context.currentTime
  gain.gain.setTargetAtTime(0, now, seconds / 5)
  source.stop(now + seconds)
}

async function load(cue: Cue) {
  unlock()
  const ctx = context
  const bus = output
  if (!ctx || !bus || muted) return
  const request = new AbortController()
  pending = request
  try {
    const response = await fetch('/score/' + cue + '.mp3', {
      signal: request.signal,
    })
    if (!response.ok) return
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
    if (request.signal.aborted) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, ctx.currentTime)
    source.connect(gain).connect(bus)
    const track = { source, gain }
    playing = track
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      if (playing === track) playing = undefined
    }
    gain.gain.setTargetAtTime(
      cues[cue],
      ctx.currentTime,
      cue === 'prahran-laneway' ? 0.045 : 0.32,
    )
    source.start()
  } catch {
    // A skipped scene, blocked download or missing decoder must never hold up play.
  } finally {
    if (pending === request) pending = undefined
  }
}

function play(cue: Cue) {
  if (cue === current) return
  fade(1.6)
  current = cue
  if (!muted) void load(cue)
}
function stop(seconds = 0.7) {
  current = undefined
  fade(seconds)
}
function pauseControl() {
  paused = true
  sync()
  return (
    '<button class="music" aria-pressed="' +
    !muted +
    '">Music ' +
    (muted ? 'off' : 'on') +
    '</button>'
  )
}
document.addEventListener('click', (e) => {
  const button = (e.target as Element).closest('button.music')
  if (!button) return
  muted = !muted
  button.setAttribute('aria-pressed', String(!muted))
  button.textContent = muted ? 'Music off' : 'Music on'
  try {
    localStorage.setItem(preference, muted ? 'off' : 'on')
  } catch {
    /* session only */
  }
  if (!muted && current && !playing && !pending) void load(current)
  sync()
})

export const score = {
  play,
  stop,
  unlock,
  volume,
  pauseControl,
  opening() {
    play(opening)
  },
  evening() {
    play(theme)
  },
  enterLodge() {
    if (current === opening) play('paradise-lodge')
  },
  resume() {
    paused = false
    volume(1)
    sync()
  },
}
