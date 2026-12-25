import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ease } from './blocking.ts'

type Point = [number, number, number]
type Section = [number, number, number, number] // height, radii, source row
// Seated regulars. The table hides most of the lap but the aisle gives
// Miller a clear profile of both faces. Keep each head free to turn.
export function booth(scene: T.Scene, map: T.Texture) {
  map.flipY = false
  map.colorSpace = T.SRGBColorSpace
  const cloth = new T.MeshLambertMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
  })
  function sitter(man: boolean) {
    const sign = man ? -1 : 1
    const centre = man ? 935 : 335
    const parts: T.BufferGeometry[] = []
    function finish() {
      const mesh = new T.Mesh(mergeGeometries(parts), cloth)
      parts.splice(0).forEach((g) => g.dispose())
      return mesh
    }
    function paint(
      g: T.BufferGeometry,
      sample: (x: number, y: number, z: number) => Point,
    ) {
      const { position: p, uv } = g.attributes,
        colors = []
      for (let i = 0; i < p.count; i++) {
        const [u, v, c] = sample(p.getX(i), p.getY(i), p.getZ(i))
        uv.setXY(i, u / 1254, v / 1254)
        colors.push(c, c, c)
      }
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      parts.push(g)
    }
    function shell(rows: Section[], head: boolean) {
      const n = head ? 40 : 22
      const g = new T.PlaneGeometry(1, 1, n, rows.length - 1)
      const p = g.attributes.position
      for (let j = 0; j < rows.length; j++) {
        const [y, w, d] = rows[rows.length - 1 - j]
        for (let i = 0; i <= n; i++) {
          const a = (i / n - 0.5) * 2 * Math.PI
          const x = w * Math.sin(a),
            f = Math.cos(a)
          const nose =
            head && f > 0
              ? 0.021 *
                Math.exp(-((x / 0.012) ** 2) - ((y + 0.022) / 0.022) ** 2)
              : 0
          p.setXYZ(
            j * (n + 1) + i,
            x,
            y,
            d * f + nose + (head ? 0 : (y - 0.55) * 0.115),
          )
        }
      }
      g.computeVertexNormals()
      paint(g, (x, y, z) => {
        const v = rows.find((r) => Math.abs(r[0] - y) < 0.00001)![3]
        if (!head)
          return [
            centre + x * (man ? 915 : 1010),
            v,
            0.85 - 0.39 * ease((0.76 - y) / 0.2),
          ]
        const back = ease((0.012 - z) / 0.06)
        if (z < 0.005)
          return [centre + x * 570, man ? 42 : 56, 0.83 - 0.43 * back]
        return [
          centre + x * (man ? 1190 : 1130),
          v,
          0.98 - 0.37 * ease((-y - 0.068) / 0.04),
        ]
      })
    }
    function limb(
      a: Point,
      b: Point,
      r: number,
      end: number,
      u: number,
      v: number,
      light = 0.85,
    ) {
      const axis = new T.Vector3(...b).sub(new T.Vector3(...a))
      const g = new T.CylinderGeometry(end, r, axis.length(), 12)
      paint(g, (x, y) => [u + 240 * x, v + 110 * y, light])
      g.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          axis.normalize(),
        ),
      )
      g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    }
    function oval(
      pos: Point,
      scale: Point,
      u: number,
      v: number,
      light = 0.85,
    ) {
      const g = new T.SphereGeometry(1, 12, 9)
      paint(g, (x, y) => [u + 16 * x, v - 23 * y, light])
      g.scale(...scale).translate(...pos)
    }
    shell(
      [
        [-0.111, 0.021, 0.037, 313],
        [-0.099, 0.044, 0.064, 302],
        [-0.076, 0.061, 0.078, 274],
        [-0.048, 0.071, 0.084, 240],
        [-0.024, 0.076, 0.086, 205],
        [0, 0.077, 0.081, man ? 167 : 175],
        [0.015, 0.079, 0.089, 149],
        [0.052, 0.078, 0.084, 102],
        [0.081, 0.068, 0.072, 63],
        [0.105, 0.046, 0.05, 35],
        [0.118, 0.001, 0.001, 22],
      ],
      true,
    )
    for (const side of [-1, 1]) {
      oval(
        [side * 0.077, -0.022, 0.001],
        [0.012, 0.025, 0.014],
        centre - 45,
        228,
      )
      if (!man)
        for (let k = 0; k < 5; k++)
          oval(
            [0.069 * side, 0.043 - k * 0.037, -0.035],
            [0.031, 0.061, 0.066],
            233,
            127 + k * 48,
            0.85,
          )
    }
    oval([0, 0.029, -0.039], [0.091, 0.095, 0.074], centre, 42, 0.74)
    if (!man) oval([0, -0.061, -0.079], [0.102, 0.145, 0.058], 242, 275)
    const face = finish()
    const eye = man ? 1.27 : 1.245
    face.position.set(0, eye, 0.089)
    const span = man ? 0.194 : 0.155
    shell(
      [
        [0.51, span, 0.134, 957],
        [0.66, span * 0.92, 0.137, 838],
        [0.72, span * 0.94, 0.136, 794],
        [0.86, span, 0.142, 650],
        [0.98, span, 0.134, 523],
        [1.072, span * 0.97, 0.105, 445],
        [1.096, span * 0.82, 0.086, 403],
        [1.123, 0.078, 0.084, 362],
        [eye - 0.054, 0.055, 0.052, 307],
      ],
      false,
    )
    const skin = man ? 1185 : 84
    for (const side of [-1, 1]) {
      const shoulder: Point = [span * side, 1.023, 0.051]
      const elbow: Point = [side * (span + 0.051), 0.808, 0.202]
      const wrist: Point = [side * 0.109, 0.794, 0.436]
      oval(shoulder, [0.062, 0.072, 0.074], man ? 702 : skin, 509)
      limb(shoulder, elbow, 0.064, 0.044, skin, 740)
      if (man)
        limb(shoulder, [side * 0.235, 0.873, 0.151], 0.069, 0.076, 692, 625)
      oval(elbow, [0.045, 0.046, 0.047], skin, 762)
      limb(elbow, wrist, 0.043, 0.029, skin, 883)
      oval([wrist[0], 0.794, 0.467], [0.046, 0.026, 0.066], skin, 945)
      const knee: Point = [side * 0.097, 0.51, 0.37]
      const ankle: Point = [side * 0.113, 0.086, 0.33]
      const clothU = man ? 1054 : 276
      limb([side * 0.086, 0.552, 0.007], knee, 0.102, 0.081, clothU, 1088, 0.54)
      oval(knee, [0.081, 0.082, 0.082], clothU, 1088, 0.51)
      limb(knee, ankle, 0.08, 0.054, man ? clothU : skin, 1033, 0.35)
      oval([ankle[0], 0.052, 0.385], [0.063, 0.054, 0.132], centre, 42, 0.43)
    }
    const body = finish()
    body.add(face)
    body.position.set(2 - sign * 0.57, 0, -4.292)
    body.rotation.y = sign * 0.56
    scene.add(body)
    return (time: number, noise: number) => {
      const turn = ease((noise - (man ? 0.42 : 0.14)) / 0.48)
      face.rotation.y =
        sign * (0.76 - 0.97 * turn + 0.04 * Math.sin(1.43 * time + sign))
      face.rotation.x =
        0.11 + 0.063 * Math.sin(2.43 * time + sign) - 0.14 * turn
      body.rotation.x =
        0.045 + 0.009 * Math.sin(1.93 * time + sign) - 0.027 * turn
    }
  }
  const woman = sitter(false),
    man = sitter(true)
  return (time: number, noise: number) => {
    woman(time, noise)
    man(time, noise)
  }
}
