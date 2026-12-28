// One walkable scene at a time. Guided turns also use the canvas moving flag.
// Debounce the end of manual movement without a second render loop.
let position = ''
let restore = 0
export function trackMovement(next: string) {
  if (position === next) return
  if (position && !document.getElementById('game')!.inert) {
    document.body.classList.add('in-motion')
    clearTimeout(restore)
    restore = window.setTimeout(
      () => document.body.classList.remove('in-motion'),
      220,
    )
  }
  position = next
}
