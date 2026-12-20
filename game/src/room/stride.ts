import { Quaternion, Vector3, type Object3D, type SkinnedMesh } from 'three'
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
  stepX(step + 0.5) + (step >= 0 && step < 17 ? 0.049 : 0)
const floorAt = (n: number) => street + 0.15 * clamp(n, 0, 17)

// The old rig binds the entire seat of the trousers to the belt. Blend its
// lower edge into each moving thigh and spread the bend through the shirt.
export function fitUniform(mesh: SkinnedMesh) {
  const { position, skinIndex, skinWeight, uv } = mesh.geometry.attributes
  const index = (name: string) =>
    mesh.skeleton.bones.findIndex((b) => b.name === name)
  const pelvis = index('hips'),
    spine = index('chest'),
    left = index('leg_l_0'),
    right = index('leg_r_0')
  if (Math.min(pelvis, spine, left, right) < 0) return
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i),
      x = position.getX(i)
    // The top of each trouser texture includes fingers from the source pose.
    // Sample the cloth below them as the thigh comes out from under the belt.
    if (uv.getY(i) > 0.565 && uv.getY(i) < 0.71 && y > 0.5) {
      uv.setY(i, 0.625 + 0.085 * clamp((0.995 - y) / 0.47, 0, 1))
      continue
    }
    // Only the torso panel of the uniform atlas, clear of the sleeves and boots.
    if (uv.getX(i) >= 0.49 || uv.getY(i) > 0.55 || y > 1.21) continue
    const seam = curve((Math.abs(x) - 0.004) / 0.084)
    const thigh = 0.57 * curve((0.981 - y) / 0.222) * seam
    const chest = curve((y - 0.956) / 0.245)
    skinIndex.setXYZW(i, pelvis, spine, x < 0 ? left : right, 0)
    skinWeight.setXYZW(i, 1 - chest - thigh, chest, thigh, 0)
    // Taper the flat underside into the inseam.
    if (y < 0.84)
      position.setY(i, y + (0.082 - 0.031 * seam) * curve((0.84 - y) / 0.15))
  }
  mesh.geometry.computeVertexNormals()
}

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
      elbow: bone('arm_' + tag + '_1'),
    }
  })
  const axis = new Vector3(1, 0, 0),
    turn = new Quaternion(),
    inverse = new Quaternion(),
    offset = new Vector3()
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
    const load = Math.sin(a + 0.23)
    const sway = (0.028 + 0.016 * stair) * load
    const stride = Math.cos(a - 0.21)
    const drive = t - 0.117 * Math.sin(t * 2 * pi)
    const hipY =
      floorAt(n) +
      (floorAt(n + 1) - floorAt(n)) * drive +
      0.918 +
      0.035 * curve(phase * 2) * curve((17 - phase) * 2) +
      0.033 * Math.sin(pi * (t - 0.07)) ** 2
    man.position.set(x, hipY - hips.position.y, z + sway)
    man.rotation.y = pi / 2
    // The model faces local -Z. The pelvis leads the shoulders and the
    // rib cage counter-rotates, with the head held steady over the step.
    const lean = -0.032 - 0.055 * stair,
      roll = 0.058 * load
    const yaw = -(0.102 - 0.035 * stair) * stride
    hips.rotation.set(lean, yaw, roll)
    chest.rotation.set(
      -0.03 - 0.115 * stair + 0.022 * Math.cos(2 * a - 0.48),
      -yaw + 0.081 * Math.cos(a - 0.38),
      -0.74 * roll + 0.016 * Math.sin(a - 0.72),
    )
    head.rotation.set(
      0.034 + 0.106 * stair,
      -0.058 * Math.cos(a - 0.46),
      -0.02 * load,
    )
    inverse.copy(hips.quaternion).invert()
    for (const [i, leg] of legs.entries()) {
      const supporting = (n + i) % 2 === 0
      const planted = supporting ? n : n - 1
      const u = supporting ? 0 : t
      const lift = Math.sin(u * pi)
      const travel = curve((u - 0.085) / 0.9)
      const next = planted + 2
      const up = floorAt(next + 1) - floorAt(planted + 1)
      const level = up / 0.3
      const anchor = ankleAt(planted)
      const ankleX = anchor + (ankleAt(next) - anchor) * travel
      const ankleY =
        floorAt(planted + 1) +
        0.071 +
        up * curve(u / 0.89) +
        (0.081 + 0.087 * level) * lift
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
      const toe = -0.27 * Math.sin(2 * pi * u) * lift - 0.13 * lift
      leg.foot.rotation.set(flex - swing, 0, -bank, 'XYZ')
      leg.foot.rotateX(toe)
      const arm = a + i * pi - 0.37
      leg.shoulder.quaternion
        .copy(
          turn.setFromAxisAngle(
            axis,
            -(0.34 - 0.075 * stair) * Math.cos(arm) - 0.1,
          ),
        )
        .multiply(leg.bind)
      leg.elbow.rotation.x = 0.32 + 0.13 * stair - 0.135 * Math.cos(arm - 0.36)
    }
  }
  function stand(x: number, z: number, clock: number) {
    man.position.set(-1.79, 0.009, -0.59)
    man.rotation.y = pi + 0.25
    for (const leg of legs) {
      leg.hip.quaternion.identity()
      leg.knee.quaternion.identity()
      leg.foot.quaternion.identity()
      leg.shoulder.quaternion.copy(leg.bind)
      leg.elbow.rotation.x = 0.19
    }
    hips.rotation.set(0, 0, 0.015)
    chest.rotation.set(0.04 + 0.012 * Math.sin(clock * 2.2), -0.06, 0)
    const turnToPlayer = Math.atan2(x + 1.79, z + 0.59)
    head.rotation.set(
      -0.115 + 0.03 * Math.sin(clock * 1.72),
      0.05 * Math.sin(clock * 1.2) +
        0.55 * clamp(turnToPlayer - 0.25, -0.83, 0.83),
      0,
    )
  }
  return { walk, stand }
}
