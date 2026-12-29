import { lines } from '../dialogue/stage1.ts'
import { playAt } from '../dialogue/play.ts'
import { stopVoices, unlockVoices } from '../dialogue/voices.ts'
import { score } from '../score.ts'
import '../cid/station.css'
import './chase.css'
import {
  interviewURL,
  record,
  questions,
  isPrint,
} from '../interview/record.ts'
import { btn } from '../options.ts'
import { Save } from '../core/save.ts'
import { ALL_EVIDENCE } from '../case/evidence.ts'
import {
  checks,
  names,
  stations,
  tasks,
  order,
  type Person,
} from '../cid/progress.ts'

const el = (id: string) => document.getElementById(id)!
const save = new Save(),
  source = save.read()
const resumeInterview =
  new URLSearchParams(location.search).get('scene') === 'interview' ||
  (source?.current === 'scene4' && source.completed.includes('scene3'))
let log = resumeInterview ? record(save) : undefined
let answer: ((key: string) => boolean) | undefined
const replay = source?.completed.includes('scene3')
const campaign = source?.completed.includes('scene2') && !replay
const clues = ALL_EVIDENCE.filter((e) =>
  campaign || replay ? source?.evidence.includes(e.id) : e.id !== 'statement',
)
const done = order.filter(
  (t) => (!campaign && !replay) || source?.evidence.includes('cid.' + t),
)
const game = el('game'),
  modal = el('modal')
let previous: HTMLElement | null = null
let live: Awaited<ReturnType<typeof import('./walk.ts').chaseView>>
const stops = ['street', 'passage', 'yard', 'fence', 'lane']
let stage = 'street',
  waiting = false,
  radioTimer = 0
const captions: Record<string, string> = {
  street: 'Victor Rakov',
  passage: 'Round the side',
  yard: 'The back yard',
  fence: 'The back fence',
  lane: 'He’s gone.',
  search: 'Look down and right',
  custody: 'Joey Moretti',
  'close-up': '',
  smile: '',
}
function focus(where: string, moving: boolean) {
  const changed = stage !== where
  stage = where
  if (changed && where === 'smile') score.stop(1.6)
  const close = where === 'close-up' || where === 'smile'
  const looking = where === 'search' || where === 'custody'
  const key = where + moving
  if (el('focusbar').dataset.actionKey === key) return
  el('focusbar').dataset.actionKey = key
  el('loc').querySelector('h2')!.textContent =
    where === 'street'
      ? '14 Regent St'
      : where === 'lane' || looking || close
        ? 'Rear lane'
        : 'Rakov’s place'
  el('focusname').textContent = captions[where]
  const action = moving
    ? 'Stop'
    : close
      ? lines['3.04']
      : where === 'custody'
        ? 'Joey'
        : where === 'search'
          ? 'Look'
          : where === 'street'
            ? 'Approach'
            : where === 'fence'
              ? 'Look'
              : 'Follow'
  el('touchwords').textContent = moving ? 'Stop ›' : action + ' ›'
  el('touchverb').textContent = el('verb').textContent = action
  el('glass').setAttribute('href', moving ? '#cross' : '#right')
  document.body.classList.toggle('survey', looking)
  document.body.classList.toggle('found-joey', where === 'custody')
  document.body.classList.toggle('joey-close', close)
  document.body.classList.toggle('push-in', where === 'close-up')
  if (!close) el('lane-radio').hidden = !looking
  if (changed && (looking || close)) scheduleCall()
  if (looking)
    el('tips').innerHTML = !live
      ? 'F · Continue'
      : '<kbd>← ↑ ↓ →</kbd> Look <span>· Drag to look</span>'
  document.body.classList.toggle('empty-lane', where === 'lane')
}
function still(where: string) {
  const image = el('room') as HTMLImageElement
  image.src = '/prahran/' + (where === 'search' ? 'lane' : where) + '.webp'
  image.alt =
    where === 'smile'
      ? 'Joey looks up at Graham with a small smile.'
      : where === 'custody'
        ? 'Joey Moretti kneels beside Rakov, holding him on the ground in the lane.'
        : captions[where]
  focus(where, false)
  if (where === 'lane') arrived()
}
function fallback() {
  live = undefined
  document.body.classList.add('static-cid')
  el('tips').textContent = 'F · Continue'
  still(stage === 'close-up' ? 'smile' : stage)
}
function follow() {
  if (log || waiting || !modal.hidden || game.inert) return
  if (stage === 'smile') return finish()
  if (stage === 'close-up') return
  if (stage === 'custody') return // The same sight-line hold applies to F/E.
  if (live) live.follow()
  else if (stage === 'search') still('custody')
  else still(stops[stops.indexOf(stage) + 1])
}
// The radio cue leaves the view free. Only open the portrait after
// Miller has actually held both men in sight, not as he sweeps past.
let radio: Promise<boolean> | undefined
function scheduleCall() {
  clearTimeout(radioTimer)
  if (!modal.hidden || document.hidden) return
  if (waiting) {
    radioTimer = window.setTimeout(() => {
      waiting = false
      radio = playAt(el('lane-radio'), '3.01')
      if (live) live.search()
      else still('search')
    }, 1300)
  } else if (stage === 'custody') {
    radioTimer = window.setTimeout(async () => {
      // A fast turn should not clip the end of Joey's radio call.
      const ticket = radioTimer
      await radio
      if (
        ticket === radioTimer &&
        stage === 'custody' &&
        modal.hidden &&
        !document.hidden
      )
        acknowledge()
    }, 850)
  }
}
function arrived() {
  waiting = true
  scheduleCall()
}
document.addEventListener('visibilitychange', scheduleCall)
function dismiss() {
  score.resume()
  modal.hidden = true
  modal.replaceChildren()
  game.inert = false
  live?.pause(false)
  const target = previous?.isConnected
    ? previous
    : el('game').querySelector<HTMLElement>('#exchange button:not([inert])')
  target?.focus({ preventScroll: true })
  scheduleCall()
}
const say = (person: string, line: string, choices: string, kind = '') =>
  panel(
    'conversation ' + kind,
    '<div class="interview"><div class="small">' +
      person +
      '</div><p>“' +
      line +
      '”</p>' +
      choices +
      '</div>',
  )
const card = (
  title: string,
  description: string,
  options: string,
  image = '',
) =>
  panel(
    '',
    '<div class="sheet">' +
      image +
      '<div class="small">' +
      (log ? 'St Kilda CID' : 'Prahran') +
      ' &nbsp; / &nbsp; 26 Feb 1994</div><h2>' +
      title +
      '</h2><p>' +
      description +
      '</p>' +
      options +
      '</div>',
  )
function panel(kind: string, html: string) {
  if (!score.paused) stopVoices()
  score.volume(kind === 'dossier' ? 0.45 : 1)
  if (kind === 'ending') score.stop()
  clearTimeout(radioTimer)
  if (modal.hidden) previous = document.activeElement as HTMLElement
  game.inert = true
  live?.pause(true)
  modal.className = 'screen mask ' + kind
  modal.innerHTML =
    (kind === 'ending' || kind.includes('conversation')
      ? ''
      : '<button aria-label="Close" class="close" data-action="dismiss"><svg><use href="#cross"/></svg></button>') +
    html
  modal.hidden = false
  modal.scrollTop = 0
  modal
    .querySelector<HTMLElement>('.case-scroll, .option:not(:disabled)')
    ?.focus({ preventScroll: true })
}
function casefile() {
  score.pause()
  const entry = (a: string, b: string, img = '') =>
    '<article>' + img + '<div><h3>' + a + '</h3>' + b + '</div></article>'
  panel(
    'dossier',
    '<div class="case-scroll" role="region" aria-label="Case file" tabindex="0"><section class="case"><header><div class="small">' +
      (log ? 'Interview Room 1' : 'Prahran') +
      ' &nbsp; / &nbsp; Chapter Three</div><h2>Crystal Beckham</h2><div class="small">' +
      '26 February 1994</div></header>' +
      (log
        ? [...log.notes]
            .reverse()
            .filter((key) => !isPrint(key))
            .map((key) => entry('Rakov · Interview', questions[key][2]))
            .join('')
        : '') +
      entry(
        '14 Regent Street',
        log ||
          stage === 'custody' ||
          stage === 'smile' ||
          stage === 'close-up' ||
          live?.seen()
          ? 'Moretti caught Rakov on the other side of the fence.'
          : stage === 'street'
            ? 'Victor Rakov. His prints are on the hammer. I want a word with him.'
            : waiting || stage === 'search'
              ? 'Lost him over the back fence.'
              : 'Rakov took one look at me and bolted. He went round the back.',
      ) +
      '<h2>St Kilda CID</h2>' +
      [...done]
        .reverse()
        .filter((k) => k !== 'coffee')
        .map((k) =>
          entry(
            checks.find((id) => id === k)
              ? 'Terminal · ' + names[k as Person]
              : stations[tasks[k][0]][0],
            tasks[k][2],
            k === 'prints'
              ? '<img src="/cid/rakov.webp" alt="Rakov’s record">'
              : '',
          ),
        )
        .join('') +
      '<h2>Paradise Lodge</h2>' +
      clues
        .map((e) =>
          entry(
            e.label,
            e.entry,
            '<img loading="lazy" alt="' + e.alt + '" src="' + e.image + '">',
          ),
        )
        .join('') +
      btn(1, 'Close file', 'dismiss') +
      '</section></div>',
  )
}

function start() {
  unlockVoices()
  score.play(log ? 'interview-tape' : 'prahran-laneway')
  game.inert = false
  el('title').hidden = true
  live?.pause(false)
}
async function finish() {
  const caption = el('lane-radio').cloneNode(false) as HTMLElement
  el('lane-radio').remove()
  caption.innerHTML =
    '<span class="small">Detective Miller</span>“' + lines['3.04'] + '”'
  document.body.append(caption)
  caption.hidden = false
  const entering = playAt(caption, '3.04').then(() => caption.remove())
  // Keep the unlocked audio context when we cut from Joey to Interview Room 1.
  game.inert = true
  live?.pause(true)
  const current = save.read()
  if (
    campaign &&
    current?.current === 'scene3' &&
    !current.completed.includes('scene3')
  ) {
    save.completeScene('scene3', [...current.evidence, 'prahran.custody'])
  }
  log = record(save)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  try {
    const cut = reduced
      ? Promise.resolve()
      : game.animate({ opacity: [1, 0] }, 650).finished
    score.play('interview-tape', cut)
    await cut
    game.style.opacity = '0'
    live?.dispose()
    live = undefined
    document.body.classList.remove(
      'walking',
      'cid',
      'prahran',
      'static-cid',
      'joey-close',
    )
    history.replaceState(null, '', interviewURL)
    await load(entering)
    game.style.removeProperty('opacity')
    if (!reduced) game.animate({ opacity: [0, 1] }, 850)
  } catch {
    // The scene checkpoint can also be opened as a standalone page.
    location.replace(interviewURL)
  }
}
function endChapter() {
  panel(
    'ending',
    '<div class="sheet"><div class="small">The Paradise Lodge</div><h2>End of Chapter Three</h2><p>Next · Mahoney’s</p>' +
      btn(1, 'Continue to Mahoney’s', 'mahoneys') +
      btn(2, 'Return to title', 'title') +
      '</div>',
  )
}
function acknowledge() {
  el('lane-radio').hidden = true
  say(
    'Constable Joey Moretti',
    lines['3.02'],
    btn(1, lines['3.03'], 'praise'),
    'custody-call',
  )
  playAt(modal, '3.02')
}
const actions: Record<string, () => void> = {
  start,
  dismiss,
  casefile,
  act: follow,
  next: follow,
  pauseGame: () =>
    card(
      'Paused',
      log
        ? 'Choose a question or a photo by number or touch. Tap the top print or press F to turn it over. N opens the case file.'
        : stage === 'search' || stage === 'custody'
          ? 'Look down and right with the arrows or by dragging. Use Look for a guided turn. When Joey speaks, choose “Good work, Joey.”'
          : stage === 'close-up' || stage === 'smile'
            ? 'When you’re ready, choose “Bring him in” to return to CID.'
            : live
              ? 'Follow Rakov round the back. Use WASD or the stick to move. Drag or use the arrows to look. F follows or stops. Take your time.'
              : 'Use Follow or F to go round the back.',
      btn(1, 'Resume', 'dismiss') +
        btn(2, 'Case file', 'casefile') +
        btn(3, 'Return to title', 'title') +
        score.pauseControl(),
    ),
  praise: () => {
    const caption = el('lane-radio')
    caption.innerHTML =
      '<span class="small">Detective Miller</span>“' + lines['3.03'] + '”'
    caption.hidden = false
    void playAt(caption, '3.03')
    dismiss()
    if (live) live.praise()
    else still('smile')
  },
  mahoneys: () => location.assign('?chapter=4'),
  title: () => location.assign(location.pathname),
}
document.addEventListener('click', (e) => {
  const action = (e.target as Element).closest('button')?.dataset.action
  if (action) actions[action]?.()
  else if (
    !modal.hidden &&
    modal.classList.contains('custody-call') &&
    ((e.target as Element).closest('.interview') ||
      live?.onJoey(e.clientX, e.clientY))
  )
    actions.praise()
})
window.addEventListener('keydown', (e) => {
  if (e.repeat && e.key === 'Enter') {
    e.preventDefault()
    return
  }
  if (e.altKey || e.ctrlKey || e.metaKey || (log && !answer)) return
  if (!el('title').hidden) {
    if (
      e.key === 'Enter' &&
      !el('enter').hidden &&
      document.activeElement === document.body
    ) {
      e.preventDefault()
      start()
    }
    return
  }
  if (!modal.hidden) {
    if (
      modal.classList.contains('custody-call') &&
      !e.repeat &&
      /^[ef]$/i.test(e.key)
    ) {
      e.preventDefault()
      actions.praise()
      return
    }
    if (e.key === 'Escape' || e.code === 'KeyN') {
      if (!modal.matches('.ending,.conversation')) dismiss()
      return
    }

    if (!e.repeat && /^\d$/.test(e.key)) {
      const opts = modal.querySelectorAll<HTMLButtonElement>('.option')
      opts[+e.key - 1]?.click()
    }
    if (e.key === 'Tab') {
      const all = Array.from(
        modal.querySelectorAll<HTMLElement>(
          'button:not(:disabled),.case-scroll',
        ),
      )
      const i = all.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus()
    }
    return
  }
  if (
    log &&
    (e.key === 'Escape' || /^[1-5ef]$/i.test(e.key)) &&
    !e.repeat &&
    answer?.(e.key === 'Escape' ? e.key : e.key.toLowerCase())
  ) {
    e.preventDefault()
    return
  }
  const key: Record<string, string> = {
    KeyE: 'next',
    KeyF: 'act',
    KeyN: 'casefile',
    Escape: 'pauseGame',
  }

  if (key[e.code] && !e.repeat) {
    e.preventDefault()
    if (!e.repeat) actions[key[e.code]]()
  }
})

async function load(entering?: Promise<void>) {
  const music = entering
    ? undefined
    : score.prepare(log ? 'interview-tape' : 'prahran-laneway')
  if (log) {
    el('title').style.background = '#090706'
    document.body.classList.add('questioning')
    document.title = 'The Paradise Lodge • Chapter Three · Interview Room 1'
    el('title').querySelector('article')!.hidden = true
    el('loading').firstChild!.textContent = 'St Kilda CID · Interview Room 1'
    el('load').firstElementChild!.setAttribute('style', 'width:60%')
    el('loc').querySelector('.small')!.textContent = 'Chapter Three  /  CID'
    el('loc').querySelector('h2')!.textContent = 'Interview Room 1'
    const { interviewRoom } = await import('../interview/room.ts')
    const room = await interviewRoom(log, endChapter)
    await Promise.all([entering, music])
    answer = room.answer
    start()
    room.begin()
    if (!entering) score.resumePrompt()
    return
  }
  document.body.classList.add('cid', 'walking', 'prahran')
  const cue = document.createElement('div')
  cue.id = 'lane-radio'
  cue.hidden = true

  cue.innerHTML =
    '<span class="small">Moretti · Radio</span>“' + lines['3.01'] + '”'
  game.append(cue)
  el('loc').querySelector('.small')!.textContent = 'Chapter Three  /  Prahran'
  el('tips').innerHTML =
    '<kbd>WASD</kbd> Run <span>· Drag to look</span><button data-action="next"><kbd>E</kbd> Follow</button>'
  el('pad').setAttribute('aria-label', 'Drag to move')
  el('ask').hidden = el('call').hidden = true
  el('aim').classList.add('idle')
  el('title').querySelector('h1')!.textContent = 'Rakov'
  el('title').querySelector('.the')!.textContent = 'CHAPTER THREE'
  el('title').querySelector('.small')!.textContent =
    'Prahran  ·  26 February 1994'
  el('enter').firstChild!.textContent = 'Get out of the car '
  el('load').firstElementChild!.setAttribute('style', 'width:40%')
  try {
    const { chaseView } = await import('./walk.ts')
    live = await chaseView(focus, arrived, fallback)
  } catch (e) {
    console.warn('Street renderer unavailable', e)
  }
  await music
  if (!live) fallback()
  el('mode').textContent = !live
    ? 'Illustrated mode'
    : campaign
      ? ''
      : replay
        ? 'Replay · Progress protected'
        : 'Chapter preview · Progress won’t be saved'
  el('mode').hidden = !el('mode').textContent
  el('loading').hidden = true
  el('enter').hidden = false
}
void load().catch(() => {
  el('loading').innerHTML = '<a href="">Retry loading Chapter Three</a>'
})
