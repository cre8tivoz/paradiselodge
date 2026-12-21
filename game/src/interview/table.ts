import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { exhibit, type Topic } from './record.ts'

// Seated POV. Keep the photograph readable as the table recedes, including
// on narrow screens. Only render while an exhibit moves or the viewport changes.
export async function evidenceTable(stage: HTMLElement, lost: () => void) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
  if (!context) return
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true })
  const s = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.01, 8)
  const loader = new T.TextureLoader()
  const wood = await loader.loadAsync('/room/timber-dark.jpg')
  wood.colorSpace = T.SRGBColorSpace
  wood.wrapS = wood.wrapT = T.RepeatWrapping
  wood.repeat.set(3, 3)
  wood.anisotropy = 4
  const key = new T.DirectionalLight(0xffd59b, 3.4)
  key.position.set(1.4, 2, -0.75)
  key.castShadow = true
  Object.assign(key.shadow.camera, {
    near: 0.1,
    far: 5,
    left: -0.68,
    right: 0.68,
    bottom: -0.58,
    top: 0.58,
  })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.001
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  s.add(key, new T.HemisphereLight(0xfff9ef, 0x9a8172, 1.57))
  function box(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    r = 0,
    map?: T.Texture,
  ) {
    const m = new T.Mesh(
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({
        color: c,
        map: map ?? null,
        roughness: 0.78,
      }),
    )
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  box(s, 0, -0.033, 0, 3, 0.066, 2, 0xffebcd, 0, wood)
  // Slatted light falls across the tape machine, file and table.
  for (let i = 0; i < 10; i++) {
    const slat = box(s, 0.18, 0.79, -0.49 + i * 0.052, 2, 0.01, 0.014, 0)
    slat.rotation.y = 0.32
    slat.material.colorWrite = false
  }
  const folder = new T.Group()
  folder.position.set(0.32, 0, -0.07)
  folder.rotation.y = -0.21
  s.add(folder)
  box(folder, 0, 0.009, 0, 0.265, 0.018, 0.343, 0xceae73, 0.003)
  box(folder, 0, 0.015, 0, 0.25, 0.012, 0.335, 0xfff4d6)
  box(folder, 0, 0.022, 0, 0.267, 0.002, 0.343, 0xceab6b)
  box(folder, -0.078, 0.022, -0.178, 0.1, 0.002, 0.022, 0xcba76d)
  const stamp = document.createElement('canvas')
  stamp.width = 512
  stamp.height = 256
  const pen = stamp.getContext('2d')!
  pen.fillStyle = '#d1b07a'
  pen.fillRect(0, 0, 512, 256)
  pen.strokeStyle = pen.fillStyle = '#473529'
  pen.lineWidth = 4
  pen.strokeRect(12, 10, 488, 232)
  pen.font = 'bold 36px monospace'
  pen.fillText('ST KILDA   /   CID', 44, 65)
  pen.font = '32px monospace'
  pen.fillText('BECKHAM, C.', 44, 139)
  pen.fillText('26 FEB 1994', 44, 202)
  const label = new T.CanvasTexture(stamp)
  label.colorSpace = T.SRGBColorSpace
  box(folder, -0.014, 0.024, -0.095, 0.184, 0.001, 0.092, 0xffffff, 0, label)
  const rec = new T.Group()
  rec.position.set(-0.289, 0, -0.133)
  rec.rotation.y = 0.14
  s.add(rec)
  const black = 0x201d1a,
    ivory = 0xe1d9c2
  box(rec, 0, 0.024, 0, 0.193, 0.048, 0.287, black, 0.006)
  box(rec, 0, 0.047, 0.007, 0.186, 0.008, 0.263, 0x605952, 0.003)
  for (let i = 0; i < 14; i++)
    box(rec, 0, 0.052, -0.117 + 0.005 * i, 0.156, 0.002, 0.0026, black)
  box(rec, 0, 0.052, 0.005, 0.145, 0.004, 0.095, black)
  box(rec, 0, 0.055, 0.005, 0.114, 0.003, 0.073, ivory)
  box(rec, 0, 0.057, 0.005, 0.09, 0.002, 0.022, black)
  for (let i = 0; i < 6; i++)
    box(
      rec,
      (i - 2.5) * 0.026,
      0.059,
      0.104,
      0.024,
      0.019,
      0.05,
      i === 0 ? 0xab2a14 : 0x292522,
      0.002,
    )
  for (const x of [-0.026, 0.026]) {
    const spool = new T.Mesh(
      new T.CylinderGeometry(0.008, 0.008, 0.006, 20),
      new T.MeshStandardMaterial({ color: ivory }),
    )
    spool.position.set(x, 0.058, 0.005)
    rec.add(spool)
    box(rec, x, 0.062, 0.005, 0.009, 0.002, 0.003, black)
  }
  box(
    rec,
    0.075,
    0.054,
    -0.033,
    0.005,
    0.004,
    0.005,
    0xff4433,
  ).material.emissive.setHex(0xff3111)
  const biro = new T.Group()
  biro.position.set(0.202, 0.03, 0.095)
  biro.rotation.y = -0.43
  s.add(biro)
  box(biro, 0, 0.004, 0, 0.009, 0.009, 0.157, 0x152335, 0.004)
  box(biro, 0, 0.004, -0.034, 0.01, 0.01, 0.007, 0xc59e70)
  box(biro, 0, 0.01, -0.057, 0.003, 0.002, 0.04, 0xd8bb81)
  const image = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial())
  image.rotation.x = -Math.PI / 2
  const print = new T.Group()
  const paper = box(print, 0, 0, 0, 1, 0.003, 1, 0xfff8e6, 0.001)
  image.position.y = 0.002
  print.add(image)
  s.add(print)
  const maps = new Map<string, T.Texture>()
  let frame = 0,
    sequence = 0,
    width = 0.29,
    height = 0.18,
    active = false
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function draw(t: number) {
    print.position.set(-0.016 * (1 - t), 0.012 + t * 0.017, 0.046 - t * 0.092)
    print.rotation.set(0.08 * t, -0.14 + t * 0.19, 0)
    renderer.render(s, camera)
  }
  function resize() {
    const a = innerWidth / innerHeight
    camera.aspect = a
    const view = Math.max(0.45, (width * 1.2) / a, height * 2.17)
    camera.position.set(0, view * 1.31, view * 0.406)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    renderer.setDrawingBufferSize(
      innerWidth,
      innerHeight,
      Math.min(
        devicePixelRatio,
        1.7,
        Math.sqrt(1200000 / (innerWidth * innerHeight)),
      ),
    )
    if (active) draw(1)
  }
  function hide() {
    sequence++
    cancelAnimationFrame(frame)
    active = false
    canvas.hidden = true
  }
  function desk() {
    hide()
    canvas.setAttribute('aria-label', 'Interview table and tape recorder')
    print.visible = false
    width = 0.29
    height = 0.18
    active = true
    canvas.hidden = false
    resize()
  }
  async function show(topic: Topic) {
    print.visible = true
    const { image: src, alt } = exhibit(topic)!
    canvas.setAttribute('aria-label', alt)
    const version = ++sequence
    const map = maps.get(src) ?? (await loader.loadAsync(src))
    if (version !== sequence) return
    maps.set(src, map)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    width = 0.287
    height = (width * map.image.height) / map.image.width
    paper.scale.set(width + 0.021, 1, height + 0.021)
    image.scale.set(width, height, 1)
    image.material.map = map
    image.material.needsUpdate = true
    resize()
    active = true
    canvas.hidden = false
    cancelAnimationFrame(frame)
    const start = performance.now()
    function animate(time: number) {
      const t = reduced.matches
        ? 1
        : Math.min(1, Math.max(0, time - start) / 410)
      draw(1 - (1 - t) ** 3)
      if (t < 1) frame = requestAnimationFrame(animate)
    }
    animate(start)
  }
  window.addEventListener('resize', resize)
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      hide()
      window.removeEventListener('resize', resize)
      renderer.dispose()
      canvas.remove()
      lost()
    },
    { once: true },
  )
  canvas.hidden = true
  canvas.id = 'evidence-table'
  canvas.setAttribute('role', 'img')
  stage.prepend(canvas)
  return { show, hide, desk }
}
