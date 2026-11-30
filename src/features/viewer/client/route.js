// VeezBot - veezbot.com
// Route tool of the viewer (dev server only): the corners of the shown wires a model lets route by hand (lib/cables.js
// handRoutes(): their mesh's userData.edit) drawn as handles over the model. Drag a corner to move it, level (its own
// height kept; Shift: up and down only), snapped to 0.05 mm and onto its neighbours' lines; double-click a leg to add
// a corner there, right-click a corner to take it out; Ctrl Z undoes a change, Ctrl Y redoes it (back to the last
// save). The changes wait until saved together (save(): POST /routes,
// scripts/vite-models.mjs; the model, read again with them, reloads) or discarded; a reload meanwhile keeps them.
// A wire's two ends stay where the model puts them (on their pads).
// Points are moved in the wire's source frame (its `axes`: the frame its model's code builds it in), not the view's.

import * as THREE from 'three'

const COLOR = 0xffb347
const PICKED = 0xffffff
const HANDLE_PX = 10
const LEG_PX = 8
const SNAP = 0.05 // mm, in the source frame
const ALIGN = 0.5 // mm: a coordinate this close to a neighbour's takes its value (legs straight along an axis)
const DRAG_PX = 3

const overlay = (object) => {
  object.renderOrder = 1000
  object.material.depthTest = false
  object.material.transparent = true
  return object
}

/**
 * @param {{ scene: THREE.Scene, camera: THREE.Camera, canvas: HTMLCanvasElement, controls: { enabled: boolean } }} stage
 * @param {(state: { picked: { name: string, key: string, file: string, hand: boolean, corners: number, changed: boolean,
 *   reset: boolean } | null, pending: number, saving: boolean, error: string | null }) => void} onRoute the picked wire
 *   and the changes waiting, after every change
 */
export const createRoute = ({ scene, camera, canvas, controls }, onRoute) => {
  const drawn = new THREE.Group()
  scene.add(drawn)
  let model = null
  let enabled = false
  /** @type {{ mesh: THREE.Mesh, edit: any, path: number[][], toWorld: THREE.Matrix4, toSource: THREE.Matrix4 }[]} */
  let wires = []
  let picked = null // { name, key }
  let drag = null
  let saving = false
  let error = null
  // The changes not saved yet, by wire: its path, or null (back to the computed one).
  const pending = new Map()
  const idOf = (w) => `${w.edit.file}|${w.edit.key}|${w.edit.name}`

  const shownNow = (o) => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false
    return true
  }
  const shownWires = () => wires.filter((w) => shownNow(w.mesh))
  const pickedWire = () => picked && wires.find((w) => w.edit.name === picked.name && w.edit.key === picked.key && shownNow(w.mesh))
  const world = (w, p) => new THREE.Vector3(...p).applyMatrix4(w.toWorld)
  const source = (w, v) => v.clone().applyMatrix4(w.toSource).toArray()

  const notify = () => {
    const w = pickedWire()
    onRoute({ picked: w ? { name: w.edit.name, key: w.edit.key, file: w.edit.file, hand: w.edit.hand, corners: w.path.length,
      changed: pending.has(idOf(w)), reset: pending.get(idOf(w)) === null } : null, pending: pending.size, saving, error })
  }
  // Undo and redo: each change's wire, its path and pending state before it (the other stack: after it).
  let undone = []
  let redone = []
  const stateOf = (w) => ({ id: idOf(w), path: w.path, pending: pending.has(idOf(w)) ? pending.get(idOf(w)) : undefined })
  const restore = ({ id, path, pending: value }) => {
    const w = wires.find((x) => idOf(x) === id)
    if (w) {
      w.path = path
      picked = { name: w.edit.name, key: w.edit.key }
    }
    if (value === undefined) pending.delete(id)
    else pending.set(id, value)
    draw()
    notify()
  }
  const step = (from, to) => {
    const last = from.pop()
    if (!last) return
    const w = wires.find((x) => idOf(x) === last.id)
    to.push(w ? stateOf(w) : last)
    restore(last)
  }
  // `before`: the wire's path before the change (a drag moves it as it goes).
  const change = (w, path, before = w.path) => {
    undone.push({ ...stateOf(w), path: before })
    redone = []
    w.path = path
    pending.set(idOf(w), path)
    draw()
    notify()
  }

  // Each wire's frames: its source frame -> its group (`axes`: the source's origin and units there) -> the world.
  const frames = (mesh, edit) => {
    const [o, x, y, z] = edit.axes.map((p) => new THREE.Vector3(...p))
    const axes = new THREE.Matrix4().makeBasis(x.sub(o), y.sub(o), z.sub(o)).setPosition(o)
    mesh.updateWorldMatrix(true, false)
    const toWorld = mesh.matrixWorld.clone().multiply(axes)
    return { toWorld, toSource: toWorld.clone().invert() }
  }

  const draw = () => {
    drawn.children.slice().forEach((c) => {
      drawn.remove(c)
      c.geometry.dispose()
      c.material.dispose()
    })
    if (!enabled) return
    for (const w of shownWires()) {
      const color = w === pickedWire() ? PICKED : COLOR
      const points = w.path.map((p) => world(w, p))
      const geometry = new THREE.BufferGeometry().setFromPoints(points)
      drawn.add(overlay(new THREE.Line(geometry, new THREE.LineBasicMaterial({ color }))))
      drawn.add(overlay(new THREE.Points(geometry.clone(), new THREE.PointsMaterial({ color, size: 8, sizeAttenuation: false }))))
    }
  }

  const screen = (event) => {
    const rect = canvas.getBoundingClientRect()
    return { mouse: new THREE.Vector2(event.clientX - rect.left, event.clientY - rect.top), rect }
  }
  const project = (v, rect) => {
    const p = v.clone().project(camera)
    return p.z > 1 ? null : new THREE.Vector2(((p.x + 1) / 2) * rect.width, ((1 - p.y) / 2) * rect.height)
  }
  const rayAt = (event) => {
    const { mouse, rect } = screen(event)
    const raycaster = new THREE.Raycaster()
    raycaster.setFromCamera(new THREE.Vector2((mouse.x / rect.width) * 2 - 1, -(mouse.y / rect.height) * 2 + 1), camera)
    return raycaster.ray
  }

  // The corner under the pointer (the picked wire's first), or null.
  const cornerAt = (event) => {
    const { mouse, rect } = screen(event)
    let best = null
    const list = shownWires().sort((a, b) => (b === pickedWire()) - (a === pickedWire()))
    for (const w of list) {
      w.path.forEach((p, index) => {
        const at = project(world(w, p), rect)
        const px = at ? at.distanceTo(mouse) : Infinity
        if (px <= HANDLE_PX && (!best || px < best.px - 0.5)) best = { w, index, px }
      })
    }
    return best
  }
  // The leg under the pointer and where along it (0 to 1), or null.
  const legAt = (event) => {
    const { mouse, rect } = screen(event)
    let best = null
    for (const w of shownWires()) {
      for (let k = 1; k < w.path.length; k++) {
        const [a, b] = [project(world(w, w.path[k - 1]), rect), project(world(w, w.path[k]), rect)]
        if (!a || !b) continue
        const ab = b.clone().sub(a)
        const t = THREE.MathUtils.clamp(mouse.clone().sub(a).dot(ab) / (ab.lengthSq() || 1), 0, 1)
        const px = a.clone().addScaledVector(ab, t).distanceTo(mouse)
        if (px <= LEG_PX && (!best || px < best.px)) best = { w, k, t, px }
      }
    }
    return best
  }

  const save = async () => {
    if (!pending.size || saving) return
    const byId = new Map(wires.map((w) => [idOf(w), w.edit]))
    const routes = [...pending].map(([id, path]) => {
      const { file, key, name } = byId.get(id) ?? (([f, k, n]) => ({ file: f, key: k, name: n }))(id.split('|'))
      return { file, key, name, path }
    })
    saving = true
    error = null
    notify()
    try {
      const res = await fetch('/routes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(routes) })
      if (!res.ok) throw new Error(await res.text())
      console.log(`[route] saved ${routes.map((r) => `${r.key} / ${r.name}${r.path ? '' : ' (reset)'}`).join(', ')}`)
      pending.clear()
      undone = []
      redone = []
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
      console.error('[route] not saved', e)
    }
    saving = false
    draw()
    notify()
  }

  // A moved corner: on the grid, then onto a neighbour's line where it is that close.
  const snapped = (w, index, p) => {
    const q = p.map((v) => Math.round(v / SNAP) * SNAP)
    for (const n of [w.path[index - 1], w.path[index + 1]].filter(Boolean)) {
      for (let a = 0; a < 3; a++) if (Math.abs(q[a] - n[a]) < ALIGN) q[a] = n[a]
    }
    return q.map((v) => Math.round(v * 1000) / 1000)
  }

  const listening = new AbortController()
  const { signal } = listening
  canvas.addEventListener('pointerdown', (e) => {
    if (!enabled) return
    const hit = cornerAt(e)
    if (!hit) return
    e.stopImmediatePropagation()
    picked = { name: hit.w.edit.name, key: hit.w.edit.key }
    if (e.button === 2) {
      if (hit.index === 0 || hit.index === hit.w.path.length - 1) return
      change(hit.w, hit.w.path.filter((_, k) => k !== hit.index))
      return
    }
    draw()
    notify()
    if (e.button !== 0 || hit.index === 0 || hit.index === hit.w.path.length - 1) return
    // Level: the horizontal plane through it; Shift: the upright plane through it facing the camera, z only.
    const at = world(hit.w, hit.w.path[hit.index])
    const facing = camera.getWorldDirection(new THREE.Vector3()).setZ(0)
    const normal = e.shiftKey ? (facing.lengthSq() > 1e-6 ? facing.normalize() : new THREE.Vector3(1, 0, 0)) : new THREE.Vector3(0, 0, 1)
    drag = { w: hit.w, index: hit.index, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, at), at, upright: e.shiftKey,
      from: [e.clientX, e.clientY], moved: false, before: hit.w.path }
    controls.enabled = false
    canvas.setPointerCapture(e.pointerId)
  }, { signal, capture: true })
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return
    if (!drag.moved && Math.hypot(e.clientX - drag.from[0], e.clientY - drag.from[1]) < DRAG_PX) return
    const hit = rayAt(e).intersectPlane(drag.plane, new THREE.Vector3())
    if (!hit) return
    if (drag.upright) hit.set(drag.at.x, drag.at.y, hit.z)
    drag.moved = true
    const { w, index } = drag
    w.path = w.path.map((p, k) => (k === index ? snapped(w, index, source(w, hit)) : p))
    draw()
  }, { signal })
  canvas.addEventListener('pointerup', (e) => {
    if (!drag) return
    const { w, moved, before } = drag
    drag = null
    controls.enabled = true
    canvas.releasePointerCapture(e.pointerId)
    if (moved) change(w, w.path, before)
  }, { signal })
  canvas.addEventListener('dblclick', (e) => {
    if (!enabled || cornerAt(e)) return
    const leg = legAt(e)
    if (!leg) return
    const { w, k, t } = leg
    const [a, b] = [w.path[k - 1], w.path[k]]
    const p = snapped(w, k, a.map((v, i) => v + t * (b[i] - v)))
    picked = { name: w.edit.name, key: w.edit.key }
    change(w, [...w.path.slice(0, k), p, ...w.path.slice(k)])
  }, { signal })
  canvas.addEventListener('contextmenu', (e) => { if (enabled) e.preventDefault() }, { signal })

  return {
    get enabled() { return enabled },
    toggle() {
      enabled = !enabled
      draw()
      notify()
      return enabled
    },
    // The shown model (again after a reload: the picked wire kept by name).
    setModel(object) {
      model = object
      wires = []
      model.traverse((o) => {
        if (!o.isMesh || !o.userData.edit) return
        const { toWorld, toSource } = frames(o, o.userData.edit)
        const w = { mesh: o, edit: o.userData.edit, toWorld, toSource }
        w.path = o.userData.edit.corners.map((p) => source(w, new THREE.Vector3(...p).applyMatrix4(o.matrixWorld)))
          .map((p) => p.map((v) => Math.round(v * 1000) / 1000))
        if (pending.get(idOf(w))) w.path = pending.get(idOf(w))
        wires.push(w)
      })
      draw()
      notify()
    },
    // What is shown changed (options, configuration, a joint turned).
    refresh() {
      for (const w of wires) Object.assign(w, frames(w.mesh, w.edit))
      draw()
      notify()
    },
    // The picked wire back to its computed route, once saved.
    reset() {
      const w = pickedWire()
      if (!w?.edit.hand) return
      undone.push(stateOf(w))
      redone = []
      pending.set(idOf(w), null)
      notify()
    },
    undo: () => step(undone, redone),
    redo: () => step(redone, undone),
    save,
    // The changes waiting dropped: every wire as last loaded.
    discard() {
      pending.clear()
      undone = []
      redone = []
      if (model) this.setModel(model)
    },
    get pending() { return pending.size },
    dispose() {
      listening.abort()
      enabled = false
      draw()
      scene.remove(drawn)
    },
  }
}
