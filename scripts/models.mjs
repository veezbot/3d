// VeezBot - veezbot.com
// The models of the repo and how to evaluate them, shared by the build and the viewer.

import { createRequire } from 'node:module'
import { readdirSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

const require = createRequire(import.meta.url)
export const root = resolve(import.meta.dirname, '..')

// The folder decides what a model is: only printed parts get an STL.
export const CATEGORIES = [
  { dir: 'parts', title: 'Printed parts', stl: true },
  { dir: 'assemblies', title: 'Assemblies', stl: false },
  { dir: 'hardware', title: 'Hardware', stl: false },
]

// The GLBs and their index, served as static files by the deployed viewer.
export const MODELS_DIR = 'public/models'

// Folders whose change can alter a model (the viewer watches them).
export const SOURCE_DIRS = [...CATEGORIES.map((c) => c.dir), 'lib']

const listDir = (dir) => {
  try {
    return readdirSync(join(root, dir), { recursive: true })
  } catch {
    return []
  }
}

export const listModels = () =>
  CATEGORIES.flatMap((category) =>
    listDir(category.dir)
      .filter((f) => f.endsWith('.js'))
      .map((f) => f.replaceAll('\\', '/').slice(0, -3))
      .sort()
      .map((name) => ({
        category,
        name,
        id: `${category.dir}/${name}`, // the viewer's URL path
        source: `${category.dir}/${name}.js`,
        image: `images/${category.dir}/${name}.png`,
        glb: `${MODELS_DIR}/${category.dir}/${name}.glb`,
        stl: category.stl ? `stl/${name}.stl` : null,
      })),
  )

// The viewer's model list: what the dev server answers live and the build writes next to the GLBs for the site.
export const modelIndex = () => listModels().map(({ id, name, category }) => ({ id, name, category: category.title }))

// A model's main() returns its bodies, [{ shape, material }] (lib/occ.js), once the kernel is loaded; its optional
// dimensions() the datasheet ones (lib/occ.js dimension()), in the same frame. -> { bodies, dimensions }
// fresh: drop the repo's own modules from the require cache first, so an edited model or lib file is re-read.
export const evaluate = async (model, { fresh = false } = {}) => {
  if (fresh) {
    const nodeModules = `${sep}node_modules${sep}`
    for (const key of Object.keys(require.cache)) {
      if (key.startsWith(root) && !key.includes(nodeModules)) delete require.cache[key]
    }
  }
  const { ready, bodies, place } = require(join(root, 'lib/occ.js'))
  await ready()
  const { main, held, dimensions } = require(join(root, model.source))
  // A part's held hardware (its optional held()) comes along as ghosts: drawn see-through, never printed.
  const ghosts = held ? bodies(held()).map((b) => ({ ...b, ghost: true })) : []
  const list = [...bodies(main()), ...ghosts]
  const lift = floorLift(list)
  const up = ([x, y, z]) => [x, y, z + lift]
  return {
    bodies: lift === 0 ? list : place(list, (shape) => shape.translateZ(lift)),
    dimensions: (dimensions?.() ?? []).map((d) => ({ ...checkDimension(d, model), from: up(d.from), to: up(d.to) })),
  }
}

// Shown and exported resting on the floor (z = 0, the viewer's grid), nothing through it. The model's own frame stays
// what the parts reference (a motor axis, a bearing face), so the lift happens here, not in the model.
const floorLift = (list) => {
  const bottom = Math.min(...list.filter((b) => !b.ghost).map(({ shape }) => shape.boundingBox.bounds[0][2]))
  return Math.abs(bottom) < 1e-9 ? 0 : -bottom
}

const checkDimension = (d, model) => {
  const point = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)
  if (typeof d.name !== 'string' || !point(d.from) || !point(d.to) || !point(d.offset)) {
    throw new Error(`${model.source}: bad dimension ${JSON.stringify(d)}, expected dimension(name, from, to, offset)`)
  }
  return d
}

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const pad4 = (buffer, fill) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4, fill)])

// Binary glTF (GLB) of the bodies, what the viewer loads and the PNG renders draw: one mesh per body (indexed
// positions, no normals: the viewer creases them, smaller file), one PBR material per lib/materials.js name, and the
// body's exact circular edges (center, radius) in the mesh's extras, what the measure tool snaps to, and its ghost flag;
// the model's declared dimensions in the scene's extras.
// Materials read here, never at startup: evaluate({ fresh }) reloads lib/, a material added since would be missing
// from a copy held by the caller.
export const toGlb = ({ bodies, dimensions }) => {
  const { MATERIALS, DEFAULT_MATERIAL } = require(join(root, 'lib/materials.js'))
  const { mesh, circles } = require(join(root, 'lib/occ.js'))
  const round = (v) => Math.round(v * 1e4) / 1e4
  const chunks = []
  let offset = 0
  const json = { asset: { version: '2.0', generator: 'VeezBot 3D' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [],
    materials: [], accessors: [], bufferViews: [] }
  const view = (typed, target) => {
    const data = pad4(Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), 0)
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: typed.byteLength, target })
    chunks.push(data)
    offset += data.length
    return json.bufferViews.length - 1
  }
  const materialIndex = new Map()
  for (const { shape, material = DEFAULT_MATERIAL, ghost = false } of bodies) {
    const m = MATERIALS[material]
    if (!m) throw new Error(`Unknown material "${material}"`)
    if (!materialIndex.has(material)) {
      json.materials.push({ name: material, pbrMetallicRoughness: { baseColorFactor: [...m.color.map(srgbToLinear), 1],
        metallicFactor: m.metalness, roughnessFactor: m.roughness } })
      materialIndex.set(material, json.materials.length - 1)
    }
    const { vertices, triangles } = mesh(shape)
    const positions = Float32Array.from(vertices)
    const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]
    positions.forEach((v, i) => {
      min[i % 3] = Math.min(min[i % 3], v)
      max[i % 3] = Math.max(max[i % 3], v)
    })
    json.accessors.push({ bufferView: view(positions, 34962), componentType: 5126, count: positions.length / 3, type: 'VEC3', min, max })
    json.accessors.push({ bufferView: view(Uint32Array.from(triangles), 34963), componentType: 5125, count: triangles.length, type: 'SCALAR' })
    json.meshes.push({
      primitives: [{ attributes: { POSITION: json.accessors.length - 2 }, indices: json.accessors.length - 1, material: materialIndex.get(material) }],
      extras: { circles: circles(shape).map((c) => ({ center: c.center.map(round), radius: round(c.radius) })), ...(ghost && { ghost }) },
    })
    json.nodes.push({ mesh: json.meshes.length - 1 })
    json.scenes[0].nodes.push(json.nodes.length - 1)
  }
  json.scenes[0].extras = { dimensions: dimensions.map((d) => ({ ...d, from: d.from.map(round), to: d.to.map(round),
    offset: d.offset.map(round) })) }
  const bin = Buffer.concat(chunks)
  json.buffers = [{ byteLength: bin.length }]
  const head = pad4(Buffer.from(JSON.stringify(json)), 0x20)
  const header = Buffer.alloc(12)
  header.writeUInt32LE(0x46546c67, 0) // 'glTF'
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(12 + 8 + head.length + 8 + bin.length, 8)
  const chunk = (data, type) => {
    const h = Buffer.alloc(8)
    h.writeUInt32LE(data.length, 0)
    h.writeUInt32LE(type, 4)
    return [h, data]
  }
  return Buffer.concat([header, ...chunk(head, 0x4e4f534a), ...chunk(bin, 0x004e4942)])
}

// Binary STL of the bodies (all in one file, ghosts left out), from the same triangles as the viewer.
export const toStl = (bodies) => {
  const { triangles } = require(join(root, 'lib/occ.js'))
  const all = bodies.filter((b) => !b.ghost).map(({ shape }) => triangles(shape))
  const count = all.reduce((n, t) => n + t.length / 9, 0)
  const out = Buffer.alloc(84 + 50 * count)
  out.writeUInt32LE(count, 80)
  let at = 84
  for (const t of all) {
    for (let i = 0; i < t.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.subarray(i, i + 9)
      const [ux, uy, uz, vx, vy, vz] = [bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az]
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
      const len = Math.hypot(...n) || 1
      for (const v of [...n.map((c) => c / len), ...t.subarray(i, i + 9)]) {
        out.writeFloatLE(v, at)
        at += 4
      }
      at += 2 // attribute byte count
    }
  }
  return out
}
