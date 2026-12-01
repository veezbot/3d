// VeezBot - veezbot.com
// The viewer's 3D stage, imperative three.js behind the React page: the shared scene, orbit controls, grid, the shown
// model (x-ray or not), its ghost hardware, its dimensions and the measure tool, their labels in one HTML layer over the canvas.

import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js'
import { createStage, disposeModel, fitView, loadModel } from './scene.js'
import { createDimensions } from './dimensions.js'
import { createMeasure } from './measure.js'

const BACKGROUND = 0x060b14
const XRAY_OPACITY = 0.35

/**
 * @param {HTMLElement} container the element the canvas fills
 * @param {{ onChange?: (state: { wireframe: boolean, grid: boolean, ghosts: boolean, xray: boolean, dimensions: boolean,
 *   dimensionsThrough: boolean, measuring: boolean }) => void }} [options]
 *   onChange: after every toggle
 */
export const createViewer = (container, { onChange = () => {} } = {}) => {
  const { renderer, scene, camera } = createStage()
  renderer.setPixelRatio(window.devicePixelRatio)
  container.prepend(renderer.domElement)
  scene.background = new THREE.Color(BACKGROUND)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true

  const grid = new THREE.GridHelper(200, 200, 0x1d3b55, 0x10243a) // 1 mm cells
  grid.rotation.x = Math.PI / 2
  grid.material.depthWrite = false // else a dimension lying on the floor comes out dotted (z-fighting)
  scene.add(grid)

  const labels = new CSS2DRenderer()
  labels.domElement.className = 'labels'
  container.append(labels.domElement)

  const dimensions = createDimensions({ scene })
  const measure = createMeasure({ scene, camera, canvas: renderer.domElement })

  let model = null
  let wireframe = false
  let ghosts = true
  let xray = false
  const state = () => ({ wireframe, grid: grid.visible, ghosts, xray, dimensions: dimensions.visible,
    dimensionsThrough: dimensions.through, measuring: measure.enabled })

  // X-ray: the model's own bodies see-through, every face drawn (no depth write), its holes and the held hardware
  // seen through the walls. Ghosts keep their own look.
  const applyXray = () => model?.traverse((o) => {
    if (!o.isMesh || o.userData.ghost) return
    Object.assign(o.material, { transparent: xray, opacity: xray ? XRAY_OPACITY : 1, depthWrite: !xray })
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

  renderer.setAnimationLoop(() => {
    controls.update()
    renderer.render(scene, camera)
    labels.render(scene, camera)
  })

  const fit = () => {
    if (model) controls.target.copy(fitView(camera, [model, dimensions.object]))
  }

  return {
    // glb: ArrayBuffer of a model. keepView: a reload after a code change keeps the camera and the measures.
    // Returns the model's size (mm, ghosts left out) for the status line.
    async show(glb, { keepView = false } = {}) {
      const next = await loadModel(glb, { wireframe, ghosts })
      if (model) {
        scene.remove(model)
        disposeModel(model)
      }
      model = next
      scene.add(model)
      applyXray()
      measure.setModel(model, model.userData.circles, { keep: keepView })
      const box = new THREE.Box3()
      model.traverse((o) => { if (o.isMesh && !o.userData.ghost) box.expandByObject(o) })
      dimensions.setModel(model.userData.dimensions ?? [], box)
      if (!keepView) fit()
      return box.getSize(new THREE.Vector3())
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
      for (const o of model?.userData.ghosts ?? []) o.visible = ghosts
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
    toggleMeasure() {
      measure.toggle()
      onChange(state())
    },
    clearMeasures: () => measure.clear(),
    state,
    dispose() {
      observer.disconnect()
      renderer.setAnimationLoop(null)
      controls.dispose()
      if (model) disposeModel(model)
      measure.dispose()
      dimensions.dispose()
      labels.domElement.remove()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
