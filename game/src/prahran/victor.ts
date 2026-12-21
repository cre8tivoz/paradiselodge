import { CatmullRomCurve3, Mesh, Vector3, Quaternion, type Scene } from 'three'
import { contact, rig } from '../room/actors.ts'
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const path = new CatmullRomCurve3(
  [
    [0.34, 1.68],
    [1.98, 1.57],
    [2.54, 0.68],
    [2.52, -5],
    [2.5, -10.35],
    [1.47, -11.99],
    [-1.22, -14.52],
    [-1.48, -17],
    [-1.48, -19.2],
  ].map(([x, z]) => new Vector3(x, 0, z)),
)
const length = path.getLength()
export async function runner(scene: Scene) {
  const actor = (await rig('victor')).scene
  const shadow = contact(1.1, 1.28)
  actor.traverse((obj) => {
    if (obj instanceof Mesh) obj.receiveShadow = true
  })
  scene.add(actor, shadow)
  const bone = (name: string) => actor.getObjectByName(name)!
  const chest = bone('chest'),
    head = bone('head'),
    hips = bone('hips')
  const limbs = ['l', 'r'].map((tag) => {
    const arm = bone('arm_' + tag + '_0')
    return {
      arm,
      bind: arm.quaternion.clone(),
      elbow: bone('arm_' + tag + '_1'),
      leg: bone('leg_' + tag + '_0'),
      knee: bone('leg_' + tag + '_1'),
      foot: bone('foot_' + tag),
    }
  })
  const pitch = new Quaternion(),
    axis = new Vector3(1, 0, 0)
  let run = 0
  function pose(m: number, pace: number, dt: number) {
    const t = clamp(m / length),
      p = path.getPointAt(t),
      dir = path.getTangentAt(t)
    const vault = clamp(1 - ((p.z + 17) / 1.43) ** 2)
    run += (pace - run) * Math.min(dt * 11, 1)
    const a = (m * 2 * Math.PI) / 2.71,
      swing = run * (1 - vault)
    const turn = clamp(m / 0.94)
    const yaw = Math.atan2(-dir.x, -dir.z)
    actor.rotation.y = -Math.PI * (1 - turn) + turn * yaw
    actor.position.set(
      p.x,
      0.012 + 1.02 * vault + (0.029 - 0.045 * Math.cos(2 * a)) * swing,
      p.z,
    )
    // Drop out of view immediately behind the low section, on landing.
    const land = clamp((-p.z - 17.84) / 0.58)
    actor.visible = shadow.visible = p.z > -18.54
    shadow.position.set(p.x, 0.016, p.z)
    shadow.material.opacity = 0.92 - vault * 0.87
    hips.rotation.y = -0.14 * Math.cos(a) * swing
    chest.rotation.set(
      -0.185 * run - 0.49 * vault - 0.84 * land,
      0.27 * Math.cos(a) * swing,
      0.08 * Math.sin(a) * swing,
    )
    head.rotation.set(
      0.105 * run,
      0.19 * (1 - turn) + 0.59 * (1 - run) * turn,
      0,
    )
    limbs.forEach(({ arm, bind, elbow, leg, knee, foot }, i) => {
      const u = a + i * Math.PI
      const flex =
        (0.71 - 0.49 * Math.cos(u) + 0.48 * Math.sin(u)) * swing +
        vault * 1.93 +
        land * 1.65
      leg.rotation.x =
        (0.32 + 0.75 * Math.cos(u)) * swing +
        vault * (i ? 1.12 : 1.77) +
        land * 0.9
      knee.rotation.x = -flex
      foot.rotation.x = 0.52 * flex - 0.3 * leg.rotation.x
      arm.quaternion
        .copy(
          pitch.setFromAxisAngle(
            axis,
            (-0.46 - 0.81 * Math.cos(u - 0.32)) * swing +
              vault * (i ? 0.67 : -0.56),
          ),
        )
        .multiply(bind)
      elbow.rotation.x =
        0.15 + (0.95 - 0.19 * Math.cos(u)) * swing + vault * 0.25
    })
    return p
  }
  return pose
}
