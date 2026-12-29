import { stopVoices } from '../dialogue/voices.ts'
import { replies, type Spoken } from '../dialogue/stage2.ts'
import { lines } from '../dialogue/stage1.ts'
import { exchange, playAt } from '../dialogue/play.ts'
import './room.css'
import { photoPile } from './pile.ts'
import { btn } from '../options.ts'
import {
  questions,
  exhibit,
  isPrint,
  type Topic,
  type record,
} from './record.ts'

const spoken: Record<keyof typeof questions, Spoken[]> = {
  hammer: ['3.06', '3.07'],
  temple: ['3.08', '3.09'],
  arrival: ['3.10', '3.11'],
  search: ['3.12', '3.13'],
  who: ['3.14', '3.15'],
  pressure: ['3.16'],
  name: ['3.18', '3.19'],
  blackmail: ['3.20', '3.21'],
  filed: ['3.22'],
}

export async function interviewRoom(
  log: ReturnType<typeof record>,
  end: () => void,
) {
  const stage = document.getElementById('stage')!
  const panel = document.createElement('section')
  panel.id = 'exchange'
  document.getElementById('game')!.append(panel)
  const portrait = document.getElementById('room') as HTMLImageElement
  const admission = '/cid/victor-admission.webp'
  portrait.src =
    log.notes.some(isPrint) && !log.choices.some(isPrint)
      ? admission
      : '/cid/victor.webp'
  portrait.alt = 'Victor Rakov sits across the table, arms folded.'
  const photo = document.createElement('img')
  photo.id = 'still-photo'
  photo.hidden = true
  stage.prepend(photo)
  let table: Awaited<ReturnType<typeof import('./table.ts').evidenceTable>>
  let selected: Topic | undefined
  function illustrated() {
    table = undefined
    if (selected) photo.hidden = false
  }
  try {
    const { evidenceTable } = await import('./table.ts')
    table = evidenceTable(stage, illustrated)
  } catch {
    illustrated()
  }
  await portrait.decode().catch(() => {})
  function focus() {
    if (!panel.closest('[inert]'))
      panel
        .querySelector<HTMLButtonElement>('button:not([inert])')
        ?.focus({ preventScroll: true })
  }
  function dialogue() {
    selected = undefined
    photo.hidden = true
    const [key] = log.choices
    stage.classList.toggle('presenting', isPrint(key))
    if (isPrint(key)) {
      if (!panel.classList.contains('pile')) {
        // Prepare the reaction during the five photos, never on the chase route.
        const next = new Image()
        next.src = admission
        table?.hide()
      }
      photoPile(panel, log.choices.filter(isPrint), (print) => {
        if (!log.ask(print)) return
        dialogue()
        if (log.choices[0] === 'name') void playAt(panel, '3.17')
      })
      return
    }
    panel.classList.remove('pile')
    table?.hide()
    const last = log.notes.at(-1)
    if (!key) {
      portrait.src = '/art/moretti.webp'
      portrait.alt = 'Constable Joey Moretti'
      document.querySelector('#loc h2')!.textContent = 'St Kilda CID'
      document.querySelector('#loc .small')!.textContent = '27 February 1994'
      panel.innerHTML =
        '<div class="small">Constable Joey Moretti</div><p>“' +
        questions.filed[1] +
        '”</p>' +
        btn(1, lines['3.23'], 'pub')
    } else {
      if (log.notes.some(isPrint)) {
        portrait.src = admission
        portrait.alt =
          'Rakov has unfolded his arms and looks down at the evidence.'
      }
      const line = !last
        ? replies['3.05']
        : isPrint(last)
          ? replies['3.17']
          : questions[last][1]
      const response =
        key === 'hammer'
          ? btn(1, 'Show him the hammer', 'show-hammer')
          : key === 'temple'
            ? btn(1, 'Show him the bruise on Crystal’s temple', 'show-temple')
            : btn(1, questions[key][0], 'ask-' + key)
      const asked =
        last && !isPrint(last) && spoken[last].length === 2
          ? '<div class="asked"><div class="small">Detective Miller</div><p>“' +
            questions[last][0] +
            '”</p></div>'
          : ''
      panel.innerHTML =
        asked +
        '<div class="small" data-reply>Victor Rakov</div><p>“' +
        line +
        '”</p>' +
        response
    }
    focus()
  }
  function show(key: 'hammer' | 'temple') {
    stopVoices()
    const clue = exhibit(key)!
    selected = key
    stage.classList.add('presenting')
    photo.src = clue.image
    photo.alt = clue.alt
    photo.hidden = !!table
    if (table) {
      photo
        .decode()
        .then(() => {
          if (selected === key) table?.show(photo)
        })
        .catch(() => {
          if (selected === key) photo.hidden = false
        })
    }
    panel.innerHTML =
      '<div class="small">' +
      clue.label +
      ' &nbsp; / &nbsp; Detective Miller</div>' +
      btn(1, questions[key][0], 'ask-' + key)
    focus()
  }
  let ending = false
  async function fadeOut() {
    if (ending) return
    ending = true
    panel.inert = true
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      await document
        .getElementById('game')!
        .animate({ opacity: [1, 0] }, { duration: 650, fill: 'forwards' })
        .finished
    if (log.finish()) end()
  }
  panel.onclick = (e) => {
    const action = (e.target as Element).closest('button')?.dataset.action
    if (!action) return
    if (action === 'skip-end') {
      stopVoices()
      void fadeOut()
      return
    }
    if (action === 'pub') {
      panel.innerHTML =
        '<div class="small">Detective Miller</div><p>“' +
        lines['3.23'] +
        '”</p>' +
        btn(1, 'Skip line', 'skip-end')
      focus()
      void playAt(panel, '3.23').then((heard) => {
        if (ending) return
        if (heard) void fadeOut()
        else {
          panel.querySelector('button')!.outerHTML = btn(
            1,
            'End Chapter Three',
            'skip-end',
          )
          focus()
        }
      })
      return
    }
    const [verb, t] = action.split('-') as [string, Topic]
    if (!log.choices.includes(t)) return
    if (verb === 'show' && (t === 'hammer' || t === 'temple')) show(t)
    else if (verb === 'ask' && !isPrint(t) && log.ask(t)) {
      dialogue()
      void exchange(panel, spoken[t])
    }
  }
  function begin() {
    dialogue()
    const previous = log.notes.at(-1)
    if (!previous) void playAt(panel, '3.05')
    else if (!isPrint(log.choices[0])) {
      if (isPrint(previous)) void playAt(panel, '3.17')
      else void playAt(panel, spoken[previous].at(-1)!)
    }
  }
  function answer(key: string) {
    if (key === 'Escape' && selected) {
      dialogue()
      return true
    }
    const advance = key === 'f' || key === 'e'
    const n = advance ? 1 : Number(key)
    if (n >= 1 && n <= 5) {
      if (panel.querySelector('.waiting')) return true
      if (panel.classList.contains('pile')) {
        const selector = advance
          ? '.print:not([inert])'
          : '[data-number="' + n + '"]'
        panel.querySelector<HTMLButtonElement>(selector)?.click()
      } else
        panel.querySelectorAll<HTMLButtonElement>('.option')[n - 1]?.click()
      return true
    }
    return false
  }
  return { begin, answer }
}
