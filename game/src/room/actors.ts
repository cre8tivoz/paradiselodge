import {
  AnimationMixer,
  CanvasTexture,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Scene,
  type Object3D,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clamp, groundY, type Position } from './layout.ts'
const pi = Math.PI
async function rig(id: string) {
  const response = await fetch('/chapter/' + id + '.bin')
  if (!response.ok || !response.body) throw Error('Missing ' + id)
  const bytes = await new Response(
    response.body.pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer()
  const gltf = await new GLTFLoader().parseAsync(bytes, '')
  gltf.scene.traverse((m) => {
    if (!(m instanceof Mesh) || !(m.material instanceof MeshStandardMaterial))
      return
    const original = m.material
    m.frustumCulled = false
    m.material = new MeshLambertMaterial({
      map: original.map,
      color: original.map ? 0xfffcfa : original.color,
      side: DoubleSide,
      alphaTest: m.name.includes('hair') ? 0.44 : 0,
      emissive: original.emissive,
    })
    if (m.name === 'hair_cards') {
      m.material.transparent = true
      m.material.depthWrite = false
      m.material.alphaTest = 0.025
      m.material.opacity = 0.71
      m.material.color.setHex(0xcfc1b0)
      m.material.forceSinglePass = true
    }
    original.dispose()
  })
  return gltf
}
export function contact(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d')!,
    radial = c.createRadialGradient(32, 32, 2, 32, 32, 32)
  radial.addColorStop(0, 'rgba(18,8,5,.72)')
  radial.addColorStop(1, 'rgba(18,8,5,0)')
  c.fillStyle = radial
  c.fillRect(0, 0, 64, 64)
  return new Mesh(
    new PlaneGeometry(w, h).rotateX(-pi / 2),
    new MeshBasicMaterial({
      map: new CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    }),
  )
}
export async function loadActors(scene: Scene) {
  const [joey, lodge] = await Promise.all([rig('moretti'), rig('rosie-rigged')])
  const man = joey.scene,
    woman = lodge.scene
  const fill = new HemisphereLight(0xfff4e4, 0xd7ad97, 1.84)
  const key = new DirectionalLight(0xffe3c3, 1.62)
  const feet = contact(0.97, 0.59),
    shadow = contact(1.04, 0.79)
  man.visible = woman.visible = feet.visible = shadow.visible = false
  scene.add(man, woman, fill, key, feet, shadow)
  const idle = new AnimationMixer(woman)
  idle.clipAction(lodge.animations[0]).play()
  const head = woman.getObjectByName('mixamorigHead')!
  const spine = woman.getObjectByName('mixamorigSpine2')!
  const collar = woman.getObjectByName('mixamorigNeck')!
  const joints = [spine, collar, head].map((bone) => ({
    bone,
    base: bone.quaternion.clone(),
  }))
  let gaze = 0
  const bone = (id: string) => man.getObjectByName(id)!
  const legs = ['l', 'r'].map((tag) => {
    const shoulder = bone('arm_' + tag + '_0')
    return {
      hip: bone('leg_' + tag + '_0'),
      knee: bone('leg_' + tag + '_1'),
      foot: bone('foot_' + tag),
      shoulder,
      bind: shoulder.quaternion.clone(),
      elbow: bone('arm_' + tag + '_1'),
    }
  })
  const hips = bone('hips'),
    chest = bone('chest'),
    neck = bone('head')
  const axis = new Vector3(1, 0, 0),
    turn = new Quaternion()
  const street = groundY - 2.55
  // Each step has a fixed landing, including the first and last tread.
  const stepX = (n: number) =>
    n < 0 ? 9.61 - n * 0.66 : n > 17 ? 4 - (n - 17) * 0.66 : 9.61 - n * 0.33
  const rise = (x: number) =>
    street + 0.15 * clamp(Math.ceil((9.61 - x) / 0.33), 0, 17)
  // Each foot stays on its tread while the opposite leg swings. Solve the
  // two links of each leg from the ankle up to a shared moving pelvis.
  function stride(x: number, z: number) {
    const stair =
      clamp((10.15 - x) / 0.54, 0, 1) * clamp((x - 3.56) / 0.44, 0, 1)

    const phase =
      x > 9.61
        ? (9.61 - x) / 0.66
        : x < 4
          ? 17 + (4 - x) / 0.66
          : (9.61 - x) / 0.33
    const hipY =
      street +
      clamp((9.61 - x) / 5.61, 0, 1) * 2.55 +
      0.92 -
      0.045 * stair +
      0.027 * Math.sin(pi * (phase - 0.18)) ** 2
    man.position.set(x, hipY - 0.98, z + 0.027 * Math.sin(pi * phase))
    man.rotation.y = pi / 2
    hips.rotation.z = 0.035 * Math.sin(phase * pi)
    chest.rotation.set(0.055 + 0.115 * stair, 0.086 * Math.cos(phase * pi), 0)
    neck.rotation.set(-0.085, 0.035 * Math.cos(phase * pi), 0)
    for (const [i, leg] of legs.entries()) {
      const cycle = (((phase + i) % 2) + 2) % 2,
        u = clamp(cycle - 1, 0, 1),
        ease = u * u * (3 - 2 * u)
      const lift = Math.sin(u * pi)
      const planted = stepX(phase - cycle + 0.5),
        landing = stepX(phase - cycle + 2.5)
      const ankle =
        rise(planted) +
        (rise(landing) - rise(planted)) * ease +
        0.092 +
        (0.115 * stair + 0.088) * lift
      const forward = x - planted + (planted - landing) * ease,
        down = hipY - 0.02 - ankle
      const d = clamp(Math.hypot(down, forward), 0.08, 0.8899)
      const flex =
        pi -
        Math.acos(clamp((0.45 ** 2 + 0.44 ** 2 - d * d) / (0.9 * 0.44), -1, 1))
      const swing =
        Math.atan2(forward, down) +
        Math.acos(clamp((d * d + 0.45 ** 2 - 0.44 ** 2) / (0.9 * d), -1, 1))
      leg.hip.rotation.x = swing
      leg.knee.rotation.x = -flex
      leg.foot.rotation.x =
        flex - swing - (0.21 + 0.095 * Math.cos(u * pi)) * lift
      leg.shoulder.quaternion
        .copy(
          turn.setFromAxisAngle(
            axis,
            -(0.31 - 0.095 * stair) * Math.cos((cycle - 0.12) * pi),
          ),
        )
        .multiply(leg.bind)
      leg.elbow.rotation.x = 0.235 + 0.13 * stair + 0.09 * Math.sin(pi * cycle)
    }
    feet.position.set(x, rise(x) + 0.014, z)
  }
  let clock = 0
  return {
    update(p: Position, met: boolean, dt: number, departing: boolean) {
      clock += dt
      const outdoors = p.level === 'ground' && p.x > 1.94
      const inside = p.level === 'upper' && p.z < 4.95 && p.x < 2.1
      const x =
        p.x -
        1.68 -
        0.52 * clamp((13 - p.x) / 2, 0, 1) * clamp((p.x - 4) / 2, 0, 1)
      man.visible = feet.visible =
        (outdoors && !departing && x > 1.82) || inside
      if (outdoors && man.visible) {
        stride(x, -0.25 + 0.78 * clamp((15.45 - p.x) / 2, 0, 1))
      } else if (inside) {
        man.position.set(-1.79, 0.009, -0.59)
        man.rotation.y = pi + 0.25
        for (const leg of legs) {
          leg.hip.rotation.x = leg.knee.rotation.x = leg.foot.rotation.x = 0
          leg.shoulder.quaternion.copy(leg.bind)
          leg.elbow.rotation.x = 0.19
        }
        hips.rotation.z = 0.015
        chest.rotation.set(0.04 + 0.012 * Math.sin(clock * 2.2), -0.06, 0)
        const turnToPlayer = Math.atan2(p.x + 1.79, p.z + 0.59)
        neck.rotation.set(
          -0.115 + 0.03 * Math.sin(clock * 1.72),
          0.05 * Math.sin(clock * 1.2) +
            0.55 * clamp(turnToPlayer - 0.25, -0.83, 0.83),
          0,
        )
        feet.position.set(-1.79, 0.009, -0.59)
      }
      woman.visible = shadow.visible =
        p.level === 'ground' && p.x < 3.9 && p.x > -4.5
      key.position.set(
        outdoors ? 6 : met ? 3.6 : -3.8,
        outdoors ? 5 : 3.4,
        met && !outdoors ? -3 : 3,
      )
      key.intensity = outdoors ? 1.62 : 2.08
      fill.intensity = outdoors ? 2.05 : 1.39
      if (woman.visible) {
        woman.position.set(
          met ? 0.74 : 0.46,
          groundY + 0.008,
          met ? 4.31 : -2.62,
        )
        woman.rotation.y = met ? pi + 0.37 : 0
        shadow.position.copy(woman.position)
        shadow.position.y += 0.004
        for (const { bone, base } of joints) bone.quaternion.copy(base)
        idle.update(dt)
        for (const { bone, base } of joints) base.copy(bone.quaternion)
        const diff =
          Math.atan2(p.x - woman.position.x, p.z - woman.position.z) -
          woman.rotation.y
        const target = clamp(
          Math.atan2(Math.sin(diff), Math.cos(diff)),
          -1.04,
          1.04,
        )
        gaze += (target - gaze) * (1 - Math.exp(-dt * 6))
        spine.rotateY(0.23 * gaze)
        spine.rotateX(0.024 + 0.015 * Math.sin(clock * 1.81))
        collar.rotateY(0.18 * gaze)
        head.rotateY(0.39 * gaze + 0.022 * Math.sin(2.6 * clock))
        head.rotateX(0.07 + 0.038 * Math.cos(clock * 1.93))
      }
    },
    dispose() {
      idle.stopAllAction()
      for (const root of [man, woman])
        root.traverse((m: Object3D) => {
          if (m instanceof Mesh) {
            m.geometry.dispose()
            m.material.map?.dispose()
            m.material.dispose()
            if ('skeleton' in m)
              (m as import('three').SkinnedMesh).skeleton.dispose()
          }
        })
      feet.material.map?.dispose()
      shadow.material.map?.dispose()
    },
  }
}
