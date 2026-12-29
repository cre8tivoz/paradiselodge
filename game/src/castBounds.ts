import { Box3, Matrix4, type Scene, SkinnedMesh, Sphere, Vector3 } from 'three'

// A bind-pose sphere can clip a moving hand or a head during the vault.
// Enclose the vertices influenced by each joint once, in bind coordinates.
// The weighted skin position stays inside the union's enclosing box.
function poseBounds(mesh: SkinnedMesh) {
  const { geometry, skeleton } = mesh
  const { position, skinIndex, skinWeight } = geometry.attributes
  const targets = geometry.morphAttributes.position ?? []
  if (targets.length && !geometry.morphTargetsRelative) return

  const boxes = skeleton.bones.map(() => new Box3())
  const point = new Vector3()
  const extent = new Vector3()
  const vertex = new Box3()
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i)
    vertex.set(point, point)
    // Bound simultaneous blinks, speech and gaze, including negative deltas.
    if (targets.length) {
      extent.set(0, 0, 0)
      for (const target of targets) {
        extent.x += Math.abs(target.getX(i))
        extent.y += Math.abs(target.getY(i))
        extent.z += Math.abs(target.getZ(i))
      }
      vertex.expandByVector(extent)
    }
    for (let j = 0; j < 4; j++) {
      if (skinWeight.getComponent(i, j) > 0)
        boxes[skinIndex.getComponent(i, j)].union(vertex)
    }
  }
  const parts = boxes.flatMap((box, i) => {
    if (box.isEmpty()) return []
    const bind = new Matrix4().multiplyMatrices(
      skeleton.boneInverses[i],
      mesh.bindMatrix,
    )
    return [{ box, bone: skeleton.bones[i], bind }]
  })
  const matrix = new Matrix4()
  const bounds = new Box3()
  const sphere = new Sphere()
  mesh.boundingSphere = sphere
  return () => {
    bounds.makeEmpty()
    for (const { bone, bind, box } of parts) {
      matrix
        .multiplyMatrices(mesh.bindMatrixInverse, bone.matrixWorld)
        .multiply(bind)
      bounds.union(vertex.copy(box).applyMatrix4(matrix))
    }
    bounds.getBoundingSphere(sphere)
    // Leave a margin for weight rounding and bypass exaggerated morphs.
    sphere.radius += 0.01
    mesh.frustumCulled = !mesh.morphTargetInfluences?.some(
      (w) => Math.abs(w) > 1,
    )
  }
}

// Three updates bone matrices before this hook and tests visibility afterwards.
// Use the same bounds for the main camera and the independent shadow frustum.
export function cullCast(scene: Scene) {
  const update: (() => void)[] = []
  scene.traverse((mesh) => {
    if (!(mesh instanceof SkinnedMesh) || mesh.frustumCulled) return
    const refresh = poseBounds(mesh)
    if (refresh) update.push(refresh)
  })
  scene.onBeforeRender = () => {
    for (const refresh of update) refresh()
  }
}
