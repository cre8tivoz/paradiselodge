import { voiceLevel } from '../audio.ts'
import { playQueue, playClips, skipLine, stopVoices } from './voices.ts'
import { speaking, lineChanges } from './performance.ts'
import { script as chapterOne, voiceClip, voiceId } from './script.ts'
import { lines } from './stage1.ts'
import { replies, recording, type Spoken } from './stage2.ts'

export function play(...ids: Spoken[]) {
  return playClips(...ids.map(recording))
}

// Announce only the current caption, never the entire card and its choices.
const script = { ...chapterOne, ...lines, ...replies }
type Take = keyof typeof script
function clip(id: Take) {
  return id in chapterOne ? voiceClip(script[id]) : recording(id as Spoken)
}
const status = document.createElement('div')
status.className = 'spoken-status'
status.setAttribute('role', 'status')
document.body.append(status)
let label: HTMLElement | undefined
let cue: Take | undefined
function caption(next: HTMLElement | null, id: Take) {
  if (!next?.isConnected) return
  label?.removeAttribute('data-speaking')
  label = next
  cue = id
  status.textContent = next.textContent + ' · ' + script[id]
}
lineChanges.addEventListener('change', () => {
  label?.toggleAttribute('data-speaking', !!speaking && speaking.name === cue)
  // Clear the previous speaker before returning to a clue or walking.
  if (!speaking) status.textContent = ''
})

// Reserve the caption's space while decoding. Controls remain independent.
// A blocked direct visit still exposes the text and the shared resume action.
function prepareCaption(speaker: HTMLElement | null) {
  if (voiceLevel() && window.AudioContext)
    speaker?.setAttribute('data-preparing', '')
  return () => speaker?.removeAttribute('data-preparing')
}

export async function playAt(host: HTMLElement, id: Take) {
  const speaker = host.querySelector<HTMLElement>('.small')
  if (!voiceLevel() || !window.AudioContext) caption(speaker, id)
  const show = prepareCaption(speaker)
  let heard = false
  try {
    await playQueue([clip(id)], (_, audible) => {
      show()
      heard = audible
      caption(speaker, id)
    })
    return heard
  } finally {
    show()
  }
}

// Keep the approved transcript in place. Reserve each line's space so
// advancing the conversation won't move the controls under the pointer.
export async function reception(host: HTMLElement, words: string[]) {
  const rows = Array.from(host.querySelectorAll('p'))
  const reveal = (index: number) => {
    const row = rows[index]
    if (!row?.isConnected) return
    row.style.visibility = ''
    const id = voiceId(words[index])
    if (id) caption(row.querySelector('strong'), id)
  }
  if (voiceLevel() && window.AudioContext)
    for (const row of rows.slice(1)) row.style.visibility = 'hidden'
  try {
    await playQueue(words.map(voiceClip), reveal)
  } finally {
    for (const row of rows) row.style.visibility = ''
  }
}

// A card may reuse the same host for several conversations. Keep references
// to this render only, so cancellation cannot reveal another card's answer.
export async function exchange(
  host: HTMLElement,
  ids: Take[],
  protect = false,
) {
  if (!ids.length) return
  const reply = host.querySelector<HTMLElement>('[data-reply]')
  if (!reply) return playAt(host, ids[0])
  if (!voiceLevel() || !window.AudioContext) {
    stopVoices()
    caption(reply, ids.at(-1)!)
    return
  }
  const box = reply.parentElement!
  const actions = Array.from(box.querySelectorAll<HTMLButtonElement>('.option'))
  const pair = ids.length === 2
  const question = box.querySelector<HTMLElement>(
    '.asked .small, .context .small, :scope > .small:not([data-reply])',
  )
  const show = prepareCaption(pair ? question : reply)
  const skip = document.createElement('button')
  skip.type = 'button'
  skip.className = 'option skip-question'
  skip.textContent = pair ? 'Skip question' : 'Skip line'
  if (pair) skip.setAttribute('aria-label', 'Skip question and hear the reply')
  skip.onclick = () => {
    if (skip.hasAttribute('aria-disabled')) return
    skip.setAttribute('aria-disabled', 'true')
    skipLine()
  }
  const unlock = () => {
    const focused = document.activeElement === skip
    skip.remove()
    for (const action of actions) action.disabled = false
    if (focused && reply.isConnected) {
      const target = actions[0]
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'nearest' })
    }
  }
  const reveal = () => {
    if (!reply.classList.contains('waiting')) return
    reply.classList.remove('waiting')
    if (!protect) unlock()
    else {
      skip.removeAttribute('aria-disabled')
      skip.removeAttribute('aria-label')
      skip.textContent = 'Skip reply'
    }
  }
  if (pair) reply.classList.add('waiting')
  if (pair || protect) {
    for (const action of actions) action.disabled = true
    box.append(skip)
    skip.focus({ preventScroll: true })
  }
  try {
    await playQueue(ids.map(clip), (index) => {
      show()
      if (index === 1) reveal()
      caption(pair && !index ? question : reply, ids[index])
    })
  } finally {
    show()
    if (reply.classList.contains('waiting')) caption(reply, ids[1])
    reveal()
    if (protect) unlock()
  }
}
