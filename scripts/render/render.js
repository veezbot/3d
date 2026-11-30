// VeezBot - veezbot.com
// Page driven by the build (scripts/render.mjs): window.renderModel(glb as base64, size, shown) -> PNG data URL of the model, shown
// with its `with` list (scene.js showModel()); the meshes it references fetched from /models/ (the built GLBs).

import { createStage, disposeModel, fitView, loadModel } from '/scene.js'

const fetchModel = async (id) => {
  const res = await fetch(`/models/${id}.glb`)
  if (!res.ok) throw new Error(`${id}: HTTP ${res.status}`)
  return res.arrayBuffer()
}

const WIDTH = 640
const HEIGHT = 480

const { renderer, scene, camera } = createStage({ transparent: true, capture: true })
document.body.append(renderer.domElement)

window.renderModel = async (base64, { width = WIDTH, height = HEIGHT } = {}, shown = []) => {
  renderer.setSize(width, height)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  const model = await loadModel(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer, { ghosts: false, shown, load: fetchModel })
  scene.add(model)
  fitView(camera, model)
  renderer.render(scene, camera)
  const png = renderer.domElement.toDataURL('image/png')
  scene.remove(model)
  disposeModel(model)
  return png
}
