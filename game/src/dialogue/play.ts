import { voiceLevel } from '../audio.ts'
import { playQueue, playClips } from './voices.ts'
import { recording, type Spoken } from './stage2.ts'

export function play(...ids: Spoken[]) {
  return playClips(...ids.map(recording))
}

// Tie each reveal to this exact card. A late decode cannot edit the next exchange.
export function exchange(host: HTMLElement, ids: Spoken[]) {
  const reply = host.querySelector<HTMLElement>('[data-reply]')
  if (!reply || ids.length !== 2 || !voiceLevel() || !window.AudioContext)
    return play(...ids)
  const reveal = () => {
    const focused = skip && document.activeElement === skip
    reply.classList.remove('waiting')
    skip?.remove()
    if (focused)
      host
        .querySelector<HTMLButtonElement>('.option')
        ?.focus({ preventScroll: true })
  }
  reply.classList.add('waiting')
  // Victor's next question sometimes gives the answer away. Let players
  // skip to the reply without consuming the next question.
  const skip =
    host.id === 'exchange' && host.closest('.questioning')
      ? document.createElement('button')
      : undefined
  if (skip) {
    skip.className = 'option skip-question'
    skip.textContent = 'Skip question'
    skip.onclick = () => {
      reveal()
      void play(ids[1])
    }
    reply.before(skip)
    skip.focus({ preventScroll: true })
  }
  // Captions must still work if playback is blocked or the network stalls.
  const fallback = window.setTimeout(reveal, 8500)
  return playQueue(ids.map(recording), reveal, () =>
    clearTimeout(fallback),
  ).finally(() => {
    clearTimeout(fallback)
    reveal()
  })
}
