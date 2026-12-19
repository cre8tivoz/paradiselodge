import { CaseFile } from './case/casefile.ts'
import { frame, note } from './case/evidence.ts'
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
]
let active = 1,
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
  el('touchwords').textContent = 'Swipe to look around'
  el('pad').removeAttribute('aria-label')
  active = 1
  aim()
}
function track(id: number, x: number, y: number) {
  const unchanged = active === id
  active = id
  const button = el('aim')
  button.style.left = x + 'px'
  button.style.top = y + 'px'
  if (unchanged && live) return
  const out = id < 0
  button.classList.toggle('idle', out)
  el('ask').hidden = el('call').hidden = id === 0
  const verb = out ? 'Return' : id === 0 ? 'Talk' : 'Examine'
  el('verb').textContent = el('touchverb').textContent = verb
  el('glass').setAttribute(
    'href',
    id === 0 ? '#chat' : out ? '#left' : '#search',
  )
  el('focusname').textContent = out ? 'Look around' : items[id].name
  button.setAttribute(
    'aria-label',
    out ? 'Face the dresser' : verb + ' ' + items[id].name,
  )
}
async function prepare() {
  try {
    const { walk } = await import('./room/walk.ts')
    live = await walk(el('stage'), el('pad'), track, act, fallback)
    if (!live) return fallback()
    document.body.classList.add('walking')
    el('mode').textContent = 'Walkable 3D'
    el('tips').innerHTML =
      '<kbd>WASD</kbd> Walk <span>· Drag to look</span><button data-action="next" aria-label="Next point of interest"><kbd>E</kbd> Next</button>'
    el('touchwords').textContent = 'Next clue  ›'
    el('pad').setAttribute('aria-label', 'Drag to walk')
  } catch (error) {
    console.warn('3D unavailable. Using the still scene.', error)
    fallback()
  }
}
async function load() {
  const images = [
    room,
    ...['/art/lodge.webp', frame.image, note.image].map((src) => {
      const img = new Image()
      img.src = src
      return img
    }),
  ]
  let count = 0
  try {
    await Promise.all(
      [...images.map((i) => i.decode()), document.fonts.ready, prepare()].map(
        (p) =>
          p.then(() => {
            el('load').firstElementChild?.setAttribute(
              'style',
              'width:' + ++count * (100 / 6) + '%',
            )
          }),
      ),
    )
    el('loading').hidden = true
    el('mode').hidden = false
    el('enter').hidden = false
  } catch {
    el('loading').innerHTML =
      'Room could not load. <button data-action="reload">Try again</button>'
  }
}
void load()
function start() {
  el('title').hidden = true
  game.inert = false
  if (!live) active = 1
  live?.reset()
  live?.pause(false)
  aim()
  el('aim').focus({ preventScroll: true })
}
// Preserve the illustrated investigation when WebGL is unavailable.
function aim() {
  if (live) return
  track(active, 0, 0)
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
function change(d: number) {
  if (live) {
    if (active < 0) return live.reset()
    if (active === 2 && d === 1) return live.face(1)
    return live.face((active + items.length + d) % items.length)
  }
  active = (active + items.length + d) % items.length
  aim()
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
function act() {
  if (active < 0) return live?.reset()
  const e = items[active].evidence
  if (!e) return talk()
  file.file(e.id, '1a.' + e.id)
  save.write({
    ...(save.read() ?? { version: 1, current: 'scene1', completed: [] }),
    evidence: file.listIds(),
  })
  const photo =
    '<img class="exhibit" alt="' + e.alt + '" src="' + e.image + '">'
  const viewer =
    '<div><div id="viewport" class="viewport"><img alt="' +
    e.alt +
    '" src="' +
    e.image +
    '"></div><div class="turn" hidden id="turn"><button aria-label="Turn left" data-action="left"><svg><use href="#left"/></svg></button>Drag or use arrows<button aria-label="Turn right" data-action="right"><svg><use href="#right"/></svg></button></div></div>'
  const desc =
    '<div><div class="small">Miller &nbsp; / &nbsp; Room 1A</div><h2>' +
    e.label +
    '</h2><p>' +
    e.examine +
    '</p>' +
    btn(1, 'Ask Moretti', 'talk') +
    btn(2, 'Open case file', 'casefile') +
    btn(3, 'Keep looking', 'dismiss') +
    '</div>'
  panel(
    e === frame ? 'inspect' : '',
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
  dialogue.start(atDresser(file))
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
    '<section class="case"><header><div class="small">St Kilda CID &nbsp; / &nbsp; 26 FEB 1994</div><h2>Crystal Beckham</h2><div class="small">Det. Graham Miller &nbsp; · &nbsp; Room 1A</div></header><article>Rosie Lodge found Crystal on the bed. Establish where she was last seen alive.</article>' +
      entries +
      btn(1, 'Return to Room 1A', 'dismiss') +
      '</section>',
  )
}
function pauseGame() {
  panel(
    '',
    '<div class="sheet"><div class="small">The Paradise Lodge</div><h2>Paused</h2><p>' +
      (live
        ? 'Walk with WASD or the stick. Drag or use arrow keys to look. Press E to focus on evidence and Home to return to the starting view.'
        : 'Illustrated mode. Look left or right with the arrows or a swipe.') +
      ' Press F to examine, Q to talk and N for the case file.</p>' +
      btn(1, 'Resume', 'dismiss') +
      btn(2, 'Case file', 'casefile') +
      btn(3, 'Return to opening', 'title') +
      (live ? btn(4, 'Face the dresser', 'reset') : '') +
      '</div>',
  )
}
const actions: Record<string, () => void> = {
  start,
  casefile,
  talk,
  act,
  pauseGame,
  dismiss,
  previous: () => change(-1),
  next: () => change(1),
  left: () => inspection?.turn(-0.35),
  right: () => inspection?.turn(0.35),
  reload: () => location.reload(),
  reset() {
    dismiss()
    live?.reset()
  },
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
  if (action.startsWith('choose-')) dialogue.choose(action.slice(7))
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
    (a) => Math.abs(a.x - x) < a.width && Math.abs(a.y - y) < a.height,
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
aim()
