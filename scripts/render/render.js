// VeezBot - veezbot.com
// Page driven by the build (scripts/render.mjs): window.renderModel(glb as base64) -> PNG data URL of the model.

import { createStage, disposeModel, fitView, loadModel } from '/scene.js'

const WIDTH = 640
const HEIGHT = 480

const { renderer, scene, camera } = createStage({ transparent: true })
renderer.setSize(WIDTH, HEIGHT)
camera.aspect = WIDTH / HEIGHT
document.body.append(renderer.domElement)

window.renderModel = async (base64) => {
  const model = await loadModel(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer, { ghosts: false })
  scene.add(model)
  fitView(camera, model)
  renderer.render(scene, camera)
  const png = renderer.domElement.toDataURL('image/png')
  scene.remove(model)
  disposeModel(model)
  return png
}
