import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  WebGLRenderer,
  DirectionalLight,
  HemisphereLight,
  PlaneGeometry,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Section of a moulded, tarnished brass frame. Each ring shares mitred corners.
function moulding() {
  const profile = [
    [0.0, -0.04],
    [0.0, 0.062],
    [0.012, 0.078],
    [0.026, 0.079],
    [0.033, 0.067],
    [0.042, 0.068],
    [0.046, 0.057],
    [0.058, 0.055],
    [0.084, 0.092],
    [0.099, 0.099],
    [0.114, 0.094],
    [0.12, 0.082],
    [0.125, 0.078],
    [0.125, -0.08],
    [0.1, -0.09],
    [0, -0.09],
    [0, -0.04],
  ]
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
  const points: number[] = []
  function corner(i: number, j: number) {
    const [d, z] = profile[i],
      [x, y] = corners[j % 4]
    points.push(x * (1 + d), y * (1 + d), z)
  }
  for (let i = 0; i < profile.length - 1; i++)
    for (let j = 0; j < 4; j++) {
      corner(i, j)
      corner(i + 1, j)
      corner(i + 1, j + 1)
      corner(i, j)
      corner(i + 1, j + 1)
      corner(i, j + 1)
    }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(points, 3))
  geo.computeVertexNormals()
  return geo
}

const vertexShader = `
varying vec3 vP, vNormal, vEye;
varying vec2 vUv;
void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 vP=position; vNormal=normalMatrix*normal; vEye=-p.xyz; vUv=uv;
 gl_Position=projectionMatrix*p;
}`
const common = `
varying vec3 vP, vNormal, vEye;
varying vec2 vUv;
float grain(vec2 pos){
 vec3 p=fract(pos.xyx*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
}
// Reflection of the sash, in view space. No refraction pass or offscreen scene.
float windowLight(vec3 r){
 vec2 pane=(r.xy/max(r.z,.04)-vec2(.72,.18))*vec2(1.65,.95);
 vec2 a=abs(pane);
 vec2 edge=1.-smoothstep(vec2(.90),vec2(1.05),a);
 return edge.x*edge.y*smoothstep(.012,.062,min(a.x,a.y));
}
`
function makeFrame(group: Group, texture: Texture) {
  const brass = new ShaderMaterial({
    vertexShader,
    fragmentShader:
      common +
      `
 void main(){
  vec3 n=normalize(vNormal), r=reflect(-normalize(vEye),n);
  vec2 p=vP.xy+vP.z*.15;
  float spot=noise(p*16.)*.35+noise(p*49.)*.32+noise(p*165.)*.22+grain(floor(p*950.))*.11;
  float patina=smoothstep(.13,.72,spot);
  float metal=.14+.42*max(dot(n,normalize(vec3(.7,.9,.6))),0.)+.24*sin(9.*r.y+2.*r.x+p.y)+.32*windowLight(r)+.23*noise(p*3.);
  float rim=pow(max(0.,dot(r,normalize(vec3(.65,.35,1.)))),14.);
  gl_FragColor=vec4(mix(vec3(.028,.012,.006),vec3(.84,.46,.16),patina)*max(.064,metal)+rim*vec3(.72,.49,.24),1.);
  #include <colorspace_fragment>
 }`,
  })
  group.add(new Mesh(moulding(), brass))
  const print = new Mesh(
    new PlaneGeometry(2.01, 2.01),
    new ShaderMaterial({
      uniforms: { photo: { value: texture } },
      vertexShader,
      fragmentShader:
        common +
        `
  uniform sampler2D photo;
  void main(){
   vec3 r=reflect(-normalize(vEye),normalize(vNormal));
   vec3 col=texture2D(photo,vUv).rgb;
   float inset=smoothstep(0.,.06,1.-max(abs(vP.x),abs(vP.y)));
   float dust=grain(floor(vP.xy*810.));
   col*=vec3(1.,.92,.8)*(.59+.39*inset);
   col+=vec3(1.,.83,.61)*(.009+.027*max(r.y,0.)+.14*windowLight(r)+.08*step(.999,dust));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`,
    }),
  )
  print.position.z = 0.042
  group.add(print)
  const parts: BoxGeometry[] = []
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rot = 0,
  ) {
    parts.push(new BoxGeometry(w, h, d).rotateX(rot).translate(x, y, z))
  }
  box(0, 0, -0.028, 2.08, 2.08, 0.117)
  box(0, -0.43, -0.347, 0.48, 1.21, 0.058, 0.42)
  const back = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  group.add(
    new Mesh(
      back,
      new ShaderMaterial({
        vertexShader,
        fragmentShader:
          common +
          `
 void main(){
  vec2 p=vP.xy;
  float face=1.-smoothstep(.0,.09,max(abs(p.x),abs(p.y))-.94);
  float leg=step(.10,-vP.z);
  float stripe=noise(p*vec2(45.,6.)+noise(p*5.));
  float tooth=noise(p*180.)+.55*grain(floor(p*770.));
  float edge=1.-smoothstep(.015,.052,min(vUv.x,1.-vUv.x));
  float wear=noise(p*9.)*.25+stripe*.20+tooth*.40+.1;
  float shadow=1.-.77*(1.-leg)*(1.-smoothstep(.18,.47,abs(p.x-.07)))*(1.-smoothstep(.06,.25,p.y));
  vec3 base=mix(vec3(.018,.008,.006),vec3(.22,.092,.034),wear*wear);
  float light=.62+.44*max(dot(normalize(vNormal),normalize(vec3(.7,.55,.75))),0.);
  gl_FragColor=vec4(base*light*(.28+.72*face)*shadow+edge*.019,1.);
  #include <colorspace_fragment>
 }`,
      }),
    ),
  )
  parts.length = 0
  box(0, 0.12, -0.132, 0.49, 0.088, 0.093)
  for (const d of [-1, 1]) {
    for (const t of [-0.65, 0.65]) {
      box(d * 0.995, t, -0.101, 0.18, 0.046, 0.025)
      box(t, d * 0.995, -0.101, 0.046, 0.18, 0.025)
    }
  }
  group.add(
    new Mesh(
      mergeGeometries(parts),
      new MeshStandardMaterial({
        color: 0xac8146,
        metalness: 0.35,
        roughness: 0.5,
      }),
    ),
  )
  parts.forEach((p) => p.dispose())
}

export function inspect(view: HTMLElement) {
  const image = view.querySelector('img')
  if (!image) throw new Error('Missing print')
  const surface = document.createElement('canvas')
  const context = surface.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) throw new Error('Use the static photograph')
  const renderer = new WebGLRenderer({
    canvas: surface,
    context,
    alpha: true,
    antialias: true,
  })
  const canvas = renderer.domElement
  canvas.style.touchAction = 'none'
  // Suppress native fling handling after spinning the frame.
  canvas.addEventListener('touchmove', (event) => event.preventDefault(), {
    passive: false,
  })
  canvas.setAttribute('role', 'img')
  canvas.setAttribute(
    'aria-label',
    image.alt + ' Turn the frame with the left and right arrow keys.',
  )
  const scene = new Scene(),
    camera = new PerspectiveCamera(33, 1, 0.1, 20),
    frame = new Group()
  const key = new DirectionalLight(0xffda9c, 3.2)
  key.position.set(3, 3, 2)
  scene.add(frame, key, new HemisphereLight(0xffe2cd, 0x96624a, 1.4))
  const texture = new Texture(image)
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  makeFrame(frame, texture)
  frame.rotation.set(0.075, -0.235, -0.048, 'YXZ')
  let request = 0
  function draw() {
    request = 0
    renderer.render(scene, camera)
    canvas.dataset.draws = String(renderer.info.render.calls)
    canvas.dataset.triangles = String(renderer.info.render.triangles)
  }
  function invalidate() {
    if (!request) request = requestAnimationFrame(draw)
  }
  function resize() {
    const w = view.clientWidth,
      h = view.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    camera.position.z = 4.85 / Math.min(1, w / h)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, 1100 / Math.max(w, h)))
    renderer.setSize(w, h, false)
    invalidate()
  }
  function turn(amount: number) {
    frame.rotation.y += amount
    invalidate()
  }
  let last: { x: number; y: number } | undefined
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    last = { x: e.clientX, y: e.clientY }
  }
  canvas.onpointermove = (e) => {
    if (!last || !canvas.hasPointerCapture(e.pointerId)) return
    frame.rotation.x = Math.min(
      0.55,
      Math.max(-0.55, frame.rotation.x + (e.clientY - last.y) * 0.007),
    )
    turn((e.clientX - last.x) * 0.012)
    last = { x: e.clientX, y: e.clientY }
  }
  canvas.onlostpointercapture = () => {
    last = undefined
  }
  const observer = new ResizeObserver(resize)
  image.hidden = true
  view.append(canvas)
  observer.observe(view)
  resize()
  // The inspector is stationary until input or a resize. Keep the print if WebGL is lost.
  canvas.addEventListener('webglcontextlost', () => {
    if (!canvas.isConnected) return
    image.hidden = false
    canvas.hidden = true
    const tools = document.getElementById('turn')
    if (tools) tools.hidden = true
  })
  return {
    turn,
    dispose() {
      observer.disconnect()
      cancelAnimationFrame(request)
      frame.traverse((m) => {
        if (m instanceof Mesh) {
          m.geometry.dispose()
          m.material.dispose()
        }
      })
      texture.dispose()
      renderer.dispose()
      canvas.remove()
      renderer.forceContextLoss()
    },
  }
}
