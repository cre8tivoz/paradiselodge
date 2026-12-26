// Keep player preferences separate from temporary changes for dialogue and scene cuts.
const settings = document.querySelector<HTMLDialogElement>('#audio-settings')!
const music = settings.querySelector<HTMLInputElement>('#music-volume')!
const effects = settings.querySelector<HTMLInputElement>('#effects-volume')!
const voices = settings.querySelector<HTMLInputElement>('#voice-volume')!
const mute = settings.querySelector<HTMLInputElement>('#mute-all')!
const key = 'paradise-lodge.audio'
try {
  const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
  if (Number.isFinite(saved?.music)) music.valueAsNumber = saved.music
  else if (localStorage.getItem('paradise-lodge.music') === 'off')
    music.value = '0'
  if (Number.isFinite(saved?.effects)) effects.valueAsNumber = saved.effects
  if (Number.isFinite(saved?.voices)) voices.valueAsNumber = saved.voices
  mute.checked = saved?.muted === true
} catch {
  // Keep the controls usable when storage is unavailable.
}

export const audioButton =
  '<button type="button" data-audio-settings aria-haspopup="dialog" aria-label="Audio"><svg aria-hidden="true"><use href="#speaker"/></svg><span>Audio</span></button>'
document.querySelector('#title')!.insertAdjacentHTML('beforeend', audioButton)
document.addEventListener('click', (e) => {
  if ((e.target as Element).closest('[data-audio-settings]'))
    settings.showModal()
})
// Leave Enter, shortcuts, Escape and the range arrow keys to the native controls.
settings.addEventListener('keydown', (e) => e.stopPropagation())
document
  .querySelector('#title [data-audio-settings]')!
  .addEventListener('keydown', (e) => e.stopPropagation())

function display() {
  for (const input of [music, effects, voices]) {
    settings.querySelector<HTMLOutputElement>(
      'output[for="' + input.id + '"]',
    )!.value = input.value + '%'
  }
}
display()
export function musicLevel() {
  return mute.checked ? 0 : music.valueAsNumber / 100
}
export function voiceLevel() {
  return mute.checked ? 0 : voices.valueAsNumber / 100
}
export function effectsLevel() {
  return mute.checked ? 0 : effects.valueAsNumber / 100
}

let bus: GainNode | undefined
export function effectsOutput(ctx: AudioContext) {
  if (bus?.context !== ctx) {
    bus = ctx.createGain()
    bus.gain.value = effectsLevel()
    bus.connect(ctx.destination)
  }
  return bus
}

export function onMixChange(updateMusic: () => void) {
  settings.addEventListener('input', () => {
    display()
    if (bus && bus.context.state !== 'closed')
      bus.gain.setTargetAtTime(effectsLevel(), bus.context.currentTime, 0.015)
    updateMusic()
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          music: music.valueAsNumber,
          effects: effects.valueAsNumber,
          voices: voices.valueAsNumber,
          muted: mute.checked,
        }),
      )
    } catch {
      // The current session still uses the selected mix.
    }
  })
}
