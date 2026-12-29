import { exchange, playAt, reception as playReception } from './dialogue/play.ts'
import { script, clueLines, voiceId } from './dialogue/script.ts'
import { speak, stopVoices, unlockVoices } from './dialogue/voices.ts'
import { score } from './score.ts'
import { btn } from './options.ts'
import { CaseFile } from './case/casefile.ts'
import {
  bedTarget,
  doors,
  corner,
  exitSteps,
  car,
  landing,
  gate,
  route,
  viewpoints,
  location as zoneAt,
  tape,
  entry,
  reception,
  stairs,
  roomDoor,
  down as descend,
  hammer,
  kitchen,
  hall,
  parlour,
  rosie,
  diary,
  lighter,
  sill,
  coop,
  returnDoor,
} from './room/layout.ts'
import {
  bedsideEvidence,
  lane,
  hammerClue,
  diaryClue,
  lighterClue,
  sillClue,
  frame,
  note,
  type EvidenceDef,
} from './case/evidence.ts'
import { Save } from './core/save.ts'
import { atDresser, observations } from './dialogue/moretti.ts'
import { DialogueRunner } from './dialogue/runner.ts'

const el = (id: string) => document.getElementById(id) as HTMLElement
const modal = el('modal'),
  game = el('game'),
  room = el('room') as HTMLImageElement
const file = new CaseFile(),
  save = new Save(),
  dialogue = new DialogueRunner()
const replay = new Save('paradise-lodge.v2.replay')
const replaying = () => save.read()?.completed.includes('scene1') ?? false
if (!replaying()) {
  el('title').classList.add('opening')
  for (const id of save.read()?.evidence ?? []) file.file(id, 'prior_save')
}
const bedImage = '/room/bed-wide.webp'
const dresserImage = room.getAttribute('src')!
const dresserAlt = room.alt
const bedAlt =
  'Crystal Beckham lies on the bed in a cream floral dress. A lamp is lit beside her.'
function stop(
  id: number,
  name: string,
  verb: string | undefined,
  alt: string,
  evidence?: EvidenceDef,
  y = 0.5,
) {
  return {
    name,
    verb,
    alt,
    evidence,
    x: 0.5,
    y,
    width: 0.14,
    height: 0.19,
    image: '/chapter/view-' + id + '.webp',
  }
}
const items = [
  { name: 'Constable Moretti', x: 0.123, y: 0.332, width: 0.071, height: 0.38 },
  {
    name: frame.label,
    x: 0.585,
    y: 0.498,
    width: 0.08,
    height: 0.125,
    evidence: frame,
  },
  {
    name: note.label,
    x: 0.713,
    y: 0.52,
    width: 0.048,
    height: 0.05,
    evidence: note,
  },
  { name: 'Crystal Beckham', x: 0.572, y: 0.538, width: 0.234, height: 0.132 },
  {
    name: 'Shared verandah',
    x: 0.5,
    y: 0.49,
    width: 0.21,
    height: 0.41,
    verb: 'Step out',
    image: '/room/doors.webp',
    alt: 'Open French doors lead out to the shared iron verandah.',
  },
  {
    name: 'Verandah corner',
    x: 0.5,
    y: 0.51,
    width: 0.25,
    height: 0.32,
    verb: 'Follow',
    image: '/room/front.webp',
    alt: 'The verandah turns right above Grey Street.',
  },
  {
    name: 'Back stairs',
    x: 0.5,
    y: 0.5,
    width: 0.16,
    height: 0.29,
    verb: 'Approach',
    image: '/room/side.webp',
    alt: 'Timber boards run along the side of the Lodge to the top of a staircase.',
  },
  {
    name: 'Lane gate',
    x: 0.5,
    y: 0.5,
    width: 0.18,
    height: 0.32,
    evidence: lane,
    image: lane.image,
    alt: lane.alt,
  },
  {
    name: 'Room 1A',
    x: 0.5,
    y: 0.49,
    width: 0.25,
    height: 0.43,
    verb: 'Enter',
    image: '/room/return.webp',
    alt: 'The French doors seen from the verandah.',
  },
  stop(
    tape,
    'Police tape',
    'Walk through',
    'Two constables guard the marble steps. Moretti waits at the tape.',
    undefined,
    0.8,
  ),
  stop(
    entry,
    'Front steps',
    'Enter',
    'The marble steps lead up to the front entrance.',
  ),
  stop(
    reception,
    'Rosie at reception',
    'Talk',
    'Rosie Lodge stands behind the counter.',
  ),
  stop(stairs, 'Main stairs', 'Climb', 'The stairs turn at the first floor.'),
  stop(roomDoor, 'Room 1A', 'Enter', 'Moretti waits by the door of 1A.'),
  stop(
    descend,
    'Back stairs',
    'Go down',
    'The back stairs descend to a fenced yard.',
  ),
  stop(hammer, hammerClue.label, undefined, hammerClue.alt, hammerClue, 0.56),
  stop(
    kitchen,
    'Back door',
    'Enter',
    'An open back door leads into the kitchen.',
  ),
  stop(
    hall,
    'Kitchen',
    'Walk through',
    'A clear path between the benches leads to the hall.',
  ),
  stop(
    parlour,
    'Parlour',
    'Enter',
    'The parlour opens on the right, across from reception.',
  ),
  stop(
    rosie,
    'Rosie Lodge',
    'Talk',
    'Rosie waits beside a lamp in the parlour.',
  ),
  stop(
    diary,
    diaryClue.label,
    undefined,
    'An open diary lies on the coffee table.',
    diaryClue,
  ),
  stop(lighter, lighterClue.label, undefined, lighterClue.alt, lighterClue),
  stop(sill, sillClue.label, undefined, sillClue.alt, sillClue),
  stop(
    coop,
    'Shed and chook run',
    'Approach',
    'The shed and chicken wire seen from the foot of the stairs.',
  ),
  stop(
    exitSteps,
    'Front steps',
    'Go down',
    'The marble steps lead down to Grey Street.',
  ),
  stop(
    car,
    'Miller’s car',
    'Get in',
    'The sedan waits by the kerb on Grey Street.',
  ),
]
let cleared = false,
  interviewed = false,
  departing = false
let currentClue: EvidenceDef | undefined
const roomClues = [...bedsideEvidence, frame, note, lighterClue, sillClue]
const missingRoom = () => roomClues.filter((e) => !file.has(e.id))
const yardDone = () => file.has('hammer') && file.has('lane')
let zone = 'Grey Street',
  moving = false,
  near = false,
  markerVisible = false
let greeted = false,
  upstairs = false
const movedRosie = () => greeted && upstairs
let active: number = tape,
  backFocus: HTMLElement | null = null
let inspection:
  { dispose: () => void; turn: (delta: number) => void } | undefined
let pending = 0

let live: Awaited<ReturnType<typeof import('./room/walk.ts').walk>>
const tips = el('tips').innerHTML
function fallback() {
  live = undefined
  el('mode').textContent = 'Illustrated mode · 3D unavailable'
  if (el('loading').hidden) el('mode').hidden = false
  document.body.classList.remove('walking')
  el('tips').innerHTML = tips
  el('touchwords').hidden = false
  el('touchwords').textContent = 'Swipe to look around'
  el('pad').removeAttribute('aria-label')
  moving = false
  aim()
}
// The illustrated route has a separate still for the front steps.
function departureTarget() {
  return live || zone === 'Grey Street' || zone === 'Front steps'
    ? car
    : exitSteps
}
function suggest() {
  if (departing) return departureTarget()
  switch (zone) {
    case 'Grey Street':
      return tape
    case 'Front steps':
      return entry
    case 'Reception':
    case 'Foyer':
    case 'Hallway':
      return !greeted ? reception : cleared && yardDone() ? parlour : stairs
    case 'Main stairs':
    case 'First floor':
      return roomDoor
    case 'Verandah':
      return landing
    case 'Back stairs':
      return hammer
    case 'Backyard':
      return !file.has('hammer') ? hammer : !file.has('lane') ? gate : kitchen
    case 'Kitchen':
      return hall
    case 'Parlour':
      return interviewed ? diary : movedRosie() ? rosie : reception
    default:
      return bedTarget
  }
}
const rosiePortrait = new Image()
function track(
  id: number,
  x: number,
  y: number,
  area: string,
  walking: boolean,
  close: boolean,
) {
  if (zone !== area) {
    zone = area
    el('loc').querySelector('h2')!.textContent = area
  }
  if (greeted && (zone === 'First floor' || zone === 'Room 1A')) upstairs = true
  active = id < 0 ? suggest() : id
  moving = walking
  markerVisible = id >= 0 && !moving
  near = close
  const button = el('aim')
  button.style.left = x + 'px'
  button.style.top = y + 'px'
  button.classList.toggle('idle', !markerVisible)
  if ((active === entry || active === reception) && !rosiePortrait.src)
    rosiePortrait.src = '/art/rosie.webp'
  const item = items[active]
  const talkable = active === 0 || active === rosie || active === reception
  const verb = moving
    ? 'Stop'
    : !markerVisible
      ? 'Walk to'
      : !near &&
          (item.evidence || talkable || active === bedTarget || active === car)
        ? 'Approach'
        : active === 0
          ? 'Talk'
          : (item.verb ?? 'Examine')
  const key = active + '-' + verb
  if (el('focusbar').dataset.actionKey === key) return
  el('focusbar').dataset.actionKey = key
  el('touchwords').hidden = moving
  el('ask').hidden = el('call').hidden = active === 0
  el('verb').textContent = el('touchverb').textContent = verb
  el('glass').setAttribute(
    'href',
    moving
      ? '#cross'
      : verb === 'Talk'
        ? '#chat'
        : verb === 'Examine'
          ? '#search'
          : '#right',
  )
  el('focusname').textContent = item.name
  button.setAttribute(
    'aria-label',
    (live && verb !== 'Talk' && verb !== 'Examine' ? 'Select' : verb) +
      ' ' +
      item.name,
  )
}
async function prepare() {
  try {
    const { walk } = await import('./room/walk.ts')
    live = await walk(
      el('stage'),
      el('pad'),
      track,
      marker,
      fallback,
      movedRosie,
      () => departing,
      blocked,
    )
    if (!live) return fallback()
    document.body.classList.add('walking')
    el('tips').innerHTML =
      '<kbd>WASD</kbd> Walk <span>· Drag to look</span><button data-action="next" aria-label="Next point of interest"><kbd>E</kbd> Next</button>'
    el('touchwords').textContent = 'Walk to next  ›'
    el('pad').setAttribute('aria-label', 'Drag to walk')
  } catch (error) {
    console.warn('3D unavailable. Using the still scene.', error)
    fallback()
  }
}
async function load() {
  let count = 0
  try {
    const images = [
      dresserImage,
      '/art/lodge.webp',
      frame.image,
      note.image,
    ].map((src) => {
      const img = new Image()
      img.src = src
      return img.decode()
    })
    const tasks = [...images, document.fonts.ready, prepare()]
    await Promise.all(
      tasks.map(async (task) => {
        await task
        el('load').firstElementChild?.setAttribute(
          'style',
          'width:' + ++count * (100 / tasks.length) + '%',
        )
      }),
    )
    el('loading').hidden = true
    el('mode').hidden = !!live
    if (replaying()) unlockStation()
    el('enter').hidden = false
  } catch {
    el('loading').innerHTML =
      'Chapter One could not load. <button data-action="reload">Try again</button>'
  }
}
void load()
const dateline = el('dateline')
const advisory = el('advisory')
let advised = false
async function introduction() {
  const title = el('title')
  const skip = advisory.querySelector('button')!
  title.inert = true
  advisory.hidden = false
  skip.focus({ preventScroll: true })
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const animation = advisory.animate(
    reduced ? { opacity: [1, 1] } : { opacity: [0, 1, 1], offset: [0, 0.07, 1] },
    reduced ? 5500 : 5900,
  )
  let skipped = false
  skip.onclick = () => {
    skipped = true
    animation.finish()
  }
  // Do not spend the reading time in a background tab.
  const visibility = () => document.hidden ? animation.pause() : animation.play()
  document.addEventListener('visibilitychange', visibility)
  if (document.hidden) visibility()
  await animation.finished
  document.removeEventListener('visibilitychange', visibility)
  skip.onclick = null
  advised = true
  // Reveal the description underneath the outgoing card, not the loading title.
  showPrologue()
  if (!reduced && !skipped)
    await advisory.animate({ opacity: [1, 0] }, 400).finished
  advisory.hidden = true
  title.inert = false
}
function showPrologue() {
  el('prologue').hidden = false
  el('enter').firstChild!.textContent = 'Enter Grey Street '
}
async function start() {
  if (!advisory.hidden || !dateline.hidden || el('title').hidden) return
  if (!replaying() && el('prologue').hidden) {
    score.prologue()
    if (!advised) await introduction()
    else showPrologue()
    el('prologue').focus({ preventScroll: true })
    return
  }
  const title = el('title')
  const date = dateline.firstElementChild as HTMLElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  score.resume()
  score.unlock()
  unlockVoices()
  title.inert = true
  date.hidden = true
  dateline.hidden = false
  if (!reduced) await dateline.animate({ opacity: [0, 1] }, 600).finished

  title.hidden = true
  date.hidden = false
  const card = date.animate(
    { opacity: [0, 1, 1, 0], offset: [0, 0.22, 0.78, 1] },
    reduced ? 1500 : 2400,
  )
  score.enterStreet(card.finished)
  await card.finished
  date.hidden = true
  greeted = upstairs = cleared = interviewed = departing = false
  if (replaying()) {
    file.clear()
    for (const id of replay.read()?.evidence ?? [])
      file.file(id, 'prior_replay')
  }
  const portrait = new Image()
  portrait.src = '/art/moretti.webp'
  active = tape
  live?.begin()
  aim()
  if (!reduced) await dateline.animate({ opacity: [1, 0] }, 900).finished
  dateline.hidden = true
  title.inert = false
  game.inert = false
  el('aim').focus({ preventScroll: true })
}
// Preserve the illustrated investigation when WebGL is unavailable.
function aim() {
  if (live) return
  const bed = active === bedTarget
  const src = bed ? bedImage : (items[active].image ?? dresserImage)
  if (room.getAttribute('src') !== src) room.src = src
  room.alt = bed ? bedAlt : (items[active].alt ?? dresserAlt)
  track(active, 0, 0, zoneAt(viewpoints[active]), false, true)
  const w = innerWidth,
    h = innerHeight,
    portrait = w / h < 0.8,
    ih = portrait
      ? Math.min(0.89 * h, w * 1.88)
      : Math.max(h, Math.min(h * 1.2, (w * 941) / 1672)),
    iw = (ih * 1672) / 941
  const { x, y } = items[active],
    top = portrait ? 0.44 * h - ih / 2 : (h - ih) / 2
  const left =
    iw < w ? (w - iw) / 2 : Math.min(0, Math.max(w - iw, 0.5 * w - iw * x))
  Object.assign(room.style, {
    left: left + 'px',
    top: top + 'px',
    width: iw + 'px',
    height: ih + 'px',
  })
  Object.assign(el('aim').style, {
    left: left + iw * x + 'px',
    top: top + ih * y + 'px',
  })
}
function promptJoey(line: string, buttons: string) {
  panel(
    'conversation',
    '<div class="interview"><div class="small">Constable Joey Moretti</div><p>“' +
      line +
      '”</p>' +
      buttons +
      '</div>',
    [line],
  )
}
function checkpoint() {
  const missing = missingRoom()
  const clue = missing[0]
  const atBed = bedsideEvidence.includes(clue)
  const id = atBed
    ? bedTarget
    : items.findIndex((item) => item.evidence === clue)
  promptJoey(
    clue ? script['31-joey-unfinished'] : script['32-joey-clear'],
    '<div class="small">Room 1A · ' +
      (roomClues.length - missing.length) +
      ' of ' +
      roomClues.length +
      ' filed</div>' +
      (clue
        ? btn(
            1,
            atBed
              ? 'Check Crystal · ' + clue.label
              : 'Check the ' + clue.label.toLowerCase(),
            'go-' + id,
          )
        : btn(1, 'Step onto the verandah', 'clearRoom')) +
      btn(2, 'Look around the room', 'dismiss'),
  )
}
// The same checks apply to walking, guided routes and illustrated mode.
function blocked(from: string, to: string) {
  if (from === to || departing) return false
  if (!cleared && (from === 'Room 1A' || to === 'Verandah')) {
    checkpoint()
  } else if (!greeted && to === 'Main stairs') {
    promptJoey(
      script['60-joey-desk-first'],
      btn(1, 'Go to reception', 'go-' + reception),
    )
  } else if (!cleared && ['Kitchen', 'Parlour', 'Backyard'].includes(to)) {
    promptJoey(
      greeted ? script['62-joey-room-first'] : script['61-joey-find-rosie'],
      btn(
        1,
        greeted ? 'Go upstairs' : 'Find Rosie',
        'go-' + (greeted ? roomDoor : reception),
      ),
    )
  } else if (
    cleared &&
    !yardDone() &&
    ['Kitchen', 'Parlour', 'First floor'].includes(to)
  ) {
    const found = file.has('hammer')
    promptJoey(
      found ? script['68-joey-lane-gate'] : script['67-joey-chook-run'],
      btn(
        1,
        found ? 'Check the lane gate' : 'Look beside the shed',
        'go-' + (found ? gate : hammer),
      ) + btn(2, 'Keep looking', 'dismiss'),
    )
  } else return false
  return true
}
function go(id: number) {
  if (blocked(zone, zoneAt(viewpoints[id]))) return
  if (live) {
    live.walkTo(id)
    return
  }
  active = id
  aim()
}
function change(d: number): void {
  if (moving) return live?.stop()
  if (departing && d > 0)
    return active === car && markerVisible && near
      ? act()
      : go(departureTarget())
  if (!markerVisible) return go(active)
  if (active === diary && d > 0) return act()
  if (active === returnDoor || active === 0) return go(bedTarget)
  if (d > 0 && active === stairs && !greeted) return go(reception)
  if (active === reception && d > 0 && !greeted) return act()
  if (active === rosie && d > 0 && !interviewed) return act()
  if (active === hammer && d > 0 && !file.has('hammer')) return act()
  if (active === gate && d > 0 && !file.has('lane')) return act()
  const i = route.indexOf(active)
  const next = route[i + d]
  if (next === reception && movedRosie()) return go(stairs)
  if (next !== undefined) go(next)
  else if (d > 0) casefile()
}
function marker() {
  if (
    !live ||
    (near &&
      (items[active].evidence ||
        [bedTarget, 0, reception, rosie, car, doors].includes(active)))
  )
    return act()
  // Navigation is explicit. A marker is never permission to move Miller.
  const button = el('touchAct').offsetWidth
    ? el('touchAct')
    : el('actions').querySelector('button')!
  button.focus({ preventScroll: true })
  button.animate(
    [{ outline: '2px solid #ffe2a3' }, { outline: '2px solid transparent' }],
    { duration: 900 },
  )
}
function clearModel() {
  pending++
  inspection?.dispose()
  inspection = undefined
}
function dismiss() {
  if (!score.paused) stopVoices()
  score.resume()
  currentClue = undefined
  clearModel()
  dialogue.cancel()
  modal.hidden = true
  modal.replaceChildren()
  game.inert = false
  live?.pause(false)
  backFocus?.focus({ preventScroll: true })
}
function panel(
  type: string,
  html: string,
  lines: readonly string[] | null = [],
) {
  // Filing updates the controls on the same clue while its line plays out.
  if (!score.paused && lines !== null) void speak(...lines)
  score.volume(type === 'dossier' ? 0.45 : 1)
  clearModel()
  if (modal.hidden) backFocus = document.activeElement as HTMLElement
  game.inert = true
  live?.pause(true)
  modal.className = 'screen mask ' + type
  modal.hidden = false
  modal.innerHTML =
    '<button aria-label="Close" class="close" data-action="dismiss"><svg><use href="#cross"/></svg></button>' +
    html
  modal.scrollTop = 0
  modal
    .querySelector<HTMLElement>('.case-scroll, .option')
    ?.focus({ preventScroll: true })
}
function record(e: EvidenceDef) {
  file.file(e.id, zone + '.' + e.id)
  const slot = replaying() ? replay : save
  slot.write({
    ...(slot.read() ?? { version: 1, current: 'scene1', completed: [] }),
    evidence: file.listIds(),
  })
}

type ClueView = 'open' | 'file' | 'review'
function narration(id: string, mode: ClueView) {
  return mode === 'file' ? null : mode === 'review' ? [] : clueLines[id]
}
function examineBed(detail?: EvidenceDef, mode: ClueView = 'open') {
  currentClue = detail
  const count = bedsideEvidence.filter((e) => file.has(e.id)).length
  const view = detail ?? {
    image: bedImage,
    alt: bedAlt,
    label: 'Crystal Beckham',
    examine: script['13-graham-thought-shoes'],
  }
  const options = detail
    ? clueOptions(detail, btn(1, 'Examine another detail', 'bed'))
    : bedsideEvidence
        .map((e, i) =>
          btn(i + 1, e.label + (file.has(e.id) ? '  ✓' : ''), 'bed-' + e.id),
        )
        .join('') + btn(4, 'Look at the dresser', 'dresser')
  panel(
    'inspect bedside',
    '<section class="sheet"><img class="bed-shot" alt="' +
      view.alt +
      '" src="' +
      view.image +
      '"><div><div class="small">Room 1A &nbsp; / &nbsp; ' +
      count +
      ' of 3 recorded</div><h2>' +
      view.label +
      '</h2><p>' +
      view.examine +
      '</p>' +
      options +
      '</div></section>',
    narration(detail?.id ?? 'bed', mode),
  )
}
function speakToRosie(atDesk: boolean) {
  if (atDesk) {
    // Give the bedroom still a head start without downloading it on Grey Street.
    if (!greeted) new Image().src = bedImage
    greeted = true
  } else interviewed = true
  const lines = atDesk
    ? [
        script['07-graham-introduce'],
        script['08-rosie-discovery'],
        script['09-graham-which-floor'],
        script['10-rosie-first-floor'],
      ]
    : [script['44-rosie-tuesday']]
  const text = atDesk
    ? lines
        .map(
          (line, i) =>
            '<p><strong>' +
            (i % 2 ? 'Rosie' : 'Miller') +
            '</strong> “' +
            line +
            '”</p>',
        )
        .join('')
    : '<p>“' + lines[0] + '”</p>'
  panel(
    'conversation rosie' + (atDesk ? ' reception' : ''),
    '<div class="interview"><div class="small">Rosie Lodge · ' +
      zone +
      '</div>' +
      text +
      (atDesk
        ? btn(1, 'Walk to the main stairs', 'go-' + stairs)
        : btn(1, 'Look at the diary', 'go-' + diary)) +
      btn(2, 'Keep looking', 'dismiss') +
      '</div>',
    atDesk ? [] : lines,
  )
  if (atDesk) void playReception(modal, lines)
}
function finalWord() {
  departing = true
  panel(
    'conversation rosie farewell',
    '<div class="interview"><div class="small">Rosie Lodge · Parlour</div><p>“' +
      script['47-rosie-farewell'] +
      '”</p>' +
      btn(
        1,
        live ? 'Walk to the car' : 'Walk to the front steps',
        'go-' + departureTarget(),
      ) +
      btn(2, 'Open case file', 'casefile') +
      '</div>',
    [script['47-rosie-farewell']],
  )
}
function unlockStation() {
  el('title').classList.remove('opening')
  el('enter').firstChild!.textContent = 'Replay Chapter One '
  el('station').hidden = false
  const completed = save.read()?.completed
  el('mahoneys').hidden = !completed?.includes('scene4')
  if (completed?.includes('scene5'))
    el('mahoneys').textContent = 'Replay Chapter Four'
  el('prahran').hidden = !completed?.includes('scene2')
  if (completed?.includes('scene4'))
    el('prahran').textContent = 'Replay Chapter Three'
  else if (completed?.includes('scene3'))
    el('prahran').textContent = 'Resume Interview Room 1'
  el('station').textContent = completed?.includes('scene2')
    ? 'Replay Chapter Two'
    : 'Continue to Chapter Two'
}
function finish() {
  if (!departing || active !== car || !near) return
  if (!replaying()) save.completeScene('scene1', file.listIds())
  score.stop()
  replay.clear()
  unlockStation()
  panel(
    'ending',
    '<div class="sheet"><div class="small">The Paradise Lodge</div><h2>End of Chapter One</h2><p>Next · The station</p>' +
      btn(1, el('station').textContent!, 'station') +
      btn(2, 'Return to title', 'title') +
      '</div>',
  )
  modal.querySelector('.close')?.remove()
}
function act(): void {
  if (moving) return live?.stop()
  if (!markerVisible) return go(active)
  if (
    !near &&
    (items[active].evidence ||
      [0, bedTarget, reception, rosie].includes(active))
  )
    return go(active)
  if (active === car && departing) {
    if (!near) return go(car)
    return panel(
      '',
      '<div class="sheet"><div class="small">Grey Street · St Kilda</div><p>Get in the car to go back to the station.</p>' +
        btn(1, 'Get in the car', 'finish') +
        btn(2, 'Stay here', 'dismiss') +
        '</div>',
    )
  }
  if (active === diary && !interviewed) return go(rosie)
  if (active === reception || active === rosie)
    return speakToRosie(active === reception)
  if (active === bedTarget) return examineBed()
  if (active === returnDoor) return go(1)
  if (active === 0) return talk()
  if ((active === stairs && !greeted) || (active === parlour && !movedRosie()))
    return go(greeted ? stairs : reception)
  if (items[active].verb) return change(1)
  const e = items[active].evidence
  if (!e) return talk()
  showClue(e)
}
function clueOptions(e: EvidenceDef, next: string) {
  return (
    (file.has(e.id)
      ? '<div class="small">✓ In case file</div>' + next
      : btn(1, 'Add to case file', 'file')) +
    btn(2, 'Ask Moretti', 'talk') +
    btn(3, 'Open case file', 'casefile') +
    btn(4, 'Keep looking', 'dismiss')
  )
}
function showClue(e: EvidenceDef, mode: ClueView = 'open') {
  if (bedsideEvidence.includes(e)) return examineBed(e, mode)
  currentClue = e
  const id = items.findIndex((item) => item.evidence === e)
  const next = route[route.indexOf(id) + 1]
  const photo =
    '<img class="exhibit" alt="' + e.alt + '" src="' + e.image + '">'
  const viewer =
    '<div><div id="viewport" class="viewport"><img alt="' +
    e.alt +
    '" src="' +
    e.image +
    '"></div><div class="turn" hidden id="turn"><button aria-label="Turn left" data-action="left"><svg><use href="#left"/></svg></button>Drag or use arrows<button aria-label="Turn right" data-action="right"><svg><use href="#right"/></svg></button></div></div>'
  const desc =
    '<div><div class="small">Miller &nbsp; / &nbsp; ' +
    zone +
    '</div><h2>' +
    e.label +
    '</h2><p>' +
    e.examine +
    '</p>' +
    clueOptions(
      e,
      e === diaryClue
        ? btn(1, 'Speak to Rosie', 'farewell')
        : btn(
            1,
            id === hammer
              ? 'Walk to the lane gate'
              : id === gate
                ? 'Walk to the back door'
                : id === sill
                  ? 'Face the verandah'
                  : 'Look at ' + items[next].name.toLowerCase(),
            'go-' + next,
          ),
    ) +
    '</div>'
  panel(
    e === frame ? 'inspect' : 'inspect bedside',
    '<div class="sheet">' + (e === frame ? viewer : photo) + desc + '</div>',
    narration(e.id, mode),
  )
  if (e === frame) {
    const token = pending
    const print = el('viewport').querySelector('img')
    if (!print) return
    Promise.all([import('./inspect.ts'), print.decode()])
      .then(([{ inspect }]) => {
        if (pending !== token) return
        inspection = inspect(el('viewport'))
        el('turn').hidden = false
      })
      .catch(() => {
        if (pending === token) el('viewport').dataset.fallback = 'true'
      })
  }
}
function talk() {
  const e = currentClue ?? (markerVisible ? items[active].evidence : undefined)
  if (e && observations[e.id]) {
    currentClue = e
    panel(
      'inspect bedside consult',
      '<section class="sheet"><img class="bed-shot" src="' +
        e.image +
        '" alt="' +
        e.alt +
        '"><div><div class="small">Constable Joey Moretti · ' +
        zone +
        '</div><h2>' +
        e.label +
        '</h2><p>“' +
        observations[e.id] +
        '”</p>' +
        btn(1, 'Back to the clue', 'review') +
        btn(2, 'Keep looking', 'dismiss') +
        '</div></section>',
      [observations[e.id]],
    )
    return
  }
  const guidance: Record<number, string> = {
    [bedTarget]: script['14-joey-look-closely'],
    [doors]: script['63-joey-sill'],
    [corner]: script['64-joey-boards'],
    [landing]: script['65-joey-shed'],
    [descend]: script['66-joey-last-step'],
    [coop]: script['33-joey-wire'],
    [kitchen]: script['41-joey-kitchen'],
    [hall]: script['42-joey-hall'],
    [rosie]: script['43-joey-coffee-table'],
    [roomDoor]: script['12-joey-door'],
    [stairs]: script['11-joey-stairs'],
  }
  if (departing || guidance[active])
    return promptJoey(
      departing ? script['48-joey-station'] : guidance[active],
      btn(1, 'Keep looking', 'dismiss'),
    )
  dialogue.start(
    atDresser(
      file,
      zone !== 'Room 1A',
      !greeted &&
        ['Grey Street', 'Front steps', 'Foyer', 'Reception'].includes(zone),
    ),
  )
}
// A selected question and its answer share a single interruptible turn.
let question: string | undefined
dialogue.onNode = (node) => {
  const asked = question
  question = undefined
  if (!node) return
  const questionId = asked && voiceId(asked)
  if (node.id === 'leave') {
    dismiss()
    // Miller finishes his line while control returns to the player.
    if (questionId) {
      const line = document.createElement('div')
      line.className = 'parting-line'
      line.innerHTML =
        '<div class="small">Detective Miller</div><p>“' + asked + '”</p>'
      game.append(line)
      void playAt(line, questionId).finally(() => line.remove())
    }
    return
  }
  const options =
    node.choices
      ?.map((c, i) => btn(i + 1, c.label, 'choose-' + c.id))
      .join('') ?? ''
  const replyId = voiceId(node.line)
  const pair = questionId && replyId
  panel(
    'conversation',
    '<div class="interview">' +
      (pair
        ? '<div class="small">Detective Miller</div><p>“' + asked + '”</p>'
        : '') +
      '<div class="small" data-reply>' +
      node.speaker +
      '</div><p>“' +
      node.line +
      '”</p>' +
      options +
      '</div>',
    pair ? [] : [node.line],
  )
  if (questionId && replyId) void exchange(modal, [questionId, replyId])
}
function casefile() {
  const entries = file
    .list()
    .map(
      (e) =>
        '<article><img alt="' +
        e.alt +
        '" src="' +
        e.image +
        '"><div><h3>' +
        e.label +
        '</h3>' +
        e.entry +
        '</div></article>',
    )
    .join('')
  panel(
    'dossier',
    '<div class="case-scroll" role="region" aria-label="Case file" tabindex="0"><section class="case"><header><div class="small">St Kilda CID &nbsp; / &nbsp; 26 FEB 1994</div><h2>Crystal Beckham</h2><div class="small">Det. Graham Miller &nbsp; · &nbsp; ' +
      zone +
      ' · Room 1A · ' +
      (roomClues.length - missingRoom().length) +
      ' of ' +
      roomClues.length +
      ' filed</div></header><article>' +
      (greeted
        ? 'Rosie Lodge found Crystal on the bed. Establish where she was last seen alive.'
        : 'Speak to Rosie Lodge at reception.') +
      '</article>' +
      entries +
      btn(1, 'Back to the investigation', 'dismiss') +
      '</section></div>',
  )
}
function pauseGame() {
  panel(
    '',
    '<div class="sheet"><div class="small">The Paradise Lodge</div><h2>Paused</h2><p>' +
      (live
        ? 'Walk with WASD or the stick. Drag or use arrow keys to look. Use E to walk to the next point. Tap a nearby clue to inspect it. Use the walk button for directions. Steer or press F to stop. Home levels your view.'
        : 'Illustrated mode. Look left or right with the arrows or a swipe.') +
      ' Press F to examine, Q to talk and N for the case file.</p>' +
      btn(1, 'Resume', 'dismiss') +
      btn(2, 'Case file', 'casefile') +
      btn(3, 'Return to opening', 'title') +
      score.pauseControl() +
      '</div>',
  )
}
const actions: Record<string, () => void> = {
  start,
  mahoneys: () => location.assign('?chapter=4'),
  prahran: () =>
    location.assign(
      save.read()?.current === 'scene4'
        ? '?chapter=3&scene=interview'
        : '?chapter=3',
    ),
  station: () => location.assign('?chapter=2'),
  finish,
  farewell: finalWord,
  clearRoom() {
    if (missingRoom().length) return checkpoint()
    cleared = true
    dismiss()
    go(corner)
  },
  review() {
    if (currentClue) showClue(currentClue, 'review')
  },
  file() {
    if (!currentClue) return
    record(currentClue)
    if (currentClue === diaryClue) return finalWord()
    showClue(currentClue, 'file')
  },
  casefile,
  marker,
  talk,
  act,
  pauseGame,
  dismiss,
  bed: () => examineBed(undefined, 'review'),
  dresser() {
    dismiss()
    go(1)
  },
  previous: () => change(-1),
  next: () => change(1),
  left: () => inspection?.turn(-0.35),
  right: () => inspection?.turn(0.35),
  reload: () => location.reload(),
  title() {
    stopVoices()
    score.stop()
    dismiss()
    game.inert = true
    live?.pause(true)
    el('title').hidden = false
    if (!replaying()) {
      el('prologue').hidden = true
      el('enter').firstChild!.textContent = 'Begin Chapter One '
    }
    el('enter').focus()
  },
}
document.addEventListener('click', (event) => {
  const action = (event.target as Element).closest<HTMLElement>('button')
    ?.dataset.action
  if (!action) return
  if (action.startsWith('go-')) {
    dismiss()
    go(Number(action.slice(3)))
  } else if (action.startsWith('bed-'))
    examineBed(bedsideEvidence.find((e) => 'bed-' + e.id === action))
  else if (action.startsWith('choose-')) {
    const id = action.slice(7)
    const current = dialogue.current
    question =
      current?.id === 'ask'
        ? current.choices?.find((choice) => choice.id === id)?.label
        : undefined
    dialogue.choose(id)
  } else actions[action]?.()
})
window.onresize = aim
window.onkeydown = (e) => {
  if (!advisory.hidden || !dateline.hidden) return
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (!el('title').hidden) {
    if (
      e.key === 'Enter' &&
      !el('enter').hidden &&
      document.activeElement !== el('station') &&
      document.activeElement !== el('prahran') &&
      document.activeElement !== el('mahoneys')
    ) {
      e.preventDefault()
      if (!e.repeat) start()
    }
    return
  }
  if (!modal.hidden) {
    if (e.repeat && (e.key === 'Enter' || /^\d$/.test(e.key))) {
      e.preventDefault()
      return
    }
    if (e.key === 'Escape' || e.code === 'KeyN') {
      if (!modal.classList.contains('ending')) dismiss()
      return
    }
    if (/^\d$/.test(e.key))
      modal
        .querySelectorAll<HTMLButtonElement>('.option')
        [Number(e.key) - 1]?.click()
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      inspection?.turn(e.key === 'ArrowLeft' ? -0.23 : 0.23)
    if (e.key === 'Tab') {
      const a = [
          ...modal.querySelectorAll<HTMLElement>('button, .case-scroll'),
        ].filter((b) => b.offsetWidth),
        i = a.indexOf(document.activeElement as HTMLButtonElement)
      e.preventDefault()
      a[(i + (e.shiftKey ? -1 : 1) + a.length) % a.length].focus()
    }
    return
  }
  if (live && ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    return
  const bindings: Record<string, string> = {
    KeyA: 'previous',
    KeyD: 'next',
    ArrowLeft: 'previous',
    ArrowRight: 'next',
    KeyE: 'next',
    KeyF: 'act',
    KeyQ: 'talk',
    KeyN: 'casefile',
    Escape: 'pauseGame',
  }
  const fn = actions[bindings[e.code]]
  if (fn) {
    e.preventDefault()
    fn()
  }
}
let down: number | undefined,
  blockClick = false
game.onpointerdown = (e) => {
  if (live) return
  down = e.clientX
  blockClick = false
}
game.onpointerup = (e) => {
  if (live || down == null) return
  const dx = e.clientX - down
  down = undefined
  if (Math.abs(dx) > 32) {
    blockClick = true
    const right = e.pointerType === 'touch' ? dx > 0 : dx < 0
    change(right ? 1 : -1)
    e.preventDefault()
    return
  }
  if (!(e.target as Element).closest('#stage')) return
  const b = room.getBoundingClientRect(),
    x = (e.clientX - b.left) / b.width,
    y = (e.clientY - b.top) / b.height
  const i = items.findIndex(
    (a, i) =>
      (i === bedTarget) === (active === bedTarget) &&
      a.image === items[active].image &&
      Math.abs(a.x - x) < a.width &&
      Math.abs(a.y - y) < a.height,
  )
  if (i >= 0) {
    active = i
    aim()
    act()
  }
}
game.addEventListener(
  'click',
  (e) => {
    if (blockClick && e.detail) {
      e.stopPropagation()
      e.preventDefault()
    }
    blockClick = false
  },
  true,
)
// Stop browser kinetic scrolling from consuming the next tap after a swipe.
game.addEventListener(
  'touchmove',
  (event) => {
    if (
      !live &&
      down !== undefined &&
      event.cancelable &&
      Math.abs(event.touches[0].clientX - down) > 10
    )
      event.preventDefault()
  },
  { passive: false },
)
game.onpointercancel = () => (down = undefined)
