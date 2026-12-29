import { replies, type Spoken } from '../dialogue/stage2.ts'
import { lines } from '../dialogue/stage1.ts'
import { exchange, playAt } from '../dialogue/play.ts'
import { stopVoices, unlockVoices } from '../dialogue/voices.ts'
import { audioButton, effectsLevel, effectsOutput } from '../audio.ts'
import { score } from '../score.ts'
import type { Phase } from './encounter.ts'
import '../cid/station.css'
import './pub.css'
import { btn } from '../options.ts'
import { ALL_EVIDENCE } from '../case/evidence.ts'
import { tasks, order } from '../cid/progress.ts'
import { questions, isPrint, type Topic } from '../interview/record.ts'
import { finale, exhibits, leads, type Exhibit, type Beat } from './case.ts'
const el = (id: string) => document.getElementById(id)!
const game = el('game'),
  modal = el('modal'),
  title = el('title')
// Old test links remain isolated from saves, but never pre-answer Ken's interview.
const legacyPreview =
  new URLSearchParams(location.search).get('scene') === 'fight'
const log = finale(undefined, legacyPreview)
const has = (id: Beat) => log.done.includes(id)
const next = () => log.choices[0]
const wantsWalk = () => next() === 'introduce' || next() === 'catch'
const pursuit = () => has('fight')
const pub = (id: string) => '/pub/' + id + '.webp'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let live: Awaited<ReturnType<typeof import('./walk.ts').walk>>
let mode = 'title',
  lastFocus: HTMLElement | null = null
let audio: AudioContext | undefined

const speech = document.createElement('section')
speech.id = 'exchange'
speech.setAttribute('aria-label', 'At the bar')
speech.hidden = true
game.append(speech)
const cue = document.createElement('div')
cue.id = 'pub-cue'
cue.setAttribute('role', 'status')
game.append(cue)

const introduction = lines['4.01']
const acknowledgement = replies['4.02']
const accusation = lines['4.10']
const threat = lines['4.13']
function hint(phase: Phase) {
  switch (phase) {
    case 'accusation':
      return ['Detective Miller', line(accusation)]
    case 'noise':
      return ['Mahoney’s', 'A loud fight has broken out behind you.']
    case 'separate':
      return ['Pool table', 'Move towards Moretti to help.']
    case 'help':
      return ['Pool table', 'Move towards Moretti to help.']
    case 'warning':
      return ['Constable Joey Moretti', line(lines['4.11'])]
    case 'chase':
      return ['Office door', 'Get to Stewart before he locks the door.']
    default:
      return []
  }
}
function cueFor(phase: Phase) {
  const [speaker, words] = hint(phase)
  cue.setAttribute(
    'aria-live',
    phase === 'accusation' || phase === 'warning' ? 'off' : 'polite',
  )
  cue.dataset.phase = phase
  cue.innerHTML = words
    ? '<span class="small">' + speaker + '</span>' + words
    : ''
}
function changed(phase: Phase) {
  if (phase === 'noise') disturbance()

  if (phase === 'chase') {
    log.advance('fight')
    return
  }
  cueFor(phase)
  if (phase === 'warning') live?.holdSpeech(phase, playAt(cue, '4.11'))
}
function focus(
  moving: boolean,
  near: boolean,
  phase: Phase = 'bar',
  arrow = '',
) {
  if (phase === 'chase' && cue.dataset.phase !== 'chase') cueFor('chase')
  const inTalk = !!live && phase === 'bar' && near && has('introduce')
  // Leaving the counter explicitly ends this exchange. The existing card
  // stays in place for reading on return, without filing the topic again.
  if (!inTalk && phase === 'bar' && !speech.hidden) stopVoices()
  if (speech.hidden === inTalk) {
    speech.hidden = !inTalk
    game.classList.toggle('in-talk', inTalk)
  }
  const help = phase === 'help' || phase === 'separate'
  const turning = phase === 'noise' || phase === 'warning'
  const verb = moving
    ? 'Stop'
    : help
      ? 'Stand up to help'
      : turning
        ? 'Turn'
        : pursuit()
          ? near
            ? 'Catch him'
            : 'Chase'
          : near
            ? 'Talk'
            : 'Approach'
  const target = help
    ? 'Moretti'
    : phase === 'noise'
      ? 'Pool table'
      : phase === 'warning' || pursuit()
        ? 'Catch Stewart'
        : 'Ken Stewart'
  const label =
    arrow === '←' ? '← ' + target : arrow === '→' ? target + ' →' : target
  game.classList.toggle('responding', phase === 'accusation')
  if (el('verb').textContent === verb && el('focusname').textContent === label)
    return
  el('focusname').textContent = label
  el('verb').textContent = verb
  el('touchverb').textContent = help ? 'Help' : verb
  el('touchwords').textContent = verb + ' ›'
  el('glass').setAttribute('href', moving ? '#cross' : '#right')
}
function still() {
  live = undefined
  speech.hidden = true
  game.classList.remove('in-talk', 'responding')
  cue.replaceChildren()
  if (mode === 'walk' && !wantsWalk()) {
    render()
    return
  }
  if (!modal.hidden && modal.classList.contains('action')) {
    const take = modal.classList.contains('split')
      ? 'split'
      : modal.classList.contains('help')
        ? 'help'
        : 'turn'
    illustratedAction(take)
  }
  document.body.classList.add('static-cid')
  const image = el('room') as HTMLImageElement
  image.src = pub(pursuit() ? 'office' : '04')
  image.alt = pursuit()
    ? 'Stewart is at the office door trying to lock it.'
    : 'Stewart watches from behind the bar.'
  el('tips').textContent = 'F · Continue'
  focus(false, true)
}
function act() {
  if (mode !== 'walk') return
  if (live && live.phase() !== 'bar' && live.phase() !== 'chase') {
    live.intervene()
    return
  }
  if (live && live.phase() === 'bar' && live.near() && has('introduce')) {
    if (speech.querySelector('.waiting')) return
    speech.querySelector<HTMLButtonElement>('button:not(:disabled)')?.click()
    return
  }
  if (live && (live.moving() || !live.near())) live.follow()
  else advance(next())
}
function overlay(kind: string, html: string, close = false) {
  if (modal.hidden) lastFocus = document.activeElement as HTMLElement
  game.inert = true
  live?.pause(true)
  mode = kind
  modal.hidden = false
  modal.className = 'screen mask ' + kind
  modal.innerHTML =
    (close
      ? '<button class="close" data-action="dismiss" aria-label="Close"><svg><use href="#cross"/></svg></button>'
      : '') + html
  modal.scrollTop = 0
  modal
    .querySelector<HTMLElement>('.case-scroll,.option')
    ?.focus({ preventScroll: true })
}
function resume() {
  score.resume()
  mode = 'walk'
  modal.hidden = true
  modal.replaceChildren()
  game.inert = false
  if (live) {
    live.pause(false)
  } else if (!wantsWalk()) render()
  else still()
  if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true })
  lastFocus = null
}
function casefile() {
  score.pause()
  score.volume(0.45)
  const item = (title: string, copy: string, src = '') =>
    '<article>' +
    (src ? '<img loading="lazy" alt="" src="' + src + '">' : '') +
    '<div><h3>' +
    title +
    '</h3>' +
    copy +
    '</div></article>'
  const ids = log.source?.evidence ?? []
  const previous = log.campaign
    ? ids
        .filter((id) => id.startsWith('interview.'))
        .map((id) => id.slice(10) as Topic)
    : (Object.keys(questions) as Topic[])
  overlay(
    'dossier',
    '<div class="case-scroll" tabindex="0" role="region" aria-label="Case file"><section class="case"><header><div class="small">Mahoney’s / Chapter Four</div><h2>Crystal Beckham</h2><div class="small">27 February 1994</div></header>' +
      (pursuit()
        ? item(
            'Office door',
            'Stewart bolted when I asked to see his office. Joey’s got the two at the pool table.',
          )
        : item(
            'Ken Stewart',
            'Publican at Mahoney’s. Put Rakov’s account to him.',
          )) +
      leads
        .filter(has)
        .map((k) => item(exhibits[k][0], exhibits[k][3]))
        .join('') +
      '<h2>Rakov</h2>' +
      previous
        .reverse()
        .filter((k) => !isPrint(k))
        .map((k) =>
          Object.hasOwn(questions, k)
            ? item('Interview Room 1', questions[k][2])
            : '',
        )
        .join('') +
      '<h2>St Kilda CID</h2>' +
      order
        .filter(
          (k) => k !== 'coffee' && (!log.campaign || ids.includes('cid.' + k)),
        )
        .reverse()
        .map((k) => item('Enquiry', tasks[k][2]))
        .join('') +
      '<h2>Paradise Lodge</h2>' +
      ALL_EVIDENCE.filter((c) => !log.campaign || ids.includes(c.id))
        .map((c) => item(c.label, c.entry, c.image))
        .join('') +
      btn(1, 'Close file', 'dismiss') +
      '</section></div>',
    true,
  )
}
function turnSetting() {
  return 'Automatic turns ' + (live?.autoTurn ? 'on' : 'off')
}
function pause() {
  const instructions = live
    ? 'WASD or stick to walk. Drag or use arrows to look. F assists. Step towards Joey to help, then run to the office.'
    : 'Use the choices to play in illustrated mode. N opens the case file.'
  overlay(
    'paused',
    '<div class="sheet"><h2>Paused</h2><p>' +
      instructions +
      '</p>' +
      btn(1, 'Resume', 'dismiss') +
      btn(2, 'Case file', 'casefile') +
      btn(3, 'Return to title', 'title') +
      score.pauseControl() +
      (live && !reduced.matches
        ? '<button data-action="camera" aria-pressed="' +
          live.autoTurn +
          '">' +
          turnSetting() +
          '</button>'
        : '') +
      '</div>',
    true,
  )
}
function frame(
  image: string,
  speaker: string,
  line: string,
  actions: string,
  style = '',
  note = '',
) {
  overlay(
    'scene ' + style,
    '<img class="backdrop" alt="" src="' +
      image +
      '"><div class="dialogue">' +
      (note ? '<div class="context">' + note + '</div>' : '') +
      '<div class="small" data-reply>' +
      speaker +
      '</div><p>' +
      line +
      '</p>' +
      actions +
      '</div>' +
      (style === 'evening' || style.startsWith('toast') ? audioButton : ''),
  )
}
const line = (text: string) => '“' + text + '”'
const reply = (key: Beat, text: string) => btn(1, text, 'do-' + key)
function question(k: Exhibit) {
  const img =
    k === 'rakov'
      ? '/cid/rakov.webp'
      : ALL_EVIDENCE.find((e) => e.id === k)!.image
  frame(
    img,
    'Detective Miller',
    line(exhibits[k][1]),
    reply(k, 'Put it to Stewart') + btn(2, 'Choose another', 'back'),
    'exhibit-view',
    exhibits[k][0],
  )
}
function interview() {
  const standing = next() === 'talk'
  const last = log.done.at(-1) as Exhibit
  const [question, answer] = standing
    ? [introduction, acknowledgement]
    : leads.includes(last)
      ? [exhibits[last][1], exhibits[last][2]]
      : ['', replies['4.03']]
  const buttons = standing
    ? reply('talk', 'Sit down with Ken')
    : next() === 'office'
      ? reply('office', accusation)
      : log.choices
          .map((key, i) =>
            btn(
              i + 1,
              exhibits[key as Exhibit][1],
              (live ? 'do-' : 'show-') + key,
            ),
          )
          .join('')
  const asked = question
    ? '<span class="small">Detective Miller</span>' + line(question)
    : ''
  if (!live) {
    frame(pub('05'), 'Kenneth Stewart', line(answer), buttons, 'ken', asked)
    return
  }
  speech.innerHTML =
    (asked ? '<div class="asked">' + asked + '</div>' : '') +
    '<span class="small" data-reply>Kenneth Stewart</span><p>' +
    line(answer) +
    '</p><div class="subjects">' +
    buttons +
    '</div>'
  speech.scrollTop = 0
  live.talk(standing, leads.includes(last) ? last : undefined)
  resume()
}

function render() {
  const key = next()
  // Leave the cell gate and Rosie's epilogue clear of the daytime pub score.
  if (key === 'steps') score.stop()
  if (key && ['graham', 'joe', 'toast', 'last'].includes(key)) {
    score.evening()
    score.volume(key === 'last' ? 0.12 : 1)
  }
  if (wantsWalk()) {
    resume()
    return
  }
  if (key === 'talk' || leads.includes(key as Exhibit) || key === 'office') {
    interview()
    return
  }
  if (key === 'fight') {
    if (live) {
      live.accusation()
      resume()
      return
    }
    frame(
      pub('05'),
      'Detective Miller',
      line(accusation),
      btn(1, 'Wait for Ken’s answer', 'noise'),
      'ken',
    )
    return
  }
  if ((key === 'arrest' || key === 'custody') && !reduced.matches)
    prepared ??= prepareCell()
  if (key === 'challenge') {
    frame(
      pub('07'),
      'Kenneth Stewart',
      line(replies['4.12']),
      reply('challenge', threat),
      'arrest',
    )
    return
  }
  if (key === 'arrest') {
    frame(
      pub('07'),
      'Kenneth Stewart',
      line(replies['4.14']),
      reply('arrest', 'Place Stewart under arrest'),
      'arrest',
      '<span class="small">Detective Miller</span>' + line(threat),
    )
    return
  }
  if (key === 'custody') {
    frame(
      pub('07'),
      'Detective Miller',
      line(lines['4.15']),
      reply('custody', 'Take him in'),
      'arrest',
    )
    return
  }
  if (key === 'steps') {
    cell()
    return
  }
  if (key === 'thanks') {
    void audio?.close().catch(() => {})
    audio = undefined
    frame(
      pub('rosie'),
      'Detective Miller',
      line(lines['E.01']),
      reply('thanks', 'Listen to Rosie'),
      'grey',
      'Grey Street · Some days later',
    )
    return
  }
  if (key === 'room') {
    frame(
      pub('rosie'),
      'Rosie Lodge',
      line(lines['E.02']),
      btn(1, 'Let her finish', 'listen'),
      'grey',
    )
    return
  }
  if (key === 'leave') {
    frame(
      pub('rosie'),
      'Rosie Lodge',
      line(lines['E.05']),
      reply('leave', 'Wait a moment'),
      'grey',
      '<span class="small">Graham Miller</span>' + line(lines['E.04']),
    )
    return
  }
  if (key === 'evening') {
    frame(
      pub('rosie'),
      'Rosie Lodge',
      line(lines['E.06']),
      reply('evening', 'Chuckle and head to Mahoney’s'),
      'grey',
    )
    return
  }
  if (key === 'graham') {
    frame(
      pub('08'),
      'Mahoney’s',
      'That evening',
      reply('graham', 'Join Joey at the bar'),
      'evening',
    )
    return
  }
  if (key === 'joe') {
    frame(
      pub('09'),
      'Graham Miller',
      line(lines['E.07']),
      btn(1, lines['E.08'], 'do-joe'),
      'toast miller',
    )
    return
  }
  if (key === 'toast') {
    frame(
      pub('09'),
      'Joey Moretti',
      line(lines['E.09']),
      reply('toast', 'Raise a glass'),
      'toast',
      '<span class="small">Graham Miller</span>' + line(lines['E.08']),
    )
    return
  }
  if (key === 'last') {
    frame(
      pub('09'),
      'Joey Moretti',
      line(lines['E.10']),
      reply('last', 'Clink glasses'),
      'toast',
    )
    return
  }
  ending()
}
// Play committed choices only. Merely inspecting an exhibit stays silent.
const dialogue: Partial<Record<Beat, Spoken[]>> = {
  introduce: ['4.01', '4.02'],
  talk: ['4.03'],
  diary: ['4.04', '4.05'],
  lighter: ['4.06', '4.07'],
  rakov: ['4.08', '4.09'],
  office: ['4.10'],
  catch: ['4.12'],
  challenge: ['4.13', '4.14'],
  arrest: ['4.15'],
  steps: ['E.01'],
  thanks: ['E.02'],
  room: ['E.04', 'E.05'],
  leave: ['E.06'],
  graham: ['E.07'],
  joe: ['E.08', 'E.09'],
  toast: ['E.10'],
}
function advance(k: Beat) {
  if (!log.advance(k)) return
  if (k === 'arrest') {
    live?.dispose()
    live = undefined
  }
  render()
  playBeat(k)
}
function playBeat(k: Beat) {
  const ids = dialogue[k] ?? []
  if (!ids.length) return
  if (k === 'office' && live) {
    live.holdSpeech('accusation', playAt(cue, '4.10'))
    return
  }
  const protect = ['challenge', 'arrest', 'toast', 'office'].includes(k)
  void exchange(modal.hidden ? speech : modal, ids, protect)
}
// Start fetching during the arrest. No video decoder or autoplay permission
// is needed to show the gate, and no custody media loads on the pub walk.
let prepared: ReturnType<typeof prepareCell> | undefined

function prepareCell() {
  const portrait = new Image()
  portrait.src = '/pub/watchhouse.webp'
  portrait.alt = 'Kenneth Stewart in custody'
  const gate = new Image()
  gate.src = '/pub/bars.webp'
  gate.alt = ''
  const sound = fetch('/pub/cell-slam.mp3')
    .then((r) => (r.ok ? r.arrayBuffer() : undefined))
    .catch(() => undefined)
  return { portrait, gate, sound }
}

function cell() {
  const choices =
    '<div class="dialogue"><div class="small">Stewart in custody</div>' +
    reply('steps', 'Return to the Lodge') +
    '</div>'
  const still = () =>
    overlay(
      'scene custody',
      '<div class="cell-view"><img src="/pub/cell.webp" alt="Kenneth Stewart behind bars"></div>' +
        choices,
    )
  if (reduced.matches) return still()

  const { portrait, gate, sound } = prepared ?? prepareCell()
  prepared = undefined
  overlay(
    'scene custody',
    '<div class="cell-loading small" role="status">Loading the watchhouse…</div><div class="cell-view" role="img" aria-label="Steel bars slam shut in front of Kenneth Stewart."></div>' +
      choices,
  )
  const view = modal.querySelector<HTMLElement>('.cell-view')!
  const controls = modal.querySelector<HTMLElement>('.dialogue')!
  controls.hidden = true
  view.append(portrait, gate)
  const ctx = audio
  const decoded = sound
    .then((data) => data && ctx?.decodeAudioData(data))
    .catch(() => undefined)

  // Keep the still and the route back to Rosie available on a slow connection.
  const timeout = window.setTimeout(() => {
    if (view.isConnected) still()
  }, 4000)
  Promise.all([portrait.decode(), gate.decode()]).then(
    () => {
      window.clearTimeout(timeout)
      if (!view.isConnected) return
      modal.querySelector('.cell-loading')?.remove()
      view.classList.add('playing')
      const start = performance.now()
      // The gate and the recording hit the stop at 2.10s. Late audio joins
      // the running shot without delaying the animation or replaying the slam.
      void decoded.then((buffer) => {
        if (!buffer || !ctx || ctx.state !== 'running' || !view.isConnected)
          return
        const offset = (performance.now() - start) / 1000
        if (offset >= buffer.duration) return
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.connect(effectsOutput(ctx))
        source.start(0, offset)
      })
      window.setTimeout(() => {
        if (!view.isConnected) return
        controls.hidden = false
        controls.querySelector('button')!.focus({ preventScroll: true })
      }, 2800)
      window.setTimeout(() => {
        if (view.isConnected) advance('steps')
      }, 5200)
    },
    () => {
      window.clearTimeout(timeout)
      if (view.isConnected) still()
    },
  )
}
function stillToast() {
  frame(pub('10'), 'Mahoney’s', '', btn(1, 'Finish', 'finish'), 'toast')
}
function mixClink(video: HTMLVideoElement) {
  const level = effectsLevel()
  video.muted = level === 0
  if (!level) return
  try {
    video.volume = level
    if (Math.abs(video.volume - level) < 0.001) return
  } catch {
    // Some mobile browsers reserve media volume for the hardware buttons.
  }
  enableSound()
  if (audio) {
    try {
      audio.createMediaElementSource(video).connect(effectsOutput(audio))
    } catch {
      // Leave native playback available if Web Audio routing is unavailable.
    }
  }
}
function ending() {
  score.volume(0.06)
  if (reduced.matches) return stillToast()

  // The last reply has saved the case. Keep the clip inside that user gesture.
  overlay(
    'scene closing',
    '<video class="backdrop" playsinline poster="/pub/09.webp" src="/pub/to-crystal.mp4" aria-label="Graham and Joey clink glasses in memory of Crystal as the view pulls back."></video>',
  )
  const video = modal.querySelector('video')!
  mixClink(video)
  const finish = (show: () => void) => {
    if (!video.isConnected) return
    window.clearTimeout(timer)
    video.pause()
    show()
  }
  const fallback = () => finish(stillToast)
  // A stalled stream must never trap the player before the credits.
  let timer = window.setTimeout(fallback, 8000)
  video.ontimeupdate = () => {
    if (!video.isConnected) return
    window.clearTimeout(timer)
    timer = window.setTimeout(fallback, 8000)
  }
  video.onended = () => finish(credits)
  video.onerror = fallback
  video.play().catch((error) => {
    if (!video.isConnected) return
    if (error.name !== 'NotAllowedError') return fallback()
    video.muted = true
    video.play().catch(fallback)
  })
}
function credits() {
  score.credits()
  overlay(
    'scene final',
    `<div class="sheet">
      <header>
        <div class="small">The Paradise Lodge</div>
        <h2>The End</h2>
        <p>For Crystal Beckham</p>
      </header>
      <dl>
        <dt class="small">Designed by</dt>
        <dd>Slopicelli Andronis &amp; Claudia<br>at Rude Llama Co</dd>
        <dt class="small">Story by</dt>
        <dd>Billy Haddad</dd>
        <dt class="small">Image &amp; 3D by</dt>
        <dd>GPTImage, Meshy, Blender &amp; Three.js</dd>
        <dt class="small">Voices</dt>
        <dd>ElevenLabs</dd>
        <dt class="small">Original soundtrack by</dt>
        <dd>Rude Llama Co</dd>
      </dl>
      <div class="afterword">
        <a href="https://billyhaddad.com/books/the-paradise-lodge/" target="_blank" rel="noopener noreferrer">Read the novel ↗</a>
        ${btn(1, 'Return to title', 'title')}
      </div>
    </div>${audioButton}`,
  )
}
function start() {
  unlockVoices()
  if (title.hidden) return
  title.hidden = true
  if (!has('custody')) score.play('mahoneys-end')
  if (live || (next() === 'steps' && !reduced.matches)) enableSound()
  render()
  // Restore the current speaking card once on entry, never on a repaint.
  // Question previews and the chase are silent until the next player action.
  const last = log.done.at(-1)
  if (last && !wantsWalk()) playBeat(last)
}
function enableSound() {
  if (audio || !window.AudioContext) return
  try {
    audio = new AudioContext()
    void audio.resume().catch(() => {})
  } catch {
    /* Text cues stay on screen. */
  }
}
// Short heel and toe impacts, scheduled by distance rather than a loop.
function stepSound(pan: number, volume: number) {
  if (!audio || audio.state !== 'running') return
  const ctx = audio
  const out = ctx.createStereoPanner?.()
  if (out) {
    out.pan.value = pan
    out.connect(effectsOutput(ctx))
  }
  const start = ctx.currentTime
  for (const [offset, hz, level] of [
    [0, 103, 0.08],
    [0.056, 147, 0.025],
  ]) {
    const tone = ctx.createOscillator(),
      env = ctx.createGain(),
      time = start + offset
    tone.type = 'triangle'
    tone.frequency.setValueAtTime(hz * (0.91 + 0.17 * Math.random()), time)
    tone.frequency.exponentialRampToValueAtTime(42, time + 0.09)
    env.gain.setValueAtTime(0.001, time)
    env.gain.exponentialRampToValueAtTime(level * volume, time + 0.006)
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.103)
    tone.connect(env).connect(out ?? effectsOutput(ctx))
    tone.start(time)
    tone.stop(time + 0.11)
  }
}
// A chair scrapes and two pool balls strike before Miller turns.
// The caption carries the same information in silent play.
function disturbance() {
  enableSound()
  if (!audio) return
  try {
    const ctx = audio
    void ctx.resume().catch(() => {})
    const noise = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * 0.42),
      ctx.sampleRate,
    )
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    for (const [offset, frequency, decay, volume] of [
      [0, 164, 0.29, 0.63],
      [0.07, 1350, 0.081, 0.29],
      [0.138, 1820, 0.074, 0.18],
      [0.2, 514, 0.38, 0.38],
      [0.51, 130, 0.18, 0.56],
    ]) {
      const when = ctx.currentTime + offset,
        source = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        gain = ctx.createGain()
      source.buffer = noise
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(frequency, when)
      filter.frequency.exponentialRampToValueAtTime(
        frequency * 0.68,
        when + decay,
      )
      gain.gain.setValueAtTime(volume, when)
      gain.gain.exponentialRampToValueAtTime(0.001, when + decay)
      source.connect(filter).connect(gain).connect(effectsOutput(ctx))
      source.start(when)
      source.stop(when + decay)
    }
  } catch {
    /* The caption remains available. */
  }
}
type Take = 'split' | 'help' | 'turn'
function illustratedAction(take: Take) {
  const heading =
    take === 'help'
      ? 'Constable Joey Moretti'
      : take === 'split'
        ? 'Pool table'
        : 'Office door'
  const prompt = take === 'help' ? line(lines['4.11']) : ''
  const pending =
    take === 'turn'
      ? 'Miller turns back towards the bar.'
      : take === 'split'
        ? 'Moretti runs between the two men and pulls them apart.'
        : 'Miller stands up.'
  const choice =
    take === 'help'
      ? btn(1, 'Turn back to Stewart', 'pursue')
      : btn(1, 'Stand up to help', 'help')
  const panel =
    '<div class="dialogue" aria-live="polite"><span class="sr-only">' +
    pending +
    '</span></div>'
  const complete = () => {
    if (take === 'turn') {
      advance('fight')
      return
    }

    const box = modal.querySelector<HTMLElement>('.dialogue')!
    box.innerHTML =
      '<div class="small" data-reply>' +
      heading +
      '</div>' +
      (prompt ? '<p>' + prompt + '</p>' : '') +
      choice
    box.querySelector('button')!.focus({ preventScroll: true })
    if (take === 'help') void exchange(box, ['4.11'], true)
  }
  const clip = !reduced.matches && take !== 'help'
  overlay(
    'scene action illustrated ' + take,
    (clip
      ? '<video class="backdrop" playsinline muted src="/pub/' +
        take +
        '.mp4" poster="/pub/06.webp"></video>'
      : '<img class="backdrop" src="/pub/06.webp" alt="Joey separates the men at the pool table">') +
      panel,
  )
  const video = modal.querySelector('video')
  if (!video) {
    complete()
    return
  }
  let finished = false
  const finish = () => {
    if (video.isConnected && !finished) {
      finished = true
      complete()
    }
  }
  video.onended = video.onerror = finish
  video.muted = true
  void video.play().catch(finish)
  setTimeout(finish, 5200)
}

function doAction(action: string) {
  if (action === 'camera' && live) {
    live.autoTurn = !live.autoTurn
    const button = modal.querySelector<HTMLButtonElement>(
      '[data-action=camera]',
    )!
    button.textContent = turnSetting()
    button.setAttribute('aria-pressed', String(live.autoTurn))
    return
  }
  if (action === 'finish') {
    credits()
    return
  }
  if (action === 'title') {
    location.assign(location.pathname)
    return
  }
  if (action === 'start') {
    start()
    return
  }
  if (action === 'act' || action === 'next') {
    act()
    return
  }
  if (action === 'pauseGame') {
    pause()
    return
  }
  if (action === 'casefile') {
    casefile()
    return
  }
  if (action === 'dismiss') {
    resume()
    return
  }
  if (action === 'back') {
    interview()
    return
  }

  if (action === 'noise') {
    disturbance()
    frame(
      pub('05'),
      'Mahoney’s',
      'A loud fight has broken out behind you.',
      btn(1, 'Turn around', 'turn'),
      'ken',
    )
    return
  }
  if (action === 'turn') {
    illustratedAction('split')
    return
  }
  if (action === 'help') {
    illustratedAction('help')
    return
  }
  if (action === 'pursue') {
    illustratedAction('turn')
    return
  }
  if (action === 'listen') {
    frame(
      pub('rosie'),
      'Rosie Lodge',
      line(lines['E.03']),
      reply('room', lines['E.04']),
      'grey',
    )
    void playAt(modal, 'E.03')
    return
  }
  if (action.startsWith('show-')) question(action.slice(5) as Exhibit)
  if (action.startsWith('do-')) {
    if (action === 'do-custody' && !reduced.matches) {
      enableSound()
      void audio?.resume().catch(() => {})
    }
    advance(action.slice(3) as Beat)
  }
}
document.addEventListener('click', (e) => {
  const action = (e.target as Element).closest('button')?.dataset.action
  if (action) doAction(action)
})
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return
  if (e.repeat && e.key === 'Enter') e.preventDefault()
  const key = e.key.toLowerCase()
  if (!title.hidden) {
    if (key === 'enter' && !el('enter').hidden && !e.repeat) {
      e.preventDefault()
      start()
    }
    return
  }
  if (!modal.hidden) {
    if (key === 'tab') {
      const all = Array.from(
        modal.querySelectorAll<HTMLElement>(
          'button:not(:disabled),a[href],.case-scroll',
        ),
      )
      const i = all.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus()
    }
    if (e.repeat) return
    if (
      (key === 'escape' || key === 'n') &&
      (mode === 'paused' || mode === 'dossier')
    )
      resume()
    if (/^[1-3]$/.test(key))
      modal
        .querySelectorAll<HTMLButtonElement>('.option')
        [Number(key) - 1]?.click()
    return
  }
  if (e.repeat) return
  if (key === 'escape') pause()
  if (key === 'n') casefile()
  if (/^[1-3]$/.test(key) && !speech.hidden)
    speech
      .querySelectorAll<HTMLButtonElement>('button')
      [Number(key) - 1]?.click()
  if (key === 'f' || key === 'e') act()
})
async function init() {
  const music = !has('custody')
    ? score.prepare('mahoneys-end')
    : has('evening')
      ? score.prepare('last-orders')
      : undefined
  document.body.classList.add('cid', 'walking', 'pub')
  el('loc').querySelector('h2')!.textContent = 'Mahoney’s'
  el('loc').querySelector('.small')!.textContent = 'Chapter Four  /  St Kilda'
  el('title').querySelector('h1')!.textContent = 'Mahoney’s'
  title.querySelector('.the')!.textContent = 'CHAPTER FOUR'
  title.querySelector('.small')!.textContent = 'St Kilda  ·  27 February 1994'
  el('tips').innerHTML = '<kbd>WASD</kbd> Walk <span>· Drag to look</span>'
  el('pad').replaceChildren()
  el('aim').hidden = el('ask').hidden = el('call').hidden = true
  el('enter').firstChild!.textContent = log.done.length
    ? 'Resume the case '
    : 'Enter the bar '
  el('load').firstElementChild!.setAttribute('style', 'width:45%')
  if (!has('catch')) {
    try {
      const { walk } = await import('./walk.ts')
      live = await walk(
        pursuit(),
        has('talk') ? 'seated' : has('introduce') ? 'standing' : false,
        focus,
        changed,
        () => advance('catch'),
        still,
        stepSound,
      )
    } catch (err) {
      console.warn('Pub renderer unavailable', err)
    }
    if (!live) still()
  }
  if (!live && !has('catch')) {
    el('enter').firstChild!.textContent = 'Use illustrated mode '
    const retry = document.createElement('button')
    retry.id = 'retry-3d'
    retry.textContent = 'Retry 3D'
    retry.onclick = () => location.reload()
    el('enter').after(retry)
  }
  const mode = live
    ? ''
    : has('catch')
      ? has('custody')
        ? 'Epilogue'
        : 'Office'
      : '3D unavailable on this browser'
  const progress = log.campaign
    ? ''
    : log.source?.completed.includes('scene5')
      ? 'Replay'
      : 'Preview'
  el('mode').textContent = [mode, progress].filter(Boolean).join(' · ')
  await music
  el('loading').hidden = true
  el('mode').hidden = !el('mode').textContent
  el('enter').hidden = false
}
void init().catch(() => {
  el('loading').innerHTML = '<a href="">Retry Chapter Four</a>'
})
