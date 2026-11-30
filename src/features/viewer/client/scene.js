// VeezBot - veezbot.com
// The three.js scene shared by the viewer, the PNG renders of the build (scripts/render/) and the landing's live robot
// (copied to ../web), so all look the same. Plain JS, no bundler needed: the render page loads it through an import
// map; typed by scene.d.ts.

import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { addWires, createCables } from './cables.js'

const CREASE_ANGLE = (35 * Math.PI) / 180 // smooth curves, sharp edges
const GHOST_OPACITY = 0.3
const VIEW_DIR = new THREE.Vector3(1, -1.4, 1.1).normalize() // from the object towards the eye: front-right, above

// The models are Z-up.
THREE.Object3D.DEFAULT_UP.set(0, 0, 1)

// canvas: the one to draw in (else a new one). transparent: no background. capture: a readable drawing buffer, for
// toDataURL. dispose(): the renderer and the environment.
export const createStage = ({ canvas, transparent = false, capture = false } = {}) => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: transparent, preserveDrawingBuffer: capture })
  // Neutral keeps the hue and saturation of lib/materials.js colors; ACES washed the printed blue out to pastel.
  renderer.toneMapping = THREE.NeutralToneMapping
  if (transparent) renderer.setClearColor(0x000000, 0)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.7
  const key = new THREE.DirectionalLight(0xffffff, 1.2)
  key.position.set(30, -60, 100)
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0x223344, 0.3))

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 5000)
  const dispose = () => {
    scene.environment.dispose()
    pmrem.dispose()
    renderer.dispose()
  }
  return { renderer, scene, camera, dispose }
}

// A GLB of scripts/models.mjs toGlb (ArrayBuffer) -> the model's group. The GLB holds no normals (smaller): creased
// here, once per geometry its bodies share (a mesh per body, placed by its node's matrix: userData.rest, kept for the
// inspect tool). userData.circles: every body's exact circular edges (center in its mesh's frame, radius, its mesh),
// for the measure tool.
// userData.ghosts: the meshes of the hardware a part holds, see-through (ghosts: false hides them, the PNGs).
// userData.options, choices, configs, explode: what its `with` list may hold (showModel()), `shown` the list shown.
// userData.joints: what turns, see rig(); userData.stretches: its cables across joints (cables.js), update() before
// drawing a frame after a turn.
// A body whose mesh another model's GLB holds (its node's `ref`, `key`): an empty mesh until shown, then filled from
// that GLB, fetched by `load(id)` (-> ArrayBuffer) once for every model (loadShown()).
export const loadModel = async (glb, { wireframe = false, ghosts: showGhosts = true, shown = [], load = null } = {}) => {
  const gltf = await new GLTFLoader().parseAsync(glb, '')
  const group = gltf.scene
  const placeholders = []
  group.traverse((o) => { if (o.userData.ref && !o.isMesh) placeholders.push(o) })
  for (const o of placeholders) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), await gltf.parser.getDependency('material', o.userData.material))
    mesh.applyMatrix4(o.matrix)
    Object.assign(mesh, { name: o.name, userData: o.userData })
    o.parent.add(mesh)
    o.removeFromParent()
  }
  const circles = []
  const ghosts = []
  const creased = new Map()
  addWires(group)
  group.traverse((o) => {
    if (!o.isMesh) return
    const plain = !o.userData.drawn && !o.userData.ref
    if (plain && !creased.has(o.geometry)) creased.set(o.geometry, toCreasedNormals(o.geometry, CREASE_ANGLE))
    if (plain) o.geometry = creased.get(o.geometry)
    o.userData.rest = o.matrix.clone()
    if (o.userData.ghost) o.material = o.material.clone() // the loader shares a material among the meshes using it
    o.material.flatShading = false // the loader's choice for a mesh without normals
    o.material.wireframe = wireframe
    if (o.userData.ghost) {
      // X-ray, drawn over the part (no depth test): hardware inside a wall is what the view is for. Lit by its own
      // color, else dark plastics vanish on the background.
      Object.assign(o.material, { transparent: true, opacity: GHOST_OPACITY, depthTest: false, depthWrite: false })
      o.material.emissive.copy(o.material.color).multiplyScalar(0.6).addScalar(0.15)
      o.renderOrder = 1
      ghosts.push(o)
    }
    o.material.needsUpdate = true
    circles.push(...(o.userData.circles ?? []).map((c) => ({ ...c, mesh: o })))
  })
  let stretches
  const joints = rig(group, (name) => stretches?.turned(name))
  stretches = createCables(group, joints)
  group.traverse((o) => { if (o.isMesh) o.userData.restPosition = o.position.clone() })
  const { options = [], choices = [], configs = [], explode = null } = group.userData
  Object.assign(group.userData, { circles, ghosts, joints, stretches, options, choices, configs, explode, load })
  showModel(group, { ghosts: showGhosts, shown })
  await loadShown(group)
  return group
}

// What a `with` list shows of a model: its configuration (each choice's value in the list, else its first), the
// options on, exploded or not.
export const shownOf = (group, shown) => {
  const { options = [], choices = [], configs = [], explode = null } = group.userData
  const picked = Object.fromEntries(choices.map(({ name, values }) => [name, values.find((v) => shown.includes(v)) ?? values[0]]))
  return {
    config: configs.findIndex(({ config }) => choices.every(({ name }) => config[name] === picked[name])),
    options: options.filter((n) => shown.includes(n)),
    exploded: Boolean(explode) && shown.includes('exploded'),
  }
}

// Whether a body, joint or stretch tagged `when` (its configurations) is in configuration `config` (-1: no choices).
export const inConfig = (when, config) => !when || config < 0 || when.includes(config)

// Shows the model as its `with` list says (shownOf()): a mesh when its options are all on, it is in the configuration
// and, held hardware, with the ghosts; the configuration lifted onto the floor; exploded, every level lifted its gaps,
// the cables hidden. loadShown() then fills what became visible.
export const showModel = (group, { ghosts, shown }) => {
  const { config, options, exploded } = shownOf(group, shown)
  const gap = exploded ? group.userData.explode : 0
  group.traverse((o) => {
    if (!o.isMesh) return
    const u = o.userData
    o.visible = (ghosts || !u.ghost) && (u.options ?? []).every((n) => options.includes(n)) && inConfig(u.when, config) && !(exploded && u.cable)
    // Its own gaps above the joint it turns with (lifted with it).
    o.position.copy(u.restPosition).setZ(u.restPosition.z + ((u.level ?? 0) - (u.joint?.level ?? 0)) * gap)
  })
  for (const j of group.userData.joints) j.lift(gap)
  const { configs } = group.userData
  if (configs.length) group.position.z = configs[config]?.lift ?? 0
  group.userData.shown = shown
}

// Fills the shown meshes another model's GLB holds (loadModel()), each of those GLBs fetched and read once.
const referenced = new Map() // model id -> Promise of Map(key -> { geometry, circles })
export const loadShown = async (group) => {
  const wanted = []
  group.traverse((o) => { if (o.isMesh && o.visible && o.userData.ref && !o.userData.filled) wanted.push(o) })
  if (wanted.length === 0) return
  const { load, circles } = group.userData
  if (!load) throw new Error('This model references other models\' meshes: loadModel() needs `load`')
  const meshesOf = (id) => {
    if (!referenced.has(id)) {
      referenced.set(id, load(id).then(async (glb) => {
        const { scene } = await new GLTFLoader().parseAsync(glb, '')
        const byKey = new Map()
        scene.traverse((o) => {
          if (o.isMesh && o.userData.key && !byKey.has(o.userData.key)) {
            byKey.set(o.userData.key, { geometry: toCreasedNormals(o.geometry, CREASE_ANGLE), circles: o.userData.circles ?? [] })
          }
        })
        return byKey
      }).catch((error) => {
        referenced.delete(id)
        throw error
      }))
    }
    return referenced.get(id)
  }
  await Promise.all(wanted.map(async (o) => {
    const found = (await meshesOf(o.userData.ref)).get(o.userData.key)
    o.userData.filled = true
    if (!found) return console.error(`[scene] ${o.userData.ref} holds no mesh ${o.userData.key}: rebuild the model`)
    o.geometry = found.geometry
    o.userData.circles = found.circles
    circles.push(...found.circles.map((c) => ({ ...c, mesh: o })))
  }))
}

// The model's joints (scripts/models.mjs: scene extras { name, parent, origin, axis, range, follows?, options?, when?,
// level? }), each a pivot group on its axis holding the meshes it turns, inside its parent's: at rest the model stays
// where it was. A joint declared in some configurations only (`when`) holds the meshes of those. -> [{ name, parent,
// range, follows, origin, axis, options, when, level, inner (the group the meshes are in), set(degrees), lift(gap) }],
// parents first. onTurn(name) after a set.
const rig = (group, onTurn) => {
  const defs = group.userData.joints ?? []
  const meshes = []
  group.traverse((o) => { if (o.isMesh && o.userData.joints?.length) meshes.push(o) })
  const overlap = (a, b) => !a || !b || a.some((i) => b.includes(i))
  const find = (name, when) => defs.find((d) => d.name === name && overlap(d.when, when))
  const built = new Map()
  const build = (def) => {
    if (built.has(def)) return built.get(def)
    const parentJoint = def.parent ? build(find(def.parent, def.when)) : null
    const origin = new THREE.Vector3(...def.origin)
    const pivot = new THREE.Group()
    const inner = new THREE.Group()
    pivot.position.copy(origin)
    inner.position.copy(origin).negate()
    pivot.add(inner)
    ;(parentJoint?.inner ?? group).add(pivot)
    const axis = new THREE.Vector3(...def.axis).normalize()
    const set = (degrees) => {
      pivot.quaternion.setFromAxisAngle(axis, (degrees * Math.PI) / 180)
      onTurn(def.name)
    }
    const level = def.level ?? 0
    // Exploded: the pivot lifted its own gaps above its parent's.
    const lift = (gap) => pivot.position.copy(origin).setZ(origin.z + (level - (parentJoint?.level ?? 0)) * gap)
    const joint = { name: def.name, parent: def.parent, range: def.range, follows: def.follows ?? null, origin: def.origin, axis: def.axis,
      options: def.options ?? [], when: def.when ?? null, level, inner, set, lift }
    built.set(def, joint)
    return joint
  }
  defs.forEach(build)
  for (const mesh of meshes) {
    const joint = built.get(find(mesh.userData.joints.at(-1), mesh.userData.when))
    if (!joint) continue
    joint.inner.attach(mesh)
    mesh.userData.joint = joint
  }
  return [...built.values()]
}

export const disposeModel = (model) =>
  model.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })

const vertices = (objects) => {
  const points = []
  for (const object of [].concat(objects)) {
    object.updateMatrixWorld()
    object.traverseVisible((o) => {
      const position = o.geometry?.attributes.position
      for (let i = 0; position && i < position.count; i++) points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld))
    })
  }
  return points
}

// Three-quarter view framing the visible vertices of the objects (a model, what is drawn over it); margin: share of the frame left on each side. A closed form
// (bounding sphere, box) leaves the model small and off-center under perspective: re-aim and re-scale a few passes
// from what the camera actually sees. Returns the point to orbit around.
export const fitView = (camera, objects, { margin = 0.04, passes = 4 } = {}) => {
  const points = vertices(objects)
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
