import { speaking, lineChanges } from './dialogue/performance.ts'
import {
  pauseSpeech,
  replayControl,
  unlockVoices,
  voiceBlocked,
} from './dialogue/voices.ts'
import { audioButton, voiceLevel, musicLevel, onMixChange } from './audio.ts'

const cues = {
  'paradise-lodge': 0.135,
  'st-kilda-precinct': 0.12,
  'prahran-laneway': 0.12, // Match CID at the same music setting.
  'interview-tape': 0.105,
  'mahoneys-end': 0.18,
  prologue: 0.26,
  'last-orders': 0.26,
}
type Cue = keyof typeof cues
type Status = 'idle' | 'loading' | 'ready' | 'playing' | 'failed'
let status: Status = 'idle'
let prepared: { cue: Cue; buffer: Promise<AudioBuffer | undefined> } | undefined
let revealAt: Promise<unknown> | undefined

let context: AudioContext | undefined
let output: GainNode | undefined
let current: Cue | undefined
let pending: AbortController | undefined
let playing:
  { source: AudioBufferSourceNode; gain: GainNode; began: number } | undefined
let inCredits = false
let paused = false
let level = 1

// Prime from the player's gesture, including after navigation to Interview Room 1.
function unlock(resume = true) {
  if (!musicLevel() || !window.AudioContext) return
  try {
    if (!context) {
      context = new AudioContext()
      output = context.createGain()
      output.gain.value = target()
      output.connect(context.destination)
    }
    if (resume && !paused && !document.hidden && context.state !== 'running')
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
      if (paused || !current) return
      if (voiceBlocked()) unlockVoices()
      if (context?.state !== 'running') unlock()
      if (status === 'failed' && musicLevel()) play(current, revealAt)
    },
    true,
  )
}

// Preserve quieter scene levels at the toast and the clink.
const speechCeiling = 10 ** (-15 / 20)
let ducked = false
let release = 0
function target() {
  return musicLevel() * (ducked ? Math.min(level, speechCeiling) : level)
}
function mix(smoothing: number) {
  if (output && context)
    output.gain.setTargetAtTime(target(), context.currentTime, smoothing)
}
function speechChanged() {
  clearTimeout(release)
  const audible = !!speaking && voiceLevel() > 0
  document.body.classList.toggle('speaking', audible)
  if (audible) {
    ducked = true
    mix(0.038)
  } else if (ducked) {
    // Bridge the gap between speakers, including consecutive decoded clips.
    release = window.setTimeout(() => {
      ducked = false
      mix(0.32)
    }, 300)
  }
}
lineChanges.addEventListener('change', speechChanged)
function volume(value: number, smoothing = 0.1) {
  level = value
  mix(smoothing)
}

function fade(seconds: number) {
  if (!playing) return
  const { source, gain } = playing
  playing = undefined
  const now = gain.context.currentTime
  gain.gain.setTargetAtTime(0, now, seconds / 5)
  source.stop(now + seconds)
}

// Decoding is independent of permission to play. Only the current request
// can publish a buffer, including when decode finishes after cancellation.
async function download(cue: Cue, request: AbortController) {
  const file = cue === 'prologue' ? 'last-orders' : cue
  for (let attempt = 0; attempt < 2 && !request.signal.aborted; attempt++) {
    const timeout = AbortSignal.timeout(cue === 'paradise-lodge' ? 15000 : 6000)
    const signal = AbortSignal.any([request.signal, timeout])
    try {
      const response = await fetch('/score/' + file + '.mp3', { signal })
      if (!response.ok) throw Error('Score unavailable')
      const bytes = await response.arrayBuffer()
      const decoded = await Promise.race([
        context!.decodeAudioData(bytes),
        new Promise<never>((_, reject) =>
          signal.addEventListener('abort', reject, { once: true }),
        ),
      ])
      if (pending !== request || request.signal.aborted) return
      status = 'ready'
      return decoded
    } catch {
      // One automatic retry. A later interaction can retry a failed cue.
    }
  }
  if (pending === request) status = 'failed'
}
function prepare(cue: Cue) {
  if (!musicLevel() || !window.AudioContext) return
  unlock(false)
  if (!context) return
  pending?.abort()
  pending = new AbortController()
  status = 'loading'
  const buffer = download(cue, pending)
  prepared = { cue, buffer }
  // Slow networks must never prevent entry. Keep the download alive.
  return Promise.race([
    buffer,
    new Promise((resolve) => setTimeout(resolve, 2800)),
  ])
}

async function load(cue: Cue, reveal?: Promise<unknown>) {
  unlock()
  const ctx = context
  const bus = output
  if (!ctx || !bus) {
    status = 'failed'
    return
  }
  if (prepared?.cue !== cue || status === 'failed') prepare(cue)
  const request = pending!
  try {
    const buffer = await prepared!.buffer
    if (reveal) await reveal
    if (request.signal.aborted || pending !== request) return
    if (!buffer) {
      if (reveal) fade(1.2)
      return
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, ctx.currentTime)
    source.connect(gain).connect(bus)
    fade(1.2)
    const track = { source, gain, began: ctx.currentTime }
    playing = track
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      if (playing === track) playing = undefined
    }
    // The player sets the pace of the toast. Let the final pass end in credits.
    source.loop = cue !== 'last-orders' || !inCredits
    if (cue === 'mahoneys-end') {
      // Skip the quiet lead-in and tail but keep the final note's decay.
      source.loopStart = 2.85
      source.loopEnd = 87.7
    }
    gain.gain.setTargetAtTime(cues[cue], ctx.currentTime, 0.32)
    source.start(0, source.loopStart)
    status = 'playing'
  } catch {
    if (pending === request) status = 'failed'
    // A failed chapter download must not leave the sax looping in the game.
    if (reveal && !request.signal.aborted) fade(1.2)
  } finally {
    if (pending === request) {
      pending = undefined
      prepared = undefined
    }
  }
}

function play(cue: Cue, reveal?: Promise<unknown>) {
  if (cue === current && status !== 'failed') return
  if (prepared?.cue !== cue) {
    pending?.abort()
    prepared = undefined
  }
  if (!reveal) fade(1.6)
  current = cue
  revealAt = reveal
  if (musicLevel()) void load(cue, reveal)
  else status = 'idle'
}
function stop(seconds = 0.7) {
  current = undefined
  pending?.abort()
  prepared = undefined
  status = 'idle'
  fade(seconds)
}
function pause() {
  paused = true
  pauseSpeech(true)
  sync()
}
function pauseControl() {
  pause()
  return audioButton + replayControl()
}
onMixChange(() => {
  speechChanged()
  mix(0.025)
  if (!musicLevel() && prepared) {
    pending?.abort()
    pending = prepared = undefined
    status = 'idle'
  }
  if (musicLevel() && current && (status === 'idle' || status === 'failed')) {
    void load(current, revealAt)
  }
  sync()
})

export const score = {
  prepare,
  resumePrompt() {
    const button = document.createElement('button')
    button.id = 'resume-audio'
    button.textContent = 'Resume audio'
    const refresh = () => {
      button.hidden =
        !voiceBlocked() && (!musicLevel() || context?.state !== 'suspended')
    }
    button.onclick = () => {
      unlockVoices()
      unlock()
      setTimeout(refresh, 100)
    }
    document.body.append(button)
    context?.addEventListener('statechange', refresh)
    document.addEventListener('voice-state', refresh)
    document
      .getElementById('audio-settings')
      ?.addEventListener('input', refresh)
    refresh()
  },
  play,
  stop,
  unlock,
  volume,
  pause,
  pauseControl,
  prologue() {
    play('prologue')
  },
  enterStreet(reveal: Promise<unknown>) {
    // Keep a quiet tail under the date if the incoming score is slow.
    if (playing) {
      const { gain } = playing
      gain.gain.setTargetAtTime(
        cues.prologue * 0.1,
        gain.context.currentTime,
        0.85,
      )
    }
    play('paradise-lodge', reveal)
  },
  evening() {
    play('last-orders')
  },
  credits() {
    inCredits = true
    volume(1, 0.65)
    if (!playing || current !== 'last-orders') return
    const { source, began } = playing
    const duration = source.buffer!.duration
    const remaining =
      duration - ((source.context.currentTime - began) % duration)
    // Keep at least 20 seconds of music, even after a long pause at the bar.
    source.stop(
      source.context.currentTime + remaining + (remaining < 20 ? duration : 0),
    )
  },
  get paused() {
    return paused
  },
  resume() {
    if (paused) pauseSpeech(false)
    paused = false
    volume(1)
    sync()
  },
}
