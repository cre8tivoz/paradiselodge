import { score } from '../score.ts'
import './station.css'
import { btn } from '../options.ts'
import {
  lookup,
  investigation,
  eligible,
  checks,
  names,
  records,
  stations,
  tasks,
  type Site,
  type Person,
  type Task,
} from './progress.ts'

const el = (id: string) => document.getElementById(id)!
const interviewPreview =
  new URLSearchParams(location.search).get('preview') === 'interview'
const chapter = investigation(undefined, interviewPreview),
  { done } = chapter
const game = el('game'),
  modal = el('modal'),
  aim = el('aim')
const sites = Object.keys(stations) as Site[]
let active: Site = 'hatch',
  near = false,
  moving = false
let live: Awaited<ReturnType<typeof import('./walk.ts').walkCID>>
let previous: HTMLElement | null = null
const lead = document.createElement('div')
lead.id = 'current-lead'
lead.setAttribute('role', 'status')
el('loc').append(lead)
function refresh() {
  lead.textContent = chapter.lead
  el('touchwords').textContent = 'Next lead ›'
}
let terminalView: Person | undefined
const back = () => location.assign(location.pathname)
const next = () => walkTo(chapter.site)
const step = (n: number) =>
  walkTo(sites[(sites.indexOf(active) + n + sites.length) % sites.length])
const count = () => checks.filter((k) => done.has(k)).length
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
      '<div class="small">St Kilda CID &nbsp; / &nbsp; 26 Feb 1994</div><h2>' +
      title +
      '</h2><p>' +
      description +
      '</p>' +
      options +
      '</div>',
  )
const resume = btn(1, 'Back to the station', 'dismiss')
const guide = () =>
  btn(1, chapter.lead, 'next') + btn(2, 'Keep looking', 'dismiss')
function focus(
  site: Site,
  x: number,
  y: number,
  close: boolean,
  walking: boolean,
  interview: boolean,
) {
  active = site
  near = close
  moving = walking
  const label =
    site === 'guest' && done.has('identified') ? 'Mark' : stations[site][0]
  const verb = walking
    ? 'Stop'
    : !close
      ? 'Approach'
      : (site === 'hatch' && done.has('hammerIn')) ||
          (site === 'coffee' && done.has('coffee'))
        ? 'Review'
        : stations[site][1]
  aim.classList.toggle('idle', x < 0 || walking)
  aim.style.left = x + 'px'
  aim.style.top = y + 'px'
  aim.setAttribute('aria-label', verb + ' ' + label)
  const key = site + verb + label + interview
  if (el('focusbar').dataset.actionKey === key) return
  el('focusbar').dataset.actionKey = key
  el('loc').querySelector('h2')!.textContent = interview
    ? 'Interview 2'
    : 'St Kilda CID'
  el('verb').textContent = el('touchverb').textContent = verb
  el('focusname').textContent = (walking ? 'Walking to ' : '') + label
  el('glass').setAttribute(
    'href',
    walking ? '#cross' : site === 'guest' ? '#chat' : '#search',
  )
}
function fallback() {
  live = undefined
  document.body.classList.add('static-cid')
  el('mode').textContent = 'Chapter Two · Illustrated mode'
  el('tips').innerHTML =
    '<button data-action="previous">←</button> Look around <button data-action="forward">→</button>'
  el('pad').querySelectorAll('button')[1].dataset.action = 'forward'
  el('pad')
    .querySelectorAll('button')
    .forEach((b) => (b.style.display = 'flex'))
  staticView(chapter.site)
}
function walkTo(site: Site) {
  if (!modal.hidden) dismiss()
  if (live) return live.go(site)
  staticView(site)
}
function staticView(site: Site) {
  const room = el('room') as HTMLImageElement
  room.src =
    '/cid/' +
    (site === 'guest' && !done.has('identified') ? 'desk' : site) +
    '.webp'
  room.alt = stations[site][0]
  focus(site, innerWidth / 2, innerHeight / 2, true, false, site === 'guest')
}
function dismiss() {
  score.resume()
  refresh()
  modal.hidden = true
  modal.replaceChildren()
  terminalView = undefined
  game.inert = false
  live?.pause(false)
  previous?.focus({ preventScroll: true })
}
function panel(kind: string, html: string) {
  score.volume(0.45)
  if (kind === 'ending') score.stop()
  if (modal.hidden) previous = document.activeElement as HTMLElement
  game.inert = true
  live?.pause(true)
  modal.className = 'screen mask ' + kind
  modal.innerHTML =
    (kind === 'ending'
      ? ''
      : '<button aria-label="Close" class="close" data-action="dismiss"><svg><use href="#cross"/></svg></button>') +
    html
  modal.hidden = false
  modal.scrollTop = 0
  modal
    .querySelector<HTMLElement>('.case-scroll, .option:not(:disabled)')
    ?.focus({ preventScroll: true })
}
function progress(t: Task) {
  chapter.file(t)
  if (!done.has('prints') && eligible(done, 'prints')) {
    say(
      'Constable Joey Moretti',
      'Sir? Got the prints off the hammer handle. Victor Rakov. Thought you’d want a look before your coffee goes cold.',
      btn(1, 'Take the print report', 'report'),
    )
    return
  }
  dismiss()
}
function report() {
  card(
    'Victor Rakov',
    'Prints lifted from the handle match Rakov. That tells me he handled it. I want his history before we go knocking on doors.',
    done.has('prints') ? resume : btn(1, 'File the print report', 'prints'),
    '<img class="exhibit" src="/cid/rakov.webp" alt="Police identification photographs of Victor Rakov">',
  )
}
function terminal(person?: Person) {
  terminalView = person
  const list = checks
    .map((key, i) => {
      const available = eligible(done, key)
      const text = available
        ? names[key]
        : ['Awaiting intake', 'Awaiting print report', 'Awaiting witness ID'][i]
      return (
        '<button class="option" data-action="query-' +
        key +
        '" ' +
        (available ? '' : 'disabled') +
        '><b>0' +
        (i + 1) +
        '</b>' +
        text +
        (done.has(key) ? '<i>Filed</i>' : '') +
        '</button>'
      )
    })
    .join('')
  const find =
    '<form id="enquiry"><label for="lookup">FIND &gt;</label><input id="lookup" type="text" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="40" placeholder="Name or number"><button type="submit">Run ↵</button></form><div role="status" id="query-status"></div>'
  const header =
    '<div class="readout"><strong>LEAP</strong><span>VIC POL &nbsp;/&nbsp; ST KILDA</span></div><div class="line"><span>PERSON ENQUIRY</span><span>26 FEB 94</span></div>'
  const txt = person ? records[person] : undefined
  const content =
    person && txt
      ? '<div class="return"><div>RESULT &nbsp; / &nbsp; ' +
        (person === 'mark' ? 'WITNESS ID' : 'LOCAL INDEX') +
        '</div><h3>' +
        txt[0] +
        '</h3><p>' +
        txt[1] +
        '</p><p>' +
        txt[2] +
        '</p><p>' +
        txt[3] +
        '</p></div>' +
        (done.has(person) ? '' : btn(1, 'Add to case file', 'file-' + person)) +
        btn(done.has(person) ? 1 : 2, 'New enquiry', 'terminal')
      : find +
        list +
        '<div class="status">' +
        count() +
        ' / 3 CHECKS FILED</div>'
  panel(
    'terminal',
    '<div class="housing"><div class="phosphor">' +
      header +
      content +
      '<button class="option logoff" data-action="dismiss">Exit terminal</button></div><div class="badge">ST KILDA &nbsp; • &nbsp; 04 <i></i></div></div>',
  )
}
modal.addEventListener('submit', (event) => {
  event.preventDefault()
  const result = lookup((el('lookup') as HTMLInputElement).value, done)
  if (result) terminal(result)
  else
    el('query-status').textContent =
      'No matching subject available. Check the case file.'
})
function board() {
  card(
    'The Esplanade',
    'Beaconsfield Parade. The Boulevard. Luna Park and the Palais. There’s the Prince of Wales, up on Fitzroy Street. Mahoney’s is closer to the Espy. It’s on the lighter and in Crystal’s diary. Rosie might know the bloke in that photo.',
    done.has('venues')
      ? guide()
      : btn(1, 'Note Mahoney’s in the case file', 'venues'),
    '<img class="exhibit" alt="Local photographs of Luna Park, the Palais, Beaconsfield Parade and the Prince of Wales" src="/cid/local.webp">',
  )
}
function act() {
  if (moving) return live?.stop()
  if (!near) return walkTo(active)
  if (!done.has('hammerIn') && active !== 'hatch')
    return card(
      'First things first',
      'That hammer needs to go to Forensics.',
      guide(),
    )
  switch (active) {
    case 'hatch':
      return done.has('hammerIn')
        ? card(
            'Forensics',
            'Toxicology is still out. ' +
              (done.has('prints')
                ? tasks.prints[2]
                : 'The hammer’s in for prints.'),
            done.has('prints')
              ? btn(1, 'Review print report', 'report') +
                  btn(2, 'Keep looking', 'dismiss')
              : guide(),
          )
        : card(
            'Forensics intake',
            'One hammer, recovered beside the chook run at the Paradise Lodge. Check the stain and lift any prints from the handle.',
            btn(1, 'Hand in the hammer', 'submit'),
            '<img class="exhibit" src="/chapter/view-15.webp" alt="Hammer at the shed">',
          )
    case 'desk':
      if (eligible(done, 'prints') && !done.has('prints')) return report()
      return terminal()
    case 'coffee':
      return done.has('coffee')
        ? card('Black, no sugar', 'One was plenty.', guide())
        : card(
            'The urn',
            'Been sitting here since the early shift. It’ll do.',
            btn(1, 'Pour a coffee', 'pour'),
          )
    case 'board':
      return board()
    case 'phone':
      if (!done.has('venues'))
        return card(
          'Desk phone',
          'The diary mentions Mahoney’s. Whereabouts is it? I’ll check the local board.',
          btn(1, 'Walk to the board', 'board'),
        )
      return card(
        'Ring the Lodge',
        'Black shirt, hair tied back. If he’s been round the Lodge, Rosie’ll remember him.',
        btn(1, 'Ring Rosie', 'rosie'),
        '<img class="exhibit" src="/art/photo-in-frame.jpg" alt="Crystal and a man in a black shirt">',
      )
    case 'guest':
      if (!done.has('identified'))
        return card(
          'Interview 2',
          'No one waiting. I still need a name for the bloke in that photograph.',
          guide(),
        )
      return say(
        'Mark  ·  Interview 2',
        'Yeah, that’s me. We used to go out. Why? What’s happened to Crystal?',
        btn(1, 'Tell him about Crystal', 'grief'),
        'mark',
      )
    case 'exit':
      return chapter.next()
        ? card(
            'Before I leave',
            chapter.lead,
            btn(1, 'Follow that lead', 'next') + btn(2, 'Stay here', 'dismiss'),
          )
        : card(
            'Rakov’s address',
            'Mark left Crystal at Mahoney’s on Tuesday. That still leaves Friday night. Rakov’s prints are on the hammer. Come on, Joey. Let’s pay him a visit.',
            btn(1, 'Drive to Prahran', 'finish') +
              btn(2, 'Stay here', 'dismiss'),
          )
  }
}
function casefile() {
  const entry = (a: string, b: string, img = '') =>
    '<article>' + img + '<div><h3>' + a + '</h3>' + b + '</div></article>'
  panel(
    'dossier',
    '<div class="case-scroll" role="region" aria-label="Case file" tabindex="0"><section class="case"><header><div class="small">St Kilda CID &nbsp; / &nbsp; Chapter Two</div><h2>Crystal Beckham</h2><div class="small">' +
      count() +
      ' of 3 terminal checks filed</div></header>' +
      entry('Next lead', chapter.lead) +
      btn(1, 'Walk to next lead', 'next') +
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
      chapter.clues
        .map((e) =>
          entry(
            e.label,
            e.entry,
            '<img loading="lazy" alt="' + e.alt + '" src="' + e.image + '">',
          ),
        )
        .join('') +
      btn(2, 'Close file', 'dismiss') +
      '</section></div>',
  )
}
function start() {
  score.play('st-kilda-precinct')
  game.inert = false
  el('title').hidden = true
  live?.pause(false)
  el('aim').focus({ preventScroll: true })
  if (interviewPreview) next()
}
const actions: Record<string, () => void> = {
  start,
  dismiss,
  act,
  casefile,
  previous: () => step(-1),
  forward: () => step(1),
  next,
  marker: () => {
    if (near) act()
    else
      el('focusbar')
        .querySelector<HTMLElement>('[data-action=act]')
        ?.focus({ preventScroll: true })
  },

  pauseGame: () =>
    card(
      'Paused',
      chapter.lead +
        ' ' +
        (live
          ? 'WASD or stick to walk. Drag or use arrows to look. E follows the next lead. F interacts or stops.'
          : 'Use arrows to change views.') +
        ' N opens the file.',
      btn(1, 'Resume', 'dismiss') +
        btn(2, 'Case file', 'casefile') +
        btn(3, 'Return to title', 'title') +
        score.pauseControl(),
    ),
  submit: () => {
    chapter.file('hammerIn')
    say(
      'Constable Joey Moretti',
      'Tox screen’ll be a day or two, sir. I’ll bring the prints over as soon as I’ve got them.',
      guide(),
    )
  },
  pour: () => progress('coffee'),
  report,
  prints: () => progress('prints'),
  terminal: () => terminal(),
  board: () => walkTo('board'),
  venues: () => progress('venues'),
  rosie: () =>
    say(
      'Rosie Lodge  ·  By telephone',
      'Ponytail? Black shirt? That’s Mark. They used to go together. I’ll tell him you want a word.',
      done.has('identified') ? resume : btn(1, 'File Mark’s name', 'identify'),
      'rosie',
    ),
  identify: () => {
    chapter.file('identified')
    card(
      'A little later',
      'Mark’s here. He’s waiting in Interview 2.',
      btn(1, 'Walk to Interview 2', 'witness') +
        btn(2, 'Stay at the desk', 'dismiss'),
    )
  },
  witness: () => walkTo('guest'),
  grief: () =>
    say(
      'Mark  ·  Interview 2',
      'Christ. I thought you were going to tell me she was in trouble.',
      btn(1, 'Show him the diary · Is that you, Mark?', 'lunch'),
      'mark',
    ),
  lunch: () =>
    say(
      'Mark  ·  Interview 2',
      'M. Yeah, that’s me. We had lunch at Mahoney’s. I left at seven to work the door at the Espy. Crystal stayed on.',
      btn(1, 'And last night, Mark? Where were you?', 'whereabouts'),
      'mark',
    ),
  whereabouts: () =>
    say(
      'Mark  ·  Interview 2',
      'On the door again. At the Espy. Ask the bar staff, they’ll tell you.',
      btn(
        1,
        'Look, have you got any reason to think this was an accident, or otherwise?',
        'accident',
      ),
      'mark',
    ),
  accident: () =>
    say(
      'Mark  ·  Interview 2',
      'She’d been clean a year. Look, she was really excited about this trip. Every time I saw her she’d tell me how many sleeps she had left.',
      btn(1, 'Where was she going?', 'destination'),
      'mark',
    ),
  destination: () =>
    say(
      'Mark  ·  Interview 2',
      'I don’t know. She wouldn’t tell me.',
      done.has('statement')
        ? guide()
        : btn(1, 'File his signed statement', 'statement'),
      'mark',
    ),
  statement: () => progress('statement'),
  finish: () => {
    if (!chapter.finish()) return
    panel(
      'ending',
      '<div class="sheet"><div class="small">The Paradise Lodge</div><h2>End of Chapter Two</h2><p>Next · Rakov</p>' +
        btn(1, 'Continue to Chapter Three', 'prahran') +
        btn(2, 'Return to title', 'title') +
        '</div>',
    )
  },
  prahran: () => location.assign('?chapter=3'),
  title: back,
}
for (const key of checks) {
  actions['query-' + key] = () => {
    if (eligible(done, key)) terminal(key)
  }
  actions['file-' + key] = () => {
    if (terminalView === key) progress(key)
  }
}
let swipe: number | undefined
game.addEventListener('pointerdown', (e) => {
  if (!live && !(e.target as Element).closest('button')) swipe = e.clientX
})
game.addEventListener('pointerup', (e) => {
  if (live || swipe === undefined) return
  const delta = e.clientX - swipe
  swipe = undefined
  if (Math.abs(delta) > 38) step(delta > 0 ? 1 : -1)
})
window.addEventListener('resize', () => {
  if (!live && !game.inert)
    focus(
      active,
      innerWidth / 2,
      innerHeight / 2,
      true,
      false,
      active === 'guest',
    )
})
document.addEventListener('click', (e) => {
  const action = (e.target as Element).closest('button')?.dataset.action
  if (action) actions[action]?.()
})
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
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
      e.key === 'Escape' ||
      (e.code === 'KeyN' && !(e.target instanceof HTMLInputElement))
    ) {
      if (!modal.classList.contains('ending')) dismiss()
      return
    }
    if (e.target instanceof HTMLInputElement && e.key !== 'Tab') return
    if (/^\d$/.test(e.key)) {
      const opts = modal.querySelectorAll<HTMLButtonElement>('.option')
      opts[+e.key - 1]?.click()
    }
    if (
      e.key === 'Tab' ||
      (modal.classList.contains('terminal') &&
        ['ArrowUp', 'ArrowDown'].includes(e.key))
    ) {
      const all = Array.from(
        modal.querySelectorAll<HTMLElement>(
          'button:not(:disabled),.case-scroll,input',
        ),
      )
      const i = all.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      all[
        (i + (e.shiftKey || e.key === 'ArrowUp' ? -1 : 1) + all.length) %
          all.length
      ]?.focus()
    }
    return
  }
  const key: Record<string, string> = {
    KeyE: 'next',
    KeyF: 'act',
    KeyN: 'casefile',
    Escape: 'pauseGame',
  }
  if (!live)
    Object.assign(key, { ArrowRight: 'forward', ArrowLeft: 'previous' })
  if (key[e.code]) {
    e.preventDefault()
    if (!e.repeat) actions[key[e.code]]()
  }
})
async function load() {
  document.body.classList.add('cid', 'walking')
  el('loc').querySelector('.small')!.textContent = 'Chapter Two  /  Chapel St'
  el('tips').innerHTML =
    '<kbd>WASD</kbd> Walk <span>· Drag to look</span><button data-action="next"><kbd>E</kbd> Next lead</button>'
  el('pad').setAttribute('aria-label', 'Drag to walk')
  refresh()
  el('ask').hidden = el('call').hidden = true
  el('title').querySelector('h1')!.innerHTML = 'The station'
  el('title').querySelector('.the')!.textContent = 'CHAPTER TWO'
  el('enter').firstChild!.textContent = interviewPreview
    ? 'Walk to Interview 2 '
    : done.size
      ? 'Resume at CID '
      : chapter.replay
        ? 'Replay Chapter Two '
        : 'Enter St Kilda CID '
  el('load').firstElementChild!.setAttribute('style', 'width:40%')
  try {
    const { walkCID } = await import('./walk.ts')
    live = await walkCID(
      done,
      () => chapter.site,
      focus,
      actions.marker,
      fallback,
    )
  } catch (e) {
    console.warn('Station renderer unavailable', e)
  }
  if (!live) fallback()
  else
    el('mode').textContent = chapter.main
      ? 'Walkable 3D'
      : chapter.replay
        ? 'Replay · Separate save'
        : 'Chapter preview · Separate save'
  if (interviewPreview)
    el('mode').textContent = 'Interview preview · Progress won’t be saved'
  el('mode').hidden = false
  el('loading').hidden = true
  el('enter').hidden = false
}
void load()
