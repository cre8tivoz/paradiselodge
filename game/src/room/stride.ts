import { Vector3, type Object3D } from 'three'
import { facePartner } from '../cid/moretti.ts'
import { clamp, groundY } from './layout.ts'

const pi = Math.PI
const curve = (x: number) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
const street = groundY - 2.55
// The marble run is 17 treads. On level ground the step length doubles.
const stepX = (n: number) =>
  n < 0 ? 9.61 - n * 0.66 : n > 17 ? 4 - (n - 17) * 0.66 : 9.61 - n * 0.33
// Hold the heel near the back of each tread so the toe clears the riser.
const ankleAt = (step: number) =>
  stepX(step + 0.5) + (step >= 0 && step < 17 ? 0.083 : 0)
const floorAt = (n: number) => street + 0.15 * clamp(n, 0, 17)

export function morettiGait(man: Object3D) {
  const bone = (name: string) => man.getObjectByName(name)!
  const hips = bone('hips'),
    chest = bone('chest'),
    head = bone('head')
  const legs = ['l', 'r'].map((tag) => {
    const shoulder = bone('arm_' + tag + '_0')
    return {
      hip: bone('leg_' + tag + '_0'),
      knee: bone('leg_' + tag + '_1'),
      foot: bone('foot_' + tag),
      shoulder,
      bind: shoulder.quaternion.clone(),
      socket: shoulder.position.clone(),
      wrist: bone('hand_' + tag),
      elbow: bone('arm_' + tag + '_1'),
    }
  })
  const inverse = hips.quaternion.clone(),
    offset = new Vector3()
  const contacts = legs.map(() => ({ position: new Vector3(), weight: 0 }))
  function walk(x: number, z: number) {
    const phase =
      x > 9.61
        ? (9.61 - x) / 0.66
        : x < 4
          ? 17 + (4 - x) / 0.66
          : (9.61 - x) / 0.33
    const n = Math.floor(phase),
      t = phase - n,
      a = phase * pi
    const stair = curve(phase + 1) * curve(18 - phase)
    // Transfer weight before lifting the trailing foot. The body rises
    // through push-off and settles as the leading shoe takes the load.
    const load = Math.sin(a + 0.18)
    const sway = (0.023 + 0.011 * stair) * load
    const stride = Math.cos(a - 0.21)
    const drive = t - 0.061 * Math.sin(t * 2 * pi)
    const hipY =
      floorAt(n) +
      (floorAt(n + 1) - floorAt(n)) * drive +
      0.918 +
      0.021 * curve(phase * 2) * curve((17 - phase) * 2) +
      (0.03 - 0.014 * stair) * Math.sin(pi * (t - 0.12)) ** 2
    man.position.set(x, hipY - hips.position.y, z + sway)
    man.rotation.y = pi / 2
    // The model faces local -Z. The pelvis leads the shoulders and the
    // rib cage counter-rotates, with the head held steady over the step.
    const lean = -0.024 - 0.042 * stair,
      roll = 0.046 * load
    const yaw = -(0.102 - 0.035 * stair) * stride
    hips.rotation.set(lean, yaw, roll)
    chest.rotation.set(
      -0.025 - 0.071 * stair + 0.012 * Math.cos(2 * a - 0.48),
      -yaw + 0.069 * Math.cos(a - 0.38),
      -0.74 * roll + 0.016 * Math.sin(a - 0.72),
    )
    head.rotation.set(
      0.028 + 0.061 * stair - 0.009 * Math.cos(2 * a - 0.72),
      -0.058 * Math.cos(a - 0.46),
      -0.02 * load,
    )
    inverse.copy(hips.quaternion).invert()
    for (const [i, leg] of legs.entries()) {
      const supporting = (n + i) % 2 === 0
      const planted = supporting ? n : n - 1
      const u = supporting ? 0 : t
      const lift = Math.sin(u * pi)
      const next = planted + 2
      const up = floorAt(next + 1) - floorAt(planted + 1)
      const climbing = up > 0
      // Lift before advancing over the projecting marble lip. The toe of
      // the fitted boot extends 222 mm forward of the ankle.
      const travel = climbing
        ? curve((u - 0.26) / 0.69)
        : curve((u - 0.08) / 0.89)
      const anchor = ankleAt(planted)
      const ankleX = anchor + (ankleAt(next) - anchor) * travel
      const ankleY =
        floorAt(planted + 1) +
        0.071 +
        (climbing
          ? up * curve(u / (up < 0.2 ? 0.55 : 0.69)) + 0.099 * lift * lift
          : 0.089 * lift * lift)
      // A narrow contact under each sole. Fade it out before the foot
      // leaves its tread and back in as the other boot takes the load.
      const contact = contacts[i]
      const tread = u < 0.5 ? planted : next
      contact.position.set(
        ankleAt(tread) - 0.068,
        floorAt(tread + 1) + 0.004,
        z - leg.hip.position.x,
      )
      contact.weight = 1 - curve(Math.min(u, 1 - u) / 0.23)
      // Solve in the unrotated body frame so the supporting shoe stays
      // fixed even when the hip turns, tilts and shifts side to side.
      offset.copy(leg.hip.position).applyQuaternion(hips.quaternion)
      const side = leg.hip.position.x + sway - offset.x
      const forward = x + offset.z - ankleX,
        down = hipY + offset.y - ankleY
      const vertical = Math.hypot(down, side)
      const thigh = -leg.knee.position.y,
        shin = -leg.foot.position.y
      const length = clamp(
        Math.hypot(vertical, forward),
        0.08,
        thigh + shin - 0.0001,
      )
      const flex = Math.acos(
        clamp(
          (length ** 2 - thigh ** 2 - shin ** 2) / (2 * thigh * shin),
          -1,
          1,
        ),
      )
      const swing =
        Math.atan2(forward, vertical) +
        Math.atan2(shin * Math.sin(flex), thigh + shin * Math.cos(flex))
      const bank = Math.atan2(side, down)
      leg.hip.rotation.set(swing, 0, bank, 'ZXY')
      leg.hip.quaternion.premultiply(inverse)
      leg.knee.rotation.x = -flex
      const toe = climbing
        ? 0.128 * lift * lift
        : (-0.21 * Math.sin(2 * pi * u) - 0.092) * lift * lift
      leg.foot.rotation.set(flex - swing, 0, -bank, 'XYZ')
      leg.foot.rotateX(toe)
      // The contact skeleton has no clavicle. Carry the socket with
      // the shoulder blade, then let the forearm and hand trail the turn.
      // Derive every joint from distance so pausing or reversing is stable.
      const sideSign = i ? 1 : -1
      const arm = a + i * pi
      const swingArm = -Math.cos(arm - 0.23)
      const reach = -Math.cos(arm + 0.09)
      leg.shoulder.position.copy(leg.socket)
      leg.shoulder.position.z -= reach * (0.012 - 0.004 * stair)
      leg.shoulder.position.y +=
        0.005 * Math.sin(arm - 0.4) + 0.003 * reach ** 2
      leg.shoulder.quaternion.copy(leg.bind)
      leg.shoulder.rotateX((0.29 - 0.105 * stair) * swingArm - 0.066)
      leg.shoulder.rotateZ(sideSign * (0.017 + 0.018 * swingArm ** 2))
      leg.shoulder.rotateY(-sideSign * 0.07 * reach)
      leg.elbow.rotation.x = 0.27 + 0.115 * stair - 0.12 * Math.cos(arm - 0.56)
      leg.wrist.rotation.set(
        -0.056 + 0.045 * Math.cos(arm - 0.9),
        -sideSign * 0.058,
        -sideSign * 0.035,
      )
    }
  }
  function stand(x: number, z: number, clock: number) {
    man.position.set(-1.79, 0.009, -0.59)
    man.rotation.y = pi + 0.25
    for (const [i, leg] of legs.entries()) {
      // A relaxed guard at the door. Stagger the elbows and soften the
      // shoulder nearer the frame without changing the planted feet.
      leg.shoulder.position.copy(leg.socket)
      leg.wrist.quaternion.identity()
      leg.hip.quaternion.identity()
      leg.knee.quaternion.identity()
      leg.foot.quaternion.identity()
      leg.shoulder.quaternion.copy(leg.bind)
      leg.shoulder.rotateX(i ? -0.085 : -0.028)
      leg.shoulder.rotateZ(i ? -0.054 : 0.044)
      leg.elbow.rotation.x =
        (i ? 0.34 : 0.19) + 0.014 * Math.sin(clock * 1.9 + i)
    }
    hips.rotation.set(0, 0, 0.015)
    chest.rotation.set(-0.009 + 0.012 * Math.sin(clock * 2.2), -0.025, 0)
    head.rotation.set(
      -0.053 + 0.018 * Math.sin(clock * 1.72),
      0.017 * Math.sin(clock * 1.2),
      0,
    )
    const bearing = Math.atan2(x - man.position.x, z - man.position.z)
    facePartner(chest, head, bearing - man.rotation.y + pi)
  }
  return { walk, stand, contacts }
}
