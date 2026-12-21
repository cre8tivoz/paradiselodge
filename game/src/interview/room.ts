import './room.css'
import { btn } from '../options.ts'
import { questions, exhibit, type Topic, type record } from './record.ts'

export async function interviewRoom(
  log: ReturnType<typeof record>,
  end: () => void,
) {
  const stage = document.getElementById('stage')!
  const panel = document.createElement('section')
  panel.id = 'exchange'
  panel.setAttribute('aria-live', 'polite')
  document.getElementById('game')!.append(panel)
  const portrait = document.getElementById('room') as HTMLImageElement
  portrait.src = '/cid/victor.webp'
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
    table = await evidenceTable(stage, illustrated)
  } catch {
    illustrated()
  }
  await portrait.decode().catch(() => {})
  function choices() {
    const next = log.choices
    if (!next.length) return btn(1, 'File Rakov’s statement', 'file')
    return next
      .map((t, i) => {
        const clue = exhibit(t)
        return clue
          ? btn(
              i + 1,
              t === 'temple'
                ? 'Show him the bruise on Crystal’s temple'
                : 'Show him the ' + clue.label.toLowerCase(),
              'show-' + t,
            )
          : btn(i + 1, questions[t][0], 'ask-' + t)
      })
      .join('')
  }
  function dialogue() {
    selected = undefined
    table?.hide()
    photo.hidden = true
    stage.classList.remove('presenting')
    const last = log.notes.at(-1)
    const line = last
      ? questions[last][1]
      : 'That young bloke of yours. How’d he know I was coming over the fence?'
    panel.innerHTML =
      '<div class="small">Victor Rakov</div><p>“' + line + '”</p>' + choices()
  }
  function show(key: Topic) {
    const clue = exhibit(key)!
    selected = key
    stage.classList.add('presenting')
    photo.src = clue.image
    photo.alt = clue.alt
    photo.hidden = !!table
    if (table) table.show(key).catch(illustrated)
    panel.innerHTML =
      '<div class="small">' +
      clue.label +
      ' &nbsp; / &nbsp; Detective Miller</div>' +
      btn(1, questions[key][0], 'ask-' + key) +
      (log.choices.length > 1 ? btn(2, 'Choose another exhibit', 'back') : '')
  }
  panel.onclick = (e) => {
    const action = (e.target as Element).closest('button')?.dataset.action
    if (!action) return
    if (action === 'file') {
      if (log.finish()) end()
      return
    }
    if (action === 'back') dialogue()
    else {
      const [verb, t] = action.split('-') as [string, Topic]
      if (!log.choices.includes(t)) return
      if (verb === 'show') show(t)
      else if (verb === 'ask' && log.ask(t)) dialogue()
    }
    panel.querySelector('button')?.focus({ preventScroll: true })
  }
  dialogue()
  return (key: string) => {
    if (key === 'Escape' && selected) {
      dialogue()
      panel.querySelector('button')?.focus()
      return true
    }
    const n = key === 'f' || key === 'e' ? 1 : Number(key)
    if (n >= 1 && n <= 3) {
      panel.querySelectorAll('button')[n - 1]?.click()
      return true
    }
    return false
  }
}
