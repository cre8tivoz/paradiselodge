import { CaseFile } from './case/casefile.ts'
import {
  bedTarget,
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
  statement,
  frame,
  note,
  type EvidenceDef,
} from './case/evidence.ts'
import { Save } from './core/save.ts'
import { atDresser } from './dialogue/moretti.ts'
import { DialogueRunner } from './dialogue/runner.ts'

const el = (id: string) => document.getElementById(id) as HTMLElement
const modal = el('modal'),
  game = el('game'),
  room = el('room') as HTMLImageElement
const file = new CaseFile(),
  save = new Save(),
  dialogue = new DialogueRunner()
for (const id of save.read()?.evidence ?? []) file.file(id, 'prior_save')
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
]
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
  document.body.classList.remove('walking')
  el('tips').innerHTML = tips
  el('touchwords').hidden = false
  el('touchwords').textContent = 'Swipe to look around'
  el('pad').removeAttribute('aria-label')
  moving = false
  aim()
}
function suggest() {
  switch (zone) {
    case 'Grey Street':
      return tape
    case 'Front steps':
      return entry
    case 'Reception':
    case 'Foyer':
    case 'Hallway':
      return !greeted ? reception : movedRosie() ? parlour : stairs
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
      return movedRosie() ? rosie : reception
    default:
      return bedTarget
  }
}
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
  const item = items[active]
  const talkable = active === 0 || active === rosie || active === reception
  const verb = moving
    ? 'Stop'
    : !markerVisible
      ? 'Walk to'
      : !near && (item.evidence || talkable || active === bedTarget)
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
    )
    if (!live) return fallback()
    document.body.classList.add('walking')
    el('mode').textContent = 'Walkable 3D'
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
  const images = [
    ...[dresserImage, '/art/lodge.webp', frame.image, note.image, bedImage].map(
      (src) => {
        const img = new Image()
        img.src = src
        return img
      },
    ),
  ]
  let count = 0
  try {
    await Promise.all(
      [...images.map((i) => i.decode()), document.fonts.ready, prepare()].map(
        (p) =>
          p.then(() => {
            el('load').firstElementChild?.setAttribute(
              'style',
              'width:' + ++count * (100 / 7) + '%',
            )
          }),
      ),
    )
    el('loading').hidden = true
    el('mode').hidden = false
    el('enter').hidden = false
  } catch {
    el('loading').innerHTML =
      'Chapter One could not load. <button data-action="reload">Try again</button>'
  }
}
void load()
function start() {
  el('title').hidden = true
  game.inert = false
  greeted = upstairs = false
  active = tape
  live?.begin()
  aim()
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
function go(id: number) {
  if (live) {
    live.walkTo(id)
    return
  }
  active = id
  aim()
}
function change(d: number): void {
  if (moving) return live?.stop()
  if (!markerVisible) return go(active)
  if (active === returnDoor || active === 0) return go(bedTarget)
  if (d > 0 && active === stairs && !greeted) return go(reception)
  if (active === reception && d > 0 && !greeted) return act()
  if (active === rosie && d > 0 && !file.has('statement')) return act()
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
        [bedTarget, 0, reception, rosie].includes(active)))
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
  clearModel()
  dialogue.cancel()
  modal.hidden = true
  modal.replaceChildren()
  game.inert = false
  live?.pause(false)
  backFocus?.focus({ preventScroll: true })
}
function panel(type: string, html: string) {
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
  modal.querySelector<HTMLElement>('.option')?.focus({ preventScroll: true })
}
const btn = (n: number, label: string, action: string) =>
  '<button class="option" data-action="' +
  action +
  '"><span class="idx">0' +
  n +
  '</span>' +
  label +
  '<svg><use href="#right"/></svg></button>'
function record(e: EvidenceDef) {
  file.file(e.id, zone + '.' + e.id)
  save.write({
    ...(save.read() ?? { version: 1, current: 'scene1', completed: [] }),
    evidence: file.listIds(),
  })
}

function examineBed(detail?: EvidenceDef) {
  if (detail) record(detail)
  const count = bedsideEvidence.filter((e) => file.has(e.id)).length
  const view = detail ?? {
    image: bedImage,
    alt: bedAlt,
    label: 'Crystal Beckham',
    examine: 'Still in her shoes. On top of the bedspread.',
  }
  const options = detail
    ? btn(1, 'Examine another detail', 'bed') +
      btn(2, 'Ask Moretti', 'talk') +
      btn(3, 'Open case file', 'casefile')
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
  )
}
function speakToRosie(atDesk: boolean) {
  if (atDesk) greeted = true
  else record(statement)
  const line = atDesk
    ? 'I went up to 1A and there she was, lying on the bed. First floor, Detective. I’ll wait for you in the parlour.'
    : 'I heard a bang about two. You’d never get any sleep in this place if you got up every time you heard a noise.'
  panel(
    'conversation rosie',
    '<div class="interview"><div class="small">Rosie Lodge · ' +
      zone +
      '</div><p>“' +
      line +
      '”</p>' +
      (atDesk
        ? btn(1, 'Walk to the main stairs', 'go-' + stairs)
        : btn(1, 'Look at the diary', 'go-' + diary)) +
      btn(2, 'Keep looking', 'dismiss') +
      '</div>',
  )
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
  record(e)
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
    btn(1, 'Ask Moretti', 'talk') +
    btn(2, 'Open case file', 'casefile') +
    btn(3, 'Keep looking', 'dismiss') +
    (active === diary
      ? ''
      : btn(
          4,
          active === hammer
            ? 'Walk to the lane gate'
            : active === gate
              ? 'Walk to the back door'
              : active === sill
                ? 'Face the verandah'
                : 'Look at ' +
                  items[route[route.indexOf(active) + 1]].name.toLowerCase(),
          'go-' + route[route.indexOf(active) + 1],
        )) +
    '</div>'
  panel(
    e === frame ? 'inspect' : e === lane ? 'lane' : '',
    '<div class="sheet">' + (e === frame ? viewer : photo) + desc + '</div>',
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
  dialogue.start(
    atDresser(
      file,
      zone !== 'Room 1A',
      !greeted &&
        ['Grey Street', 'Front steps', 'Foyer', 'Reception'].includes(zone),
    ),
  )
}
dialogue.onNode = (node) => {
  if (!node) return
  if (node.id === 'leave') return dismiss()
  const options =
    node.choices
      ?.map((c, i) => btn(i + 1, c.label, 'choose-' + c.id))
      .join('') ?? ''
  panel(
    'conversation',
    '<div class="interview"><div class="small">' +
      node.speaker +
      '</div><p>“' +
      node.line +
      '”</p>' +
      options +
      '</div>',
  )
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
    '',
    '<section class="case"><header><div class="small">St Kilda CID &nbsp; / &nbsp; 26 FEB 1994</div><h2>Crystal Beckham</h2><div class="small">Det. Graham Miller &nbsp; · &nbsp; ' +
      zone +
      '</div></header><article>' +
      (greeted
        ? 'Rosie Lodge found Crystal on the bed. Establish where she was last seen alive.'
        : 'Speak to Rosie Lodge at reception.') +
      '</article>' +
      entries +
      btn(1, 'Back to the investigation', 'dismiss') +
      '</section>',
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
      '</div>',
  )
}
const actions: Record<string, () => void> = {
  start,
  casefile,
  marker,
  talk,
  act,
  pauseGame,
  dismiss,
  bed: () => examineBed(),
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
    dismiss()
    game.inert = true
    live?.pause(true)
    el('title').hidden = false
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
  else if (action.startsWith('choose-')) dialogue.choose(action.slice(7))
  else actions[action]?.()
})
window.onresize = aim
window.onkeydown = (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (!el('title').hidden) {
    if (e.key === 'Enter' && !el('enter').hidden) {
      e.preventDefault()
      start()
    }
    return
  }
  if (!modal.hidden) {
    if (e.key === 'Escape' || e.code === 'KeyN') return dismiss()
    if (/^\d$/.test(e.key))
      modal
        .querySelectorAll<HTMLButtonElement>('.option')
        [Number(e.key) - 1]?.click()
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      inspection?.turn(e.key === 'ArrowLeft' ? -0.23 : 0.23)
    if (e.key === 'Tab') {
      const a = [...modal.querySelectorAll('button')].filter(
          (b) => b.offsetWidth,
        ),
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
