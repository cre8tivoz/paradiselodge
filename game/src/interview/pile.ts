import { exhibit, prints, type Print } from './record.ts'

// Place actual buttons over the desk so the same prints work with or
// without WebGL. Selecting a thumbnail never commits an unseen exhibit.
export function photoPile(
  panel: HTMLElement,
  remaining: Print[],
  turned: (key: Print) => void,
) {
  panel.classList.add('pile')
  panel.innerHTML =
    '<div class="stack"></div><div class="turn-hint">Turn over the top photo</div><div class="negatives" role="group" aria-label="Choose a photograph"></div>'
  const stack = panel.querySelector<HTMLElement>('.stack')!
  const strip = panel.querySelector<HTMLElement>('.negatives')!
  let turning = false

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
    strip.append(tab)
    tab.onclick = () => {
      if (!turning) select(i)
    }
    card.onclick = async () => {
      if (turning || card.inert) return
      turning = true
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await card
          .animate(
            [
              { transform: 'rotate(-2deg)' },
              {
                transform:
                  'translate3d(8%, -4%, 58px) rotateY(-36deg) rotate(3deg)',
                offset: 0.35,
              },
              {
                transform:
                  'translate3d(60%, -5%, 42px) rotateY(-158deg) rotate(-9deg)',
                offset: 0.66,
              },
              {
                transform:
                  'translate3d(calc(55vw + 55%), 6%, 0) rotateY(-180deg) rotate(-10deg)',
              },
            ],
            {
              duration: 650,
              easing: 'cubic-bezier(.32,0,.66,1)',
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
  select(0)
}
