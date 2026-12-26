import { audioButton, musicLevel, onMixChange } from './audio.ts'

// Only the prologue repeats while the player reads.
const cues = {
  'paradise-lodge': 0.135,
  'st-kilda-precinct': 0.12,
  'prahran-laneway': 0.22,
  'interview-tape': 0.105,
  'mahoneys-end': 0.18,
  prologue: 0.26,
  'last-orders': 0.26,
}
type Cue = keyof typeof cues
let deferred = false
const streetRatio = 10 ** (-30 / 20)
let onStreet = false

let context: AudioContext | undefined
let output: GainNode | undefined
let current: Cue | undefined
let pending: AbortController | undefined
let playing: { source: AudioBufferSourceNode; gain: GainNode } | undefined
let paused = false
let level = 1

// Prime from the player's gesture, including after navigation to Interview Room 1.
function unlock() {
  if (!musicLevel() || !window.AudioContext) return
  try {
    if (!context) {
      context = new AudioContext()
      output = context.createGain()
      output.gain.value = level * musicLevel()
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
  if (paused || document.hidden || !musicLevel())
    void context.suspend().catch(() => {})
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

function volume(value: number, smoothing = 0.1) {
  level = value
  if (output && context)
    output.gain.setTargetAtTime(
      value * musicLevel(),
      context.currentTime,
      smoothing,
    )
}

function fade(seconds: number) {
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
  if (!ctx || !bus || !musicLevel()) return
  const request = new AbortController()
  pending = request
  try {
    const file = cue === 'prologue' ? 'last-orders' : cue
    const response = await fetch('/score/' + file + '.mp3', {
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
    // Let the street music carry through the download of the Lodge cue.
    fade(1.6)
    const track = { source, gain }
    playing = track
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      if (playing === track) playing = undefined
    }
    // A slow download or unmuting on Grey Street must start at street level.
    source.loop = cue === 'prologue' && !onStreet
    gain.gain.setTargetAtTime(
      onStreet ? cues.prologue * streetRatio : cues[cue],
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
  pending?.abort()
  if (!onStreet) fade(1.6)
  current = cue
  onStreet = false
  deferred = !musicLevel()
  if (!deferred) void load(cue)
}
function stop(seconds = 0.7) {
  current = undefined
  onStreet = false
  pending?.abort()
  deferred = false
  fade(seconds)
}
function pauseControl() {
  paused = true
  sync()
  return audioButton
}
onMixChange(() => {
  volume(level, 0.025)
  if (musicLevel() && current && deferred) {
    deferred = false
    void load(current)
  }
  sync()
})

export const score = {
  play,
  stop,
  unlock,
  volume,
  pauseControl,
  prologue() {
    play('prologue')
  },
  enterStreet() {
    // Replays skip the story. Keep the fade on the cue, independent of
    // the player's slider, pause/resume and dialogue on the master bus.
    play('prologue')
    onStreet = true
    if (!playing) return
    const { source, gain } = playing
    source.loop = false
    gain.gain.setTargetAtTime(
      cues.prologue * streetRatio,
      gain.context.currentTime,
      0.3,
    )
  },
  evening() {
    play('last-orders')
  },
  enterLodge() {
    if (current === 'prologue') play('paradise-lodge')
  },
  resume() {
    paused = false
    volume(1)
    sync()
  },
}
