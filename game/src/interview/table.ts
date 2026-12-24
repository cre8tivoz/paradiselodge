import * as T from 'three'

// The surrounding desk is photographed from Miller's fixed seat. Only the
// moving print and its soft contact shadow need a WebGL pass.
export function evidenceTable(stage: HTMLElement, lost: () => void) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) return
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(40, 1, 0.01, 8)
  const light = new T.DirectionalLight(0xffe5c1, 1.35)
  light.position.set(0.36, 0.65, 1)
  scene.add(light, new T.HemisphereLight(0xfff8eb, 0xffeed9, 2.1))

  // Keep the two original landscape exhibits at full aspect. Leave a
  // slightly wider bottom border, like the five loose prints.
  const sheet = document.createElement('canvas')
  sheet.width = 1216
  sheet.height = 728
  const pen = sheet.getContext('2d')!
  const surface = new T.CanvasTexture(sheet)
  surface.colorSpace = T.SRGBColorSpace
  surface.anisotropy = 4
  const geometry = new T.PlaneGeometry(1, 1, 32, 4)
  const paper = new T.Mesh(
    geometry,
    new T.MeshPhongMaterial({
      map: surface,
      specular: 0x544437,
      shininess: 32,
    }),
  )
  const blur = document.createElement('canvas')
  blur.width = 608
  blur.height = 364
  const ink = blur.getContext('2d')!
  ink.shadowColor = '#160900'
  ink.shadowBlur = 9
  ink.fillRect(20, 12, 568, 340)
  const mask = new T.CanvasTexture(blur)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: mask,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
  )
  const print = new T.Group()
  print.add(paper, shadow)
  scene.add(print)

  let frame = 0,
    active = false,
    progress = 1
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function draw(t: number) {
    progress = t
    const glide = (1 - t) ** 3
    const lift = Math.sin(t * Math.PI)
    // A shallow curl across the leading edge relaxes as the print lands.
    const vertices = geometry.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i)
      vertices.setZ(i, 0.002 + x * x * (0.016 + lift * 0.09))
    }
    geometry.computeVertexNormals()
    vertices.needsUpdate = true
    print.rotation.z = 0.058 - glide * 0.17
    print.position.x = -0.07 * glide
    print.position.y = (camera.aspect < 1 ? -0.02 : 0.066) - glide * 0.35
    paper.position.z = 0.013 * lift
    shadow.position.set(-0.005 - 0.012 * lift, -0.008 - 0.017 * lift, 0)
    renderer.render(scene, camera)
  }
  function resize() {
    if (!active) return
    const a = (camera.aspect = innerWidth / innerHeight)
    // One world unit fills the vertical field of view at the desk.
    camera.position.z = 0.5 / Math.tan(T.MathUtils.degToRad(camera.fov / 2))
    camera.updateProjectionMatrix()
    const width = Math.min(0.86 * a, innerHeight < 530 ? 0.78 : 0.9)
    print.scale.set(width, (width * sheet.height) / sheet.width, width)
    shadow.scale.setScalar(608 / 568)
    renderer.setDrawingBufferSize(
      innerWidth,
      innerHeight,
      Math.min(
        devicePixelRatio,
        1.7,
        Math.sqrt(1200000 / (innerWidth * innerHeight)),
      ),
    )
    draw(progress)
  }
  function hide() {
    cancelAnimationFrame(frame)
    active = false
    canvas.hidden = true
  }
  function show(photo: HTMLImageElement) {
    hide()
    canvas.setAttribute('aria-label', photo.alt)
    pen.fillStyle = '#fffaec'
    pen.fillRect(0, 0, sheet.width, sheet.height)
    pen.drawImage(photo, 32, 32, 1152, 648)
    surface.needsUpdate = true
    active = true
    canvas.hidden = false
    progress = reduced.matches ? 1 : 0
    resize()
    if (progress === 1) return
    const start = performance.now()
    function animate(time: number) {
      draw(T.MathUtils.clamp((time - start) / 480, 0, 1))
      if (progress < 1) frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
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
  return { show, hide }
}
