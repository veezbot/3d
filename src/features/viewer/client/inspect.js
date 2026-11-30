// VeezBot - veezbot.com
// Inspect tool of the viewer: click a point of the model, get one line naming it in the model's own frame (as its
// source code reads, not the view's: models.mjs frame), to paste in a request about it: the body's source file and
// material, the point, the face's normal, the hole or shaft edge near it, the declared dimension near it. Each clicked
// point stays marked, numbered as its line (#1, #2: a request can name them), with the model's axes drawn on it.

import * as THREE from 'three'
import { createPicker } from './pick.js'
import { dispose, fmt, label, marker } from './annotations.js'

const COLOR = 0x8ee6a8
const CLICK_PX = 4 // a pointer moving more between down and up was orbiting the view
const NEAR_CIRCLE = 6 // mm: a hole's edge this close names the hole
const NEAR_DIMENSION = 8 // mm
const AXES_SIZE = 0.06 // the axes drawn on a clicked point, of the model's size

const triple = ([x, y, z]) => `${fmt(x)} ${fmt(y)} ${fmt(z)}`
const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }
const direction = (v) => {
  for (const [name, axis] of Object.entries(AXES)) {
    const dot = v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2]
    if (Math.abs(Math.abs(dot) - 1) < 1e-3) return `${dot > 0 ? '+' : '-'}${name}`
  }
  return `(${v.map((c) => c.toFixed(2)).join(', ')})`
}

// Distance from p to the segment a-b.
const toSegment = (p, a, b) => {
  const ab = b.clone().sub(a)
  const t = ab.lengthSq() ? THREE.MathUtils.clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1) : 0
  return p.distanceTo(a.clone().addScaledVector(ab, t))
}

/**
 * @param {{ scene: THREE.Scene, camera: THREE.Camera, canvas: HTMLCanvasElement }} stage
 * @param {(line: string) => void} onInspect the line of a clicked point
 */
export const createInspect = ({ scene, camera, canvas }, onInspect) => {
  const picker = createPicker({ camera, canvas })
  const marks = new THREE.Group()
  scene.add(marks)

  let model = null
  let circles = []
  let enabled = false
  let down = null

  // A point or direction of a mesh's geometry (the view's frame, joints at rest) -> the model's own frame.
  const ownPoint = (v) => {
    const { shift = [0, 0, 0], upsideDown = false } = model.userData.frame ?? {}
    const [x, y, z] = v.toArray().map((c, i) => c - shift[i])
    return upsideDown ? [x, -y, -z] : [x, y, z]
  }
  const ownDirection = ([x, y, z]) => (model.userData.frame?.upsideDown ? [x, -y, -z] : [x, y, z])

  // A clicked point: a dot, the model's own x (red), y (green), z (blue) from it, its number.
  const mark = (point, number) => {
    const group = new THREE.Group()
    group.position.copy(point)
    const dot = marker(COLOR)
    const axes = new THREE.AxesHelper(1)
    axes.material.depthTest = false
    axes.material.transparent = true
    axes.renderOrder = 999
    const size = AXES_SIZE * new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).length()
    axes.scale.set(...ownDirection([size, size, size]))
    const text = label('datasheet', [-0.3, 1.2])
    text.element.textContent = `#${number}`
    group.add(dot, axes, text)
    marks.add(group)
  }
  const clear = () => marks.children.slice().forEach((m) => { marks.remove(m); dispose(m) })

  const describe = ({ point, circle, hit }) => {
    const mesh = circle?.mesh ?? hit.object
    // In the mesh's frame (a body's own, shared by the bodies built alike), then in the model's at rest (its node's place).
    const local = circle ? circle.center.clone() : point.clone().applyMatrix4(mesh.matrixWorld.clone().invert())
    const rest = mesh.userData.rest ?? new THREE.Matrix4()
    const atRest = local.clone().applyMatrix4(rest)
    const { source, cable, ghost, joints, edit } = mesh.userData
    const what = cable ? `cable "${edit?.name ?? cable}"` : source ?? 'body'
    const traits = [mesh.material.name, ghost && 'held', joints?.length && `moves with ${joints.join(' > ')}`].filter(Boolean)
    const parts = [`${what} (${traits.join(', ')})`, `point ${triple(ownPoint(atRest))}${joints?.length ? ' at rest' : ''}`]
    if (circle) parts.push(`edge Ø${fmt(2 * circle.radius)} center (snapped)`)
    else {
      if (hit?.face) parts.push(`normal ${direction(ownDirection(hit.face.normal.clone().transformDirection(rest).toArray()))}`)
      const near = circles.filter((c) => c.mesh === mesh).map((c) => ({ c, d: c.center.distanceTo(local) - c.radius }))
        .filter(({ d }) => d <= NEAR_CIRCLE).sort((a, b) => a.d - b.d)[0]
      if (near) parts.push(`near edge Ø${fmt(2 * near.c.radius)} at ${triple(ownPoint(near.c.center.clone().applyMatrix4(rest)))}`)
    }
    const dimension = (model.userData.dimensions ?? [])
      .map((d) => ({ d, gap: toSegment(atRest, new THREE.Vector3(...d.from), new THREE.Vector3(...d.to)) }))
      .filter(({ gap }) => gap <= NEAR_DIMENSION).sort((a, b) => a.gap - b.gap)[0]
    if (dimension) parts.push(`near dimension "${dimension.d.name}" (${fmt(dimension.gap)} mm)`)
    return parts.join(' · ')
  }

  const listening = new AbortController()
  const { signal } = listening
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY] }, { signal })
  canvas.addEventListener('pointerup', (e) => {
    const click = down && e.button === 0 && Math.hypot(e.clientX - down[0], e.clientY - down[1]) <= CLICK_PX
    down = null
    if (!enabled || !click) return
    const pick = picker(e, model, circles)
    if (!pick || !(pick.circle || pick.hit)) return
    const number = marks.children.length + 1
    mark(pick.point, number)
    const line = `#${number} · ${describe(pick)}`
    console.log(`[inspect] ${line}`)
    onInspect(line)
  }, { signal })

  return {
    get enabled() { return enabled },
    toggle() {
      enabled = !enabled
      canvas.style.cursor = enabled ? 'crosshair' : ''
      clear()
      return enabled
    },
    setModel(object, list) {
      model = object
      circles = list.map((c) => ({ center: new THREE.Vector3(...c.center), radius: c.radius, mesh: c.mesh }))
      clear()
    },
    dispose() {
      listening.abort()
      clear()
      scene.remove(marks)
    },
  }
}
