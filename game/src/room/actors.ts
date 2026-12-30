import { perform, performances } from './performance.ts'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { dressRosie, joinFace } from './rosie.ts'
import { focus, blink, smooth } from '../cid/moretti.ts'
import { tailor, type Role } from '../cid/cast.ts'
import type { BufferGeometry, Texture } from 'three'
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
  TextureLoader,
  type Scene,
  type Object3D,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clamp, eye, groundY, height, type Position } from './layout.ts'
import { morettiGait } from './stride.ts'
const pi = Math.PI
export async function rig(
  id: Exclude<Role, 'checks' | 'singlet'> | 'rosie-rigged',
  extra?: 'checks' | 'singlet',
  atlas?: Texture,
) {
  if (!extra && id !== 'mark') {
    const role = id === 'rosie-rigged' ? 'rosie' : id
    try {
      const response = await fetch('/cast/' + role + '.bin')
      if (!response.ok || !response.body) throw Error('Missing ' + role)
      const bytes = await new Response(
        response.body.pipeThrough(new DecompressionStream('gzip')),
      ).arrayBuffer()
      const gltf = await new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .parseAsync(bytes, '')
      perform(gltf, role)
      return gltf
    } catch (error) {
      console.warn('Using original rig for ' + role, error)
    }
  }
  return originalRig(id, extra, atlas)
}

async function originalRig(
  id: Exclude<Role, 'checks' | 'singlet'> | 'rosie-rigged',
  extra?: 'checks' | 'singlet',
  atlas?: Texture,
) {
  const [response, portrait] = await Promise.all([
    fetch('/chapter/' + id + '.bin'),
    !extra
      ? new TextureLoader()
          .loadAsync(
            '/chapter/' +
              (id === 'moretti'
                ? 'joey'
                : id === 'rosie-rigged'
                  ? 'knit'
                  : id) +
              '.webp',
          )
          .catch(() => undefined)
      : undefined,
  ])
  if (!response.ok || !response.body) throw Error('Missing ' + id)
  const bytes = await new Response(
    response.body.pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer()
  const gltf = await new GLTFLoader().parseAsync(bytes, '')
  if (id === 'rosie-rigged') {
    const meshes = gltf.scene.getObjectsByProperty('isMesh', true) as Mesh<
      BufferGeometry,
      MeshStandardMaterial
    >[]
    const geometry = (name: string) =>
      meshes.find((m) => m.material.name === name)?.geometry
    joinFace(geometry('rosie_face'), geometry('rosie_body'))
  }
  gltf.scene.traverse((m) => {
    if (!(m instanceof Mesh) || !(m.material instanceof MeshStandardMaterial))
      return
    if (id === 'rosie-rigged') m.userData.rosie = true
    const original = m.material
    m.frustumCulled = false
    m.material = new MeshLambertMaterial({
      name: original.name,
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
    if (id === 'rosie-rigged') dressRosie(m, portrait)
    original.dispose()
  })
  if (id !== 'rosie-rigged') tailor(gltf.scene, extra ?? id, atlas, portrait)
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
  // Keep the two officers at the tape on their fitted uniform template.
  const [joey, lodge, template] = await Promise.all([
    rig('moretti'),
    rig('rosie-rigged'),
    originalRig('moretti'),
  ])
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
  const rosie = performances.get(woman)
  const moretti = performances.get(man)
  const head = woman.getObjectByName(rosie ? 'Head' : 'mixamorigHead')!
  const spine = woman.getObjectByName(rosie ? 'Chest' : 'mixamorigSpine2')!
  const collar = woman.getObjectByName(rosie ? 'Neck' : 'mixamorigNeck')!
  const shoulders = rosie
    ? ['LeftShoulder', 'RightShoulder'].map(
        (name) => woman.getObjectByName(name)!,
      )
    : []
  const joints = [spine, collar, head, ...shoulders].map((bone) => ({
    bone,
    base: bone.quaternion.clone(),
  }))
  const lids = woman
    .getObjectsByProperty('isMesh', true)
    .find((m) => m instanceof Mesh && m.material.name === 'rosie_face') as Mesh
  let gaze = 0
  const gait = morettiGait(man)
  const soles = gait.contacts.map(() => {
    const sole = contact(0.35, 0.24)
    sole.visible = false
    scene.add(sole)
    return sole
  })
  const look = focus(man)
  let clock = 0
  return {
    uniform: template.scene,
    speaker(name: string) {
      return (
        (name.split('-')[1] === 'joey' && !!moretti && man.visible) ||
        (name.split('-')[1] === 'rosie' && !!rosie && woman.visible)
      )
    },
    update(
      p: Position,
      met: boolean,
      dt: number,
      departing: boolean,
      animate: boolean,
    ) {
      clock += dt
      if (moretti) moretti.moving = animate
      if (rosie) rosie.moving = animate
      const outdoors = p.level === 'ground' && p.x > 1.94
      const inside = p.level === 'upper' && p.z < 4.95 && p.x < 2.1
      const x =
        p.x -
        1.68 -
        0.52 * clamp((13 - p.x) / 2, 0, 1) * clamp((p.x - 4) / 2, 0, 1)
      feet.visible = inside
      man.visible = (outdoors && !departing && x > 1.82) || inside
      for (const sole of soles) sole.visible = outdoors && man.visible
      if (outdoors && man.visible) {
        gait.walk(x, -0.25 + 0.78 * clamp((15.45 - p.x) / 2, 0, 1))
        if (moretti)
          moretti.look(
            x - 2,
            man.position.y + 1.5,
            man.position.z,
            animate ? blink(clock) : 0,
          )
        for (const [i, sole] of soles.entries()) {
          const foot = gait.contacts[i]
          sole.visible = foot.weight > 0
          sole.position.copy(foot.position)
          sole.material.opacity = foot.weight
        }
      } else if (inside) {
        gait.stand(p.x, p.z, clock)
        look?.(p.x, height(p) + eye, p.z, animate ? blink(clock) : 0)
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
        const target =
          1.04 * Math.sin(diff) * smooth((Math.cos(diff) + 0.82) / 0.81)
        const close = animate ? blink(clock * 0.83) : 0
        gaze += (target - gaze) * (1 - Math.exp(-dt * 6))
        if (rosie) {
          // A small shift over one hip, without moving the shoes.
          const shift = animate ? 0.012 * Math.sin(clock * 1.24) : 0
          // Let the leading shoulder rise a little before the far one
          // follows. Use the authored pose as the base on every update.
          const inhale = animate ? Math.sin(clock * 1.81 - 0.36) : 0
          shoulders[0].rotateZ(0.017 * inhale + 0.029 * Math.max(0, gaze))
          shoulders[1].rotateZ(-0.014 * inhale + 0.029 * Math.min(0, gaze))
          spine.rotateZ(-0.024 + shift)
          head.rotateZ(0.013 - shift * 0.54)
        }
        spine.rotateY(0.23 * gaze)
        spine.rotateX(0.024 + 0.015 * Math.sin(clock * 1.81))
        collar.rotateY(0.18 * gaze)
        head.rotateY(0.39 * gaze + 0.022 * Math.sin(2.6 * clock))
        head.rotateX(-0.016 + 0.023 * Math.cos(clock * 1.93))
        if (rosie) rosie.look(p.x, height(p) + eye, p.z, close)
        else lids.morphTargetInfluences![0] = close
      }
    },
    dispose() {
      idle.stopAllAction()
      for (const root of [man, woman, template.scene])
        root.traverse((m: Object3D) => {
          if (m instanceof Mesh) {
            m.geometry.dispose()
            m.material.map?.dispose()
            m.material.userData.knit?.dispose()
            m.material.dispose()
            if ('skeleton' in m)
              (m as import('three').SkinnedMesh).skeleton.dispose()
          }
        })
      for (const sole of soles) {
        sole.material.map?.dispose()
        sole.geometry.dispose()
        sole.material.dispose()
      }
      feet.material.map?.dispose()
      shadow.material.map?.dispose()
    },
  }
}
