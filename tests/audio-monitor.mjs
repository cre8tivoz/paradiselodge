// Tap the destination gains without replacing playback or changing its speed.
// The audio rendering thread sees signal even when a WebGL frame stalls JS.
export function monitor() {
  const now = () => Math.round(performance.now())
  const log = (event, data = {}) =>
    console.log('trace ' + JSON.stringify({ at: now(), event, ...data }))
  const ids = new WeakMap()
  window.finished = []
  window.starts = []
  window.output = {}
  const arrayBuffer = Response.prototype.arrayBuffer
  Response.prototype.arrayBuffer = async function () {
    const bytes = await arrayBuffer.call(this)
    if (this.url.endsWith('.mp3')) {
      const id = this.url.split('/').pop().slice(0, -4)
      ids.set(bytes, id)
      log('fetch', {
        id,
        bytes: bytes.byteLength,
        status: this.status,
        type: this.headers.get('content-type'),
      })
    }
    return bytes
  }
  const decode = AudioContext.prototype.decodeAudioData
  AudioContext.prototype.decodeAudioData = async function (bytes, ...args) {
    const buffer = await decode.call(this, bytes, ...args)
    const id = ids.get(bytes)
    ids.set(buffer, id)
    log('decoded', { id, duration: buffer.duration })
    return buffer
  }
  const code = URL.createObjectURL(
    new Blob(
      [
        `
    registerProcessor('meter',class extends AudioWorkletProcessor {
      process(inputs){
        if(this.sent)return false
        const data=inputs[0][0]
        if(data && data.some(x=>Math.abs(x)>0.00001)){
          this.sent=true
          this.port.postMessage({time:currentTime,peak:Math.max(...data.map(Math.abs))})
          return false
        }
        return true
      }
    })`,
      ],
      { type: 'application/javascript' },
    ),
  )
  const modules = new WeakMap()
  window.AudioContext = class extends AudioContext {
    constructor(...args) {
      super(...args)
      modules.set(this, this.audioWorklet.addModule(code))
    }
  }
  const links = new WeakMap()
  const connect = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (to, ...args) {
    links.set(this, to)
    return connect.call(this, to, ...args)
  }
  const start = AudioBufferSourceNode.prototype.start
  let previousEnd = 0
  AudioBufferSourceNode.prototype.start = function (...args) {
    const id = ids.get(this.buffer)
    if (!id) return start.apply(this, args)
    const voice = /^(?:[234E]\.|[0-9]{2}-)/.test(id)
    const ctx = this.context
    const gain = links.get(this)
    const bus = links.get(gain)
    const output = bus instanceof GainNode ? bus : gain
    const at = now()
    const clock = ctx.currentTime
    const caption = () =>
      Array.from(
        document.querySelectorAll(
          '#modal,#lane-radio,#pub-cue,#exchange,.parting-line',
        ),
      )
        .filter((n) => n.checkVisibility({ visibilityProperty: true }))
        .map((n) => n.innerText)
        .join(' ')
    const actions = Array.from(document.querySelectorAll('button:enabled'))
      .filter(
        (n) =>
          n.checkVisibility({ visibilityProperty: true }) &&
          !n.closest('[inert]'),
      )
      .map((n) => n.dataset.action || n.innerText)
    log('start', {
      id,
      announcement: document.querySelector('.spoken-status')?.textContent,
      state: ctx.state,
      clock,
      rate: this.playbackRate.value,
      overlap: voice && clock < previousEnd - 0.003,
      caption: caption(),
      actions,
      save: JSON.parse(localStorage.getItem('paradise-lodge.v2.save')),
    })
    if (voice) previousEnd = clock + this.buffer.duration
    window.starts.push(id)
    modules.get(ctx).then(() => {
      const meter = new AudioWorkletNode(ctx, 'meter', { numberOfOutputs: 0 })
      connect.call(output, meter)
      meter.port.onmessage = ({ data }) => {
        const ms = Math.round((data.time - clock) * 1000)
        log('signal', { id, ms, peak: data.peak, at: at + ms })
        window.output[id] = ms
        window.signalAt ??= at + ms
        try {
          output.disconnect(meter)
        } catch {}
      }
    })
    this.addEventListener('ended', () => {
      log('end', {
        id,
        progress: ctx.currentTime - clock,
        duration: this.buffer.duration,
      })
      window.finished.push(id)
    })
    return start.apply(this, args)
  }
  const stop = AudioBufferSourceNode.prototype.stop
  AudioBufferSourceNode.prototype.stop = function (...args) {
    log('stop', { id: ids.get(this.buffer) })
    return stop.apply(this, args)
  }
  for (const type of ['click', 'keydown'])
    document.addEventListener(
      type,
      (e) => {
        if (e.target.closest('#enter')) window.entered = now()
        log('input', {
          key: e.key || e.target.closest('button')?.dataset.action,
        })
      },
      true,
    )
  document.addEventListener('DOMContentLoaded', () => {
    const times = []
    new MutationObserver(() => {
      const canvas = document.querySelector('#walk')
      if (canvas && canvas.dataset.moving === 'true') times.push(now())
      else if (times.length > 4) {
        const frames = times
          .slice(1)
          .map((t, i) => t - times[i])
          .sort((a, b) => a - b)
        log('walk', {
          frames: frames.length,
          median: frames[Math.floor(frames.length / 2)],
          p95: frames[Math.floor(frames.length * 0.95)],
        })
        times.length = 0
      }
    }).observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-position'],
    })
    new MutationObserver(() => {
      if (
        document.querySelector('#title').hidden &&
        !document.querySelector('#game').inert
      )
        log('playable', {
          transfer: performance
            .getEntriesByType('resource')
            .reduce((sum, r) => sum + r.transferSize, 0),
        })
    }).observe(document.querySelector('#title'), {
      attributes: true,
      attributeFilter: ['hidden'],
    })
  })
}
