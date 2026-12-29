import { lines } from '../dialogue/stage1.ts'
import { exhibit, prints, type Print } from './record.ts'

// Place actual buttons over the desk so the same prints work with or
// without WebGL. Selecting a thumbnail never commits an unseen exhibit.
export function photoPile(
  panel: HTMLElement,
  remaining: Print[],
  turned: (key: Print) => void,
) {
  panel.classList.add('pile')
  const hint = matchMedia('(pointer: coarse)').matches
    ? 'Tap or swipe to turn a photo'
    : 'Click, drag or press F to turn a photo'
  const pressure = panel.querySelector('.pressure')
  panel.innerHTML =
    '<div class="pressure"><span class="small">Detective Miller</span> “' +
    lines['3.16'] +
    '”</div>' +
    '<div class="stack"></div><div class="turn-hint">' +
    hint +
    '</div><div class="negatives" role="group" aria-label="Choose a photograph"></div>'
  if (pressure) panel.querySelector('.pressure')!.replaceWith(pressure)
  const stack = panel.querySelector<HTMLElement>('.stack')!
  const strip = panel.querySelector<HTMLElement>('.negatives')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let turning = false
  let held: number | undefined

  const cards = remaining.map((key, i) => {
    const clue = exhibit(key)!
    const label = key === 'sill' ? 'Partial boot print' : clue.label
    const number = '0' + (prints.indexOf(key) + 1)
    const card = document.createElement('button')
    card.className = 'print'
    card.dataset.photo = key
    card.setAttribute('aria-label', 'Turn over ' + label + '. ' + clue.alt)
    card.innerHTML = `<span class="face">
      <span class="exhibit"><img draggable="false" alt="" src="${clue.image}"></span>
      <span class="legend"><b>SK / 94 &nbsp; ${number}</b>${label}</span>
    </span><span class="reverse">ST KILDA CID</span>`
    stack.append(card)
    const tab = document.createElement('button')
    tab.dataset.pick = key
    tab.dataset.number = String(Number(number))
    tab.setAttribute('aria-label', 'View ' + label)
    tab.innerHTML =
      '<img draggable="false" alt="" src="' +
      clue.image +
      '"><span>' +
      Number(number) +
      '</span>'
    tab.style.gridColumn = String(Number(number))
    strip.append(tab)
    tab.onclick = () => {
      if (!turning && held === undefined) select(i)
    }
    let startX = 0,
      startY = 0,
      moved = false
    const rest = 'rotate(-2deg)'
    card.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0 || turning || held !== undefined)
        return
      held = e.pointerId
      startX = e.clientX
      startY = e.clientY
      moved = false
      card.setPointerCapture(held)
    }
    card.onpointermove = (e) => {
      if (held !== e.pointerId) return
      const x = e.clientX - startX
      moved ||= Math.hypot(x, e.clientY - startY) > 8
      if (!moved || reduced.matches) return
      const drag = Math.max(-1, Math.min(1, x / card.offsetWidth))
      card.style.transform = `translate3d(${drag * 62}%, -2%, 22px) rotateY(${-drag * 72}deg) rotate(${drag * 8 - 2}deg)`
    }
    card.onpointercancel = card.onlostpointercapture = (e) => {
      if (held !== e.pointerId) return
      held = undefined
      moved = true
      card.style.transform = rest
    }
    card.onpointerup = (e) => {
      if (held !== e.pointerId) return
      held = undefined
      const x = e.clientX - startX,
        y = e.clientY - startY
      moved ||= Math.hypot(x, y) > 8
      if (Math.abs(x) > Math.max(0.18 * card.offsetWidth, Math.abs(y)))
        void turn(Math.sign(x))
      else card.style.transform = rest
    }
    card.onclick = (e) => {
      // A completed drag also dispatches click. Keep native keyboard activation.
      if (!moved || e.detail === 0) void turn(1)
    }
    async function turn(side: number) {
      if (turning || held !== undefined || card.inert) return
      turning = true
      if (!reduced.matches) {
        await card
          .animate(
            [
              { transform: card.style.transform },
              {
                transform: `translate3d(${side * 42}%, -5%, 55px) rotateY(${-side * 96}deg) rotate(2deg)`,
                offset: 0.42,
              },
              {
                transform: `translate3d(${side * 79}%, -2%, 30px) rotateY(${-side * 168}deg) rotate(-7deg)`,
                offset: 0.74,
              },
              {
                transform: `translateX(calc(${side * 55}vw + ${side * 60}%)) rotateY(${-side * 180}deg) rotate(-9deg)`,
              },
            ],
            {
              duration: 540,
              easing: 'cubic-bezier(.31,.08,.56,.96)',
              fill: 'forwards',
            },
          )
          .finished.catch(() => {})
      }
      turned(key)
    }
    return { card, tab }
  })
  function select(index: number) {
    let depth = 0
    cards.forEach(({ card, tab }, i) => {
      const top = i === index
      tab.setAttribute('aria-pressed', String(top))
      card.inert = !top
      card.style.zIndex = String(top ? 6 : 5 - depth)
      card.style.transform = top
        ? 'rotate(-2deg)'
        : 'rotate(' + [5, -7, 9, -10][depth++] + 'deg)'
    })
    cards[index].card.focus({ preventScroll: true })
  }
  // Keep the surviving numbers under the same finger after a turn or reload.
  for (const [i, key] of prints.entries()) {
    if (remaining.includes(key)) continue
    const back = document.createElement('span')
    back.className = 'turned'
    back.style.gridColumn = String(i + 1)
    back.setAttribute('aria-hidden', 'true')
    back.textContent = '0' + (i + 1)
    strip.append(back)
  }
  select(0)
}
