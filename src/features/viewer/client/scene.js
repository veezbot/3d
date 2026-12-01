// VeezBot - veezbot.com
// The three.js scene shared by the viewer and the PNG renders of the build (scripts/render/), so both look the same.
// Plain JS, no bundler needed: the render page loads it through an import map.

import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

const CREASE_ANGLE = (35 * Math.PI) / 180 // smooth curves, sharp edges
const VIEW_DIR = new THREE.Vector3(1, -1.4, 1.1).normalize() // from the object towards the eye: front-right, above

// The models are Z-up.
THREE.Object3D.DEFAULT_UP.set(0, 0, 1)

// transparent: no background and a readable drawing buffer, for toDataURL.
export const createStage = ({ transparent = false } = {}) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: transparent, preserveDrawingBuffer: transparent })
  // Neutral keeps the hue and saturation of lib/materials.js colors; ACES washed the printed blue out to pastel.
  renderer.toneMapping = THREE.NeutralToneMapping
  if (transparent) renderer.setClearColor(0x000000, 0)

  const scene = new THREE.Scene()
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.7
  const key = new THREE.DirectionalLight(0xffffff, 1.2)
  key.position.set(30, -60, 100)
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0x223344, 0.3))

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 5000)
  return { renderer, scene, camera }
}

// A GLB of scripts/models.mjs toGlb (ArrayBuffer) -> the model's group. The GLB holds no normals (smaller): creased
// here. userData.circles: every body's exact circular edges (center, radius), for the measure tool.
export const loadModel = async (glb, { wireframe = false } = {}) => {
  const { scene: group } = await new GLTFLoader().parseAsync(glb, '')
  const circles = []
  group.traverse((o) => {
    if (!o.isMesh) return
    o.geometry = toCreasedNormals(o.geometry, CREASE_ANGLE)
    o.material.flatShading = false // the loader's choice for a mesh without normals
    o.material.wireframe = wireframe
    o.material.needsUpdate = true
    circles.push(...(o.userData.circles ?? []))
  })
  group.userData.circles = circles
  return group
}

export const disposeModel = (model) =>
  model.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })

const vertices = (model) => {
  const points = []
  model.updateMatrixWorld()
  model.traverse((o) => {
    const position = o.geometry?.attributes.position
    for (let i = 0; position && i < position.count; i++) points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld))
  })
  return points
}

// Three-quarter view framing the model's vertices; margin: share of the frame left on each side. A closed form
// (bounding sphere, box) leaves the model small and off-center under perspective: re-aim and re-scale a few passes
// from what the camera actually sees. Returns the point to orbit around.
export const fitView = (camera, model, { margin = 0.04, passes = 4 } = {}) => {
  const points = vertices(model)
  const box = new THREE.Box3().setFromPoints(points)
  const target = box.getCenter(new THREE.Vector3())
  const tanV = Math.tan((camera.fov * Math.PI) / 360)
  const tanH = tanV * camera.aspect
  let distance = box.getSize(new THREE.Vector3()).length() / 2 / tanV
  const right = new THREE.Vector3(0, 0, 1).cross(VIEW_DIR).normalize()
  const up = VIEW_DIR.clone().cross(right)
  const ndc = new THREE.Vector3()
  for (let pass = 0; pass <= passes; pass++) {
    camera.position.copy(target).addScaledVector(VIEW_DIR, distance)
    camera.lookAt(target)
    camera.near = distance / 100
    camera.far = distance * 100
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if (pass === passes) break
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const p of points) {
      ndc.copy(p).project(camera)
      x0 = Math.min(x0, ndc.x); x1 = Math.max(x1, ndc.x)
      y0 = Math.min(y0, ndc.y); y1 = Math.max(y1, ndc.y)
    }
    target.addScaledVector(right, ((x0 + x1) / 2) * tanH * distance).addScaledVector(up, ((y0 + y1) / 2) * tanV * distance)
    distance *= Math.max(x1 - x0, y1 - y0) / 2 / (1 - 2 * margin)
  }
  return target
}
