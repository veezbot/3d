// VeezBot - veezbot.com
// The viewer's 3D stage, imperative three.js behind the React page: the shared scene, orbit controls, grid, the shown
// model and the measure tool.

import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createStage, disposeModel, fitView, loadModel } from './scene.js'
import { createMeasure } from './measure.js'

const BACKGROUND = 0x060b14

/**
 * @param {HTMLElement} container the element the canvas fills
 * @param {{ onChange?: (state: { wireframe: boolean, grid: boolean, measuring: boolean }) => void }} [options]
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
  scene.add(grid)

  const measure = createMeasure({ scene, camera, canvas: renderer.domElement, stage: container })

  let model = null
  let wireframe = false
  const state = () => ({ wireframe, grid: grid.visible, measuring: measure.enabled })

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container
    renderer.setSize(w, h)
    measure.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()

  renderer.setAnimationLoop(() => {
    controls.update()
    renderer.render(scene, camera)
    measure.render()
  })

  const fit = () => {
    if (model) controls.target.copy(fitView(camera, model))
  }

  return {
    // glb: ArrayBuffer of a model. keepView: a reload after a code change keeps the camera and the measures.
    // Returns the model's size (mm) for the status line.
    async show(glb, { keepView = false } = {}) {
      const next = await loadModel(glb, { wireframe })
      if (model) {
        scene.remove(model)
        disposeModel(model)
      }
      model = next
      scene.add(model)
      measure.setModel(model, model.userData.circles, { keep: keepView })
      if (!keepView) fit()
      return new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3())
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
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
