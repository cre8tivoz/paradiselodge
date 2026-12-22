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
const log = finale()
const has = (id: Beat) => log.done.includes(id)
const next = () => log.choices[0]
const wantsWalk = () => next() === 'talk' || next() === 'catch'
const pursuit = () => has('fight')
const pub = (id: string) => '/pub/' + id + '.webp'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let live: Awaited<ReturnType<typeof import('./walk.ts').walk>>
let mode = 'title',
  lastFocus: HTMLElement | null = null
let audio: AudioContext | undefined

function focus(moving: boolean, near: boolean) {
  const verb = moving
    ? 'Stop'
    : !near
      ? pursuit()
        ? 'Chase'
        : 'Approach'
      : pursuit()
        ? 'Catch him'
        : 'Talk'
  const label = pursuit() ? 'Catch Stewart' : 'Ken Stewart'
  if (el('verb').textContent === verb && el('focusname').textContent === label)
    return
  el('focusname').textContent = label
  el('verb').textContent = el('touchverb').textContent = verb
  el('touchwords').textContent = verb + ' ›'
  el('glass').setAttribute('href', moving ? '#cross' : '#right')
}
function still() {
  live = undefined
  if (!modal.hidden && modal.classList.contains('action')) {
    const take = modal.classList.contains('split')
      ? 'split'
      : modal.classList.contains('help')
        ? 'help'
        : 'turn'
    play(take)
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
  if (live && (live.moving() || !live.near())) live.follow()
  else advance(next())
}
function overlay(kind: string, html: string, close = false) {
  if (modal.hidden) lastFocus = document.activeElement as HTMLElement
  game.inert = true
  live?.pause(true, pursuit())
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
  mode = 'walk'
  modal.hidden = true
  modal.replaceChildren()
  game.inert = false
  if (live) {
    if (pursuit())
      el('tips').innerHTML =
        '<kbd>WASD</kbd> Move <button data-action="next"><kbd>E</kbd> Chase</button>'
    live.pause(false, pursuit())
  } else still()
  if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true })
}
function casefile() {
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
            'Stewart wants a warrant. Joey’s got the two at the pool table.',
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
function pause() {
  overlay(
    'paused',
    '<div class="sheet"><h2>Paused</h2><p>Use WASD or the stick to walk. Drag or use the arrows to look. Press F or tap Approach to walk to Stewart. Press again to stop. N opens the case file.</p>' +
      btn(1, 'Resume', 'dismiss') +
      btn(2, 'Case file', 'casefile') +
      btn(3, 'Return to title', 'title') +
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
      '<div class="small">' +
      speaker +
      '</div><p>' +
      line +
      '</p>' +
      actions +
      '</div>',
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
  const prev = log.done.at(-1) as Exhibit
  const response = leads.includes(prev)
    ? exhibits[prev][2]
    : 'Friday night? I was here till close. Ask anyone who was on. They’ll tell you.'
  const buttons =
    next() === 'office'
      ? reply('office', 'Let’s have a look in your office, Ken.')
      : log.choices
          .map((key, i) =>
            btn(i + 1, exhibits[key as Exhibit][0], 'show-' + key),
          )
          .join('')
  frame(
    pub('05'),
    'Kenneth Stewart',
    line(response),
    buttons,
    'ken',
    log.done.at(-1) === 'talk' ? 'Where were you on Friday night, Ken?' : '',
  )
}
function render() {
  const key = next()
  if (wantsWalk()) {
    resume()
    return
  }
  if (leads.includes(key as Exhibit) || key === 'office') {
    interview()
    return
  }
  if (key === 'fight') {
    frame(
      pub('05'),
      'Kenneth Stewart',
      line('You got a warrant? Then you’re not going in there.'),
      btn(1, 'What are you hiding, Ken?', 'noise'),
      'ken',
    )
    return
  }
  if (key === 'arrest') {
    frame(
      pub('07'),
      'Detective Miller',
      line('I’ll ruin you now or ruin you later. Your choice.'),
      reply('arrest', 'Place Stewart under arrest'),
      'arrest',
    )
    return
  }
  if (key === 'custody') {
    frame(
      pub('07'),
      'Detective Miller',
      line(
        'Kenneth Stewart, you’re under arrest for the murder of Crystal Beckham.',
      ),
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
      line(
        'We got him, Rosie. The bloke who killed Crystal. Tox came back. No drugs in her system. She was clean. They set the whole thing up.',
      ),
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
      line(
        'Yeah. They thought we’d just look the other way because she was an ex-junkie.',
      ),
      btn(1, 'Let her finish', 'listen'),
      'grey',
    )
    return
  }
  if (key === 'leave') {
    frame(
      pub('rosie'),
      'Rosie Lodge',
      line(
        'Well, this isn’t the first murder at the Lodge, and it probably won’t be the last. I’ve got work to do. Time to get cleaning.',
      ),
      reply('leave', 'Wait a moment'),
      'grey',
    )
    return
  }
  if (key === 'evening') {
    frame(
      pub('rosie'),
      'Rosie Lodge',
      line('Right, bugger off. Off to the pub you go, mate.'),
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
      line(
        'I met Crystal a couple of times when I was a junior detective coming up in the ranks. Nice girl. Troubled, like most of the ones that come round St Kilda. Bloody shame her life ended like that.',
      ),
      btn(
        1,
        'That’s the problem with St Kilda. It eats people for breakfast. Right, Joey?',
        'do-joe',
      ),
      'toast miller',
    )
    return
  }
  if (key === 'toast') {
    frame(
      pub('09'),
      'Joey Moretti',
      line(
        'Too right, boss. You taught me a couple of things on this one. Read between the lines. And if something’s a bit grubby, question it and be grubbier yourself.',
      ),
      reply('toast', 'Raise a glass'),
      'toast',
    )
    return
  }
  if (key === 'last') {
    frame(
      pub('09'),
      'Joey Moretti',
      line('To Crystal.'),
      reply('last', 'To Crystal.'),
      'toast',
    )
    return
  }
  ending()
}
function advance(k: Beat) {
  if (!log.advance(k)) return
  if (k === 'arrest') {
    live?.dispose()
    live = undefined
  }
  render()
}
function cell() {
  const still =
    '<img class="backdrop" src="/pub/cell.webp" alt="Kenneth Stewart behind bars">'
  overlay(
    'scene custody',
    (reduced.matches
      ? still
      : '<video playsinline muted preload="auto" class="backdrop" poster="/pub/cell.webp" src="/pub/cell.mp4" aria-label="Stewart is locked in a cell"></video>') +
      '<div class="dialogue"><div class="small">Stewart in custody</div>' +
      reply('steps', 'Return to the Lodge') +
      '</div>',
  )
  const video = modal.querySelector('video')
  if (!video) return
  revealControl(3250)
  video.muted = true
  video.onended = () => {
    if (video.isConnected) advance('steps')
  }
  video.play().catch(() => {
    if (video.isConnected) video.outerHTML = still
  })
  let clicked = false
  video.ontimeupdate = () => {
    if (!audio || clicked || video.currentTime < 2.38 || !video.isConnected)
      return
    clicked = true
    for (const [delay, freq] of [
      [0, 185],
      [0.075, 88],
      [0.087, 815],
    ]) {
      const t = audio.currentTime + delay,
        o = audio.createOscillator(),
        g = audio.createGain()
      o.type = 'triangle'
      o.frequency.setValueAtTime(freq, t)
      o.frequency.exponentialRampToValueAtTime(freq * 0.4, t + 0.11)
      g.gain.setValueAtTime(0.12, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12)
      o.connect(g).connect(audio.destination)
      o.start(t)
      o.stop(t + 0.13)
    }
  }
}
function revealControl(delay: number) {
  const button = modal.querySelector('button')!
  button.disabled = true
  window.setTimeout(() => {
    if (!button.isConnected) return
    button.disabled = false
    button.focus({ preventScroll: true })
  }, delay)
}
function ending() {
  if (reduced.matches) {
    frame(pub('10'), 'Mahoney’s', '', btn(1, 'Finish', 'finish'), 'toast')
    return
  }
  credits()
}
function credits() {
  overlay(
    'scene final',
    '<img src="/pub/10.webp" alt="Graham and Joey settle back into their beers at Mahoney’s." class="backdrop"><div class="sheet"><div class="small">The Paradise Lodge</div><h2>The End</h2><p>For Crystal Beckham</p>' +
      btn(1, 'Return to title', 'title') +
      '</div>',
  )
  if (!reduced.matches) revealControl(5600)
}
function start() {
  if (title.hidden) return
  title.hidden = true
  render()
}
// A chair scrapes and two pool balls strike before Miller turns.
// The caption carries the same information in silent play.
function disturbance() {
  if (!window.AudioContext) return
  try {
    const ctx = new AudioContext()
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
      source.connect(filter).connect(gain).connect(ctx.destination)
      source.start(when)
      source.stop(when + decay)
    }
    setTimeout(() => void ctx.close().catch(() => {}), 1250)
  } catch {
    /* The caption remains available. */
  }
}
type Take = 'split' | 'help' | 'turn'
function play(take: Take) {
  const heading =
    take === 'help'
      ? 'Constable Joey Moretti'
      : take === 'split'
        ? 'Pool table'
        : 'Office door'
  const prompt =
    take === 'help'
      ? line('I’ve got this, sir. Quick! Stewart’s on the run!')
      : ''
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
      '<div class="small">' +
      heading +
      '</div>' +
      (prompt ? '<p>' + prompt + '</p>' : '') +
      choice
    box.querySelector('button')!.focus({ preventScroll: true })
  }
  if (live) {
    overlay('scene action ' + take, panel)
    live.stage(take, complete)
  } else {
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
}

function doAction(action: string) {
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
    play('split')
    return
  }
  if (action === 'help') {
    play('help')
    return
  }
  if (action === 'pursue') {
    play('turn')
    return
  }
  if (action === 'listen') {
    frame(
      pub('rosie'),
      'Rosie Lodge',
      line(
        'Thanks, Graham. You know, I don’t like the coppers, but you’re not so bad.',
      ),
      reply('room', 'So what are you going to do with Room 1A now?'),
      'grey',
    )
    return
  }
  if (action.startsWith('show-')) question(action.slice(5) as Exhibit)
  if (action.startsWith('do-')) {
    if (action === 'do-custody' && !reduced.matches && window.AudioContext) {
      try {
        audio = new AudioContext()
        void audio.resume().catch(() => {})
      } catch {
        /* silent */
      }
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
        modal.querySelectorAll<HTMLElement>('button,.case-scroll'),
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
  if (key === 'f' || key === 'e') act()
})
async function init() {
  document.body.classList.add('cid', 'walking', 'pub')
  el('loc').querySelector('h2')!.textContent = 'Mahoney’s'
  el('loc').querySelector('.small')!.textContent = 'Chapter Four  /  St Kilda'
  el('title').querySelector('h1')!.textContent = 'Mahoney’s'
  title.querySelector('.the')!.textContent = 'CHAPTER FOUR'
  title.querySelector('.small')!.textContent = 'St Kilda  ·  27 February 1994'
  el('tips').innerHTML =
    '<kbd>WASD</kbd> Walk <span>· Drag to look</span><button data-action="next"><kbd>E</kbd> Approach</button>'
  el('pad').replaceChildren()
  el('aim').hidden = el('ask').hidden = el('call').hidden = true
  el('enter').firstChild!.textContent = log.done.length
    ? 'Resume the case '
    : 'Enter the bar '
  el('load').firstElementChild!.setAttribute('style', 'width:45%')
  if (!has('catch')) {
    try {
      const { walk } = await import('./walk.ts')
      live = await walk(pursuit(), has('talk'), focus, act, still)
    } catch (err) {
      console.warn('Pub renderer unavailable', err)
    }
    if (!live) still()
  }
  el('mode').textContent =
    (live ? 'Walkable 3D' : has('catch') ? 'Epilogue' : 'Illustrated mode') +
    (log.campaign
      ? ''
      : log.source?.completed.includes('scene5')
        ? ' · Replay'
        : ' · Preview')
  el('loading').hidden = true
  el('mode').hidden = el('enter').hidden = false
}
void init().catch(() => {
  el('loading').innerHTML = '<a href="">Retry Chapter Four</a>'
})
