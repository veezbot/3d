// VeezBot - veezbot.com
// The point under the pointer on the shown model, for the measure and inspect tools: snapped to the exact center of
// a circular edge (holes, shafts: read off the B-rep by models.mjs) near it, then to a vertex of the triangle under
// the pointer, else the surface point itself.

import * as THREE from 'three'

const SNAP_CIRCLE_PX = 14
const SNAP_VERTEX_PX = 8

/**
 * @param {{ camera: THREE.Camera, canvas: HTMLCanvasElement }} stage
 * @returns {(event: PointerEvent, model: THREE.Object3D | null, circles: { center: THREE.Vector3, radius: number,
 *   mesh: THREE.Mesh }[]) => { point: THREE.Vector3, circle?: object, hit?: THREE.Intersection } | null} point in world
 *   space; circle: the snapped one; hit: the surface under the pointer.
 */
export const createPicker = ({ camera, canvas }) => {
  const raycaster = new THREE.Raycaster()
  return (event, model, circles) => {
    if (!model) return null
    const rect = canvas.getBoundingClientRect()
    const mouse = new THREE.Vector2(event.clientX - rect.left, event.clientY - rect.top)
    const ndc = new THREE.Vector2((mouse.x / rect.width) * 2 - 1, -(mouse.y / rect.height) * 2 + 1)
    const pixels = (p) => {
      const v = p.clone().project(camera)
      return v.z > 1 ? Infinity : mouse.distanceTo(new THREE.Vector2(((v.x + 1) / 2) * rect.width, ((1 - v.y) / 2) * rect.height))
    }
    raycaster.setFromCamera(ndc, camera)
    // The raycaster ignores visibility: hidden ghosts filtered here.
    const hits = raycaster.intersectObject(model, true).filter((h) => h.object.visible)
    const [hit] = hits
    // A circle hidden behind the surface under the pointer (the far end of a hole) is not the one looked at; a
    // see-through body (ghost, x-ray) hides nothing.
    const wall = hits.find((h) => !h.object.material.transparent)
    const seen = (c) => !wall || c.center.distanceTo(camera.position) <= wall.distance + c.radius + 0.01
    let best = null
    for (const circle of circles) {
      if (!circle.mesh.visible) continue
      // Read at rest: where its mesh stands now (a turned joint).
      const center = circle.center.clone().applyMatrix4(circle.mesh.matrixWorld)
      const px = pixels(center)
      if (px <= SNAP_CIRCLE_PX && seen({ ...circle, center }) && (!best || px < best.px)) best = { px, point: center, circle, hit }
    }
    if (best || !hit) return best
    const position = hit.object.geometry.attributes.position
    for (const i of [hit.face.a, hit.face.b, hit.face.c]) {
      const vertex = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(hit.object.matrixWorld)
      const px = pixels(vertex)
      if (px <= SNAP_VERTEX_PX && (!best || px < best.px)) best = { px, point: vertex, hit }
    }
    return best ?? { point: hit.point.clone(), hit }
  }
}
