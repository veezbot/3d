// VeezBot - veezbot.com
// The viewer's 3D stage, imperative three.js behind the React page: the shared scene, orbit controls, grid, the shown
// model (x-ray or not), its ghost hardware, its `with` list (options, choices, exploded: scene.js showModel()), its dimensions, the measure, inspect and route tools, their labels in one HTML layer over the canvas;
// its joints turned by hand, its endless ones (wheels) driven; W A S D Q E moving through it while the left button
// is held (fly.js).

import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js'
import { createStage, disposeModel, fitView, inConfig, loadModel, loadShown, showModel, shownOf } from './scene.js'
import { createDimensions } from './dimensions.js'
import { createFly } from './fly.js'
import { createInspect } from './inspect.js'
import { createMeasure } from './measure.js'
import { createRoute } from './route.js'

const BACKGROUND = 0x060b14
const XRAY_OPACITY = 0.35
const DRIVE_SPEED = -180 // degrees per second, endless joints: the wheels roll forward (-x)
const JOINTS_NOTIFY_MS = 100
const PRINTED = 'printed' // lib/materials.js: the printed parts' material
// A printed part's name, its source file's (parts/head-neck.js -> head-neck).
const partName = (source) => source.split('/').pop().replace(/\.js$/, '')
const round = (v) => Math.round(v * 10) / 10

/**
 * @param {HTMLElement} container the element the canvas fills
 * @param {{ onChange?: (state: { wireframe: boolean, grid: boolean, ghosts: boolean, xray: boolean, dimensions: boolean,
 *   dimensionsThrough: boolean, measuring: boolean, inspecting: boolean, routing: boolean, options: string[],
 *   choices: { name: string, values: string[] }[], explodable: boolean, shown: string[], printed: string[],
 *   paints: Record<string, string>, printedColor: string }) => void,
 *   onView?: (view: { position: number[], target: number[] }) => void,
 *   onJoints?: (joints: { list: { name: string, range: [number, number] | null, angle: number }[], driving: boolean }) => void,
 *   onInspect?: (line: string) => void, onRoute?: (state: { picked: { name: string, key: string, file: string,
 *   hand: boolean, corners: number, changed: boolean, reset: boolean } | null, pending: number, saving: boolean,
 *   error: string | null }) => void,
 *   load?: (id: string) => Promise<ArrayBuffer> }} [options]
 *   onChange: after every toggle. onJoints: the shown model's joints and their angles, after a change (while driving,
 *   every JOINTS_NOTIFY_MS). onInspect: the line naming a point clicked with the inspect tool. onRoute: the route
 *   tool's picked wire and changes waiting (route.js), after every change. load: another model's
 *   GLB, for the meshes a model references (scene.js loadModel()).
 */
export const createViewer = (container, { onChange = () => {}, onJoints = () => {}, onInspect = () => {}, onRoute = () => {}, onView = () => {}, load } = {}) => {
  const stage = createStage()
  const { renderer, scene, camera } = stage
  renderer.setPixelRatio(window.devicePixelRatio)
  container.prepend(renderer.domElement)
  scene.background = new THREE.Color(BACKGROUND)

  const controls = new OrbitControls(camera, renderer.domElement)
  // A short glide only: a long one kept the view drifting after the hand stopped.
  controls.enableDamping = true
  controls.dampingFactor = 0.3

  const grid = new THREE.GridHelper(200, 200, 0x1d3b55, 0x10243a) // 1 mm cells
  grid.rotation.x = Math.PI / 2
  grid.material.depthWrite = false // else a dimension lying on the floor comes out dotted (z-fighting)
  scene.add(grid)

  const labels = new CSS2DRenderer()
  labels.domElement.className = 'labels'
  container.append(labels.domElement)

  const dimensions = createDimensions({ scene })
  const measure = createMeasure({ scene, camera, canvas: renderer.domElement })
  const inspect = createInspect({ scene, camera, canvas: renderer.domElement }, onInspect)
  const route = createRoute({ scene, camera, canvas: renderer.domElement, controls }, onRoute)

  let model = null
  let modelSize = 0
  const fly = createFly({ camera, canvas: renderer.domElement, controls }, () => modelSize)
  let wireframe = false
  // Joints of the shown model, their angles by name (kept over a reload after a code change), endless ones driven.
  const angles = new Map()
  let driving = false
  let notified = 0
  const joints = () => model?.userData.joints ?? []
  // A joint that follows another (lib/occ.js joint()) turns with it, no slider of its own.
  // Only the joints of what is shown (its options on, in its configuration).
  const shownJoints = () => {
    if (!model) return []
    const { config, options } = shownOf(model, shown)
    return joints().filter((j) => j.options.every((n) => options.includes(n)) && inConfig(j.when, config))
  }
  const jointsState = () => ({ list: shownJoints().filter((j) => !j.follows).map(({ name, range }) => ({ name, range, angle: angles.get(name) ?? 0 })), driving })
  const notifyJoints = () => onJoints(jointsState())
  // Every joint of that name (one per configuration it is declared in).
  const turn = (joint, angle) => {
    const a = joint.range ? Math.min(Math.max(angle, joint.range[0]), joint.range[1]) : ((((angle + 180) % 360) + 360) % 360) - 180
    angles.set(joint.name, a)
    for (const j of joints()) if (j.name === joint.name) j.set(a)
    for (const f of joints()) if (f.follows === joint.name) turn(f, a)
  }
  let ghosts = true
  let xray = false
  /** @type {string[]} */
  let shown = []
  const state = () => ({ wireframe, grid: grid.visible, ghosts, xray, dimensions: dimensions.visible,
    dimensionsThrough: dimensions.through, measuring: measure.enabled, inspecting: inspect.enabled, routing: route.enabled,
    options: /** @type {string[]} */ (model?.userData.options ?? []),
    choices: /** @type {{ name: string, values: string[] }[]} */ (model?.userData.choices ?? []),
    explodable: Boolean(model?.userData.explode), shown, printed: printedParts(), paints, printedColor: printedColor() })

  // Printed parts in a color picked by hand ('#rrggbb' by part name, `all` for those without their own): each printed
  // mesh its own material (the loader shares one among them), its part's color, else the one for all, else its own.
  /** @type {Record<string, string>} */
  let paints = {}
  const printedMeshes = () => {
    const list = []
    model?.traverse((o) => { if (o.isMesh && !o.userData.ghost && !o.userData.cable && o.material?.name === PRINTED) list.push(o) })
    return list
  }
  const printedParts = () => [...new Set(printedMeshes().filter((o) => o.visible && o.userData.source).map((o) => partName(o.userData.source)))].sort()
  // Their own color (lib/materials.js), '#rrggbb'.
  const printedColor = () => `#${(printedMeshes()[0]?.userData.baseColor ?? new THREE.Color(0xffffff)).getHexString()}`
  const applyPaints = () => {
    for (const o of printedMeshes()) {
      if (!o.userData.ownMaterial) {
        o.material = o.material.clone()
        o.userData.ownMaterial = true
        o.userData.baseColor = o.material.color.clone()
      }
      const paint = (o.userData.source && paints[partName(o.userData.source)]) ?? paints.all
      if (paint) o.material.color.set(paint)
      else o.material.color.copy(o.userData.baseColor)
    }
  }

  // X-ray: the model's own bodies see-through, every face drawn (no depth write), its holes and the held hardware
  // seen through the walls. Ghosts keep their own look. A material's `transparent` is compiled into its shader:
  // needsUpdate, else a model already drawn keeps its opaque shader until the next one is loaded.
  const applyXray = () => model?.traverse((o) => {
    if (!o.isMesh || o.userData.ghost) return
    Object.assign(o.material, { transparent: xray, opacity: xray ? XRAY_OPACITY : 1, depthWrite: !xray, needsUpdate: true })
  })

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container
    renderer.setSize(w, h)
    labels.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()

  let last = performance.now()
  renderer.setAnimationLoop((now) => {
    const dt = (now - last) / 1000
    last = now
    if (driving) {
      for (const j of shownJoints()) if (!j.range) turn(j, (angles.get(j.name) ?? 0) + DRIVE_SPEED * dt)
      if (now - notified > JOINTS_NOTIFY_MS) {
        notified = now
        notifyJoints()
      }
    }
    fly.update(dt)
    if (controls.enabled) controls.update() // flying, the camera looks where fly.js turns it
    model?.userData.stretches.update()
    renderer.render(scene, camera)
    labels.render(scene, camera)
  })

  // The overall size dimensions on what is shown (ghosts and the parts of options off left out), the declared ones
  // lifted with the configuration. -> its size.
  const sized = () => {
    const box = new THREE.Box3()
    model.updateMatrixWorld()
    model.traverse((o) => { if (o.isMesh && o.visible && !o.userData.ghost) box.expandByObject(o) })
    const lift = (p) => [p[0], p[1], p[2] + model.position.z]
    dimensions.setModel((model.userData.dimensions ?? []).map((d) => ({ ...d, from: lift(d.from), to: lift(d.to) })), box)
    const size = box.getSize(new THREE.Vector3())
    modelSize = size.length()
    return size
  }

  const fit = () => {
    if (model) controls.target.copy(fitView(camera, [model, dimensions.object]))
  }

  controls.addEventListener('end', () => onView(handle.view()))

  const handle = {
    // glb: ArrayBuffer of a model. keepView: a reload after a code change keeps the camera and the measures. with: its
    // `with` list (scene.js showModel()). Returns the model's size (mm, ghosts left out) for the status line.
    async show(glb, { keepView = false, with: words = shown } = {}) {
      const next = await loadModel(glb, { wireframe, ghosts, shown: words, load })
      shown = words
      if (model) {
        scene.remove(model)
        disposeModel(model)
      }
      model = next
      scene.add(model)
      if (!keepView) angles.clear()
      for (const j of joints()) turn(j, angles.get(j.name) ?? 0)
      for (const name of [...angles.keys()]) if (!joints().some((j) => j.name === name)) angles.delete(name)
      if (!joints().some((j) => !j.range)) driving = false
      notifyJoints()
      applyPaints()
      applyXray()
      measure.setModel(model, model.userData.circles, { keep: keepView })
      inspect.setModel(model, model.userData.circles)
      const size = sized()
      route.setModel(model)
      if (!keepView) fit()
      onChange(state())
      return size
    },
    // The `with` list: the parts shown (their meshes loaded first), their joints in the list, the overall size what
    // is shown. The camera stays where it is.
    async setShown(words) {
      shown = words
      if (!model) return onChange(state())
      const current = model
      showModel(model, { ghosts, shown })
      await loadShown(model)
      if (model !== current) return
      if (!shownJoints().some((j) => !j.range)) driving = false
      applyPaints()
      applyXray()
      sized()
      route.refresh()
      notifyJoints()
      onChange(state())
    },
    fit,
    toggleWireframe() {
      wireframe = !wireframe
      model?.traverse((o) => { if (o.material) o.material.wireframe = wireframe })
      onChange(state())
    },
    toggleGrid() {
      grid.visible = !grid.visible
      onChange(state())
    },
    toggleGhosts() {
      ghosts = !ghosts
      if (model) {
        showModel(model, { ghosts, shown })
        loadShown(model).then(() => { applyPaints(); applyXray() }, (e) => console.error('[viewer] ghosts', e))
      }
      onChange(state())
    },
    toggleXray() {
      xray = !xray
      applyXray()
      onChange(state())
    },
    toggleDimensions() {
      dimensions.toggle()
      onChange(state())
    },
    toggleDimensionsThrough() {
      dimensions.toggleThrough()
      onChange(state())
    },
    // One clicking tool at a time.
    toggleMeasure() {
      for (const t of [inspect, route]) if (t.enabled) t.toggle()
      measure.toggle()
      onChange(state())
    },
    toggleInspect() {
      for (const t of [measure, route]) if (t.enabled) t.toggle()
      inspect.toggle()
      onChange(state())
    },
    toggleRoute() {
      for (const t of [measure, inspect]) if (t.enabled) t.toggle()
      route.toggle()
      onChange(state())
    },
    resetRoute: () => route.reset(),
    saveRoutes: () => route.save(),
    undoRoute: () => route.undo(),
    redoRoute: () => route.redo(),
    discardRoutes: () => route.discard(),
    clearMeasures: () => measure.clear(),
    // The printed parts' colors ('#rrggbb' by part name, `all`).
    setPaints(next) {
      paints = { ...next }
      applyPaints()
      onChange(state())
    },
    // The display switches to these values (grid, wireframe, ghosts, xray, dimensions, dimensionsThrough).
    setDisplay(flags) {
      const now = state()
      const toggles = { grid: 'toggleGrid', wireframe: 'toggleWireframe', ghosts: 'toggleGhosts', xray: 'toggleXray',
        dimensions: 'toggleDimensions', dimensionsThrough: 'toggleDimensionsThrough' }
      for (const [k, fn] of Object.entries(toggles)) if (k in flags && Boolean(flags[k]) !== now[k]) handle[fn]()
    },
    // The camera: its position and the point it looks at, in the scene (mm, rounded to 0.1).
    view: () => ({ position: camera.position.toArray().map(round), target: controls.target.toArray().map(round) }),
    setView({ position, target }) {
      camera.position.set(...position)
      controls.target.set(...target)
      controls.update()
    },
    // Turns a joint (degrees from rest, kept in its range; an endless one wrapped to ±180).
    setJoint(name, angle) {
      const j = shownJoints().find((x) => x.name === name)
      if (j) turn(j, angle)
      notifyJoints()
    },
    // Every endless joint (the wheels) to one angle.
    setEndless(angle) {
      for (const j of joints()) if (!j.range) turn(j, angle)
      notifyJoints()
    },
    toggleDrive() {
      driving = !driving && shownJoints().some((j) => !j.range)
      notifyJoints()
    },
    resetJoints() {
      driving = false
      for (const j of joints()) turn(j, 0)
      notifyJoints()
    },
    joints: jointsState,
    state,
    // The left button held: W A S D Q E move the camera, not the stage's shortcuts.
    get flying() { return fly.active },
    dispose() {
      observer.disconnect()
      renderer.setAnimationLoop(null)
      fly.dispose()
      controls.dispose()
      if (model) disposeModel(model)
      measure.dispose()
      inspect.dispose()
      route.dispose()
      dimensions.dispose()
      labels.domElement.remove()
      stage.dispose()
      renderer.domElement.remove()
    },
  }
  return handle
}
