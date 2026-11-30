// VeezBot - veezbot.com
// The models of the repo and how to evaluate them, shared by the build and the viewer.

import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { meshBody } from './mesh-cache.mjs'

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

// Written into every output (an STL's header, a GLB's asset, a PNG's text chunks): where it comes from, its license.
export const NOTICE = 'VeezBot - veezbot.com - CC BY 4.0'
export const NOTICE_LINKS = { source: 'https://veezbot.com', license: 'https://creativecommons.org/licenses/by/4.0/' }

// Folders whose change can alter a model (the viewer watches them).
export const SOURCE_DIRS = [...CATEGORIES.map((c) => c.dir), 'lib']

const listDir = (dir) => {
  try {
    return readdirSync(join(root, dir), { recursive: true })
  } catch {
    return []
  }
}

// The 3-cell UPS version, shelved: its sources kept (and still checked), nothing of it built or shown.
const SHELVED = /-3s$/

export const listModels = () =>
  CATEGORIES.flatMap((category) =>
    listDir(category.dir)
      .filter((f) => f.endsWith('.js') && !SHELVED.test(f.slice(0, -3)))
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
// dimensions() the datasheet ones (lib/occ.js dimension()), in the same frame; the joints marked among its bodies
// (lib/occ.js joint()) what the viewer turns, its cable stretches (lib/cables.js span()), its wires and ribbons
// (lib/cables.js: their centerlines, drawn by the viewer). -> { bodies, dimensions, joints, cables, wires, options,
// choices, configs, frame }. Sources are read once per process: the viewer's dev server evaluates each model in a new
// worker.
// Choices (its optional CHOICES, { name: [value, ...] }, the first the default): main(config) builds one configuration
// ({ name: value }), every one is evaluated and merged, what differs tagged with the configurations it is in (`when`:
// their indexes), what all share kept once. The choices' values are words of the viewer's `with` list, as the options.
export const evaluate = async (model) => {
  const { ready } = require(join(root, 'lib/occ.js'))
  await ready()
  const module = require(join(root, model.source))
  const choices = Object.entries(module.CHOICES ?? {}).map(([name, values]) => ({ name, values }))
  const configs = choices.reduce((list, { name, values }) => list.flatMap((c) => values.map((v) => ({ ...c, [name]: v }))), [{}])
  const runs = configs.map((config) => evaluateConfig(module, model, config))
  // Shown in the default configuration's frame (x and y): another one lifted so that it rests on the floor too.
  const shift = runs[0].shift
  const up = (p) => p.map((v, i) => v + shift[i])
  const merged = mergeRuns(runs)
  const { VIEW } = module
  const turnPoint = VIEW?.upsideDown ? ([x, y, z]) => [x, -y, -z] : (p) => p
  return {
    bodies: merged.bodies, // in the model's own frame: toGlb() and toStl() add the view's shift
    dimensions: (module.dimensions?.() ?? []).map((d) => checkDimension(d, model))
      .map((d) => ({ ...d, from: up(turnPoint(d.from)), to: up(turnPoint(d.to)), offset: turnPoint(d.offset) })),
    joints: merged.joints.map((j) => ({ ...j, origin: up(j.origin) })),
    cables: merged.cables.map((c) => ({ ...c, ends: c.ends.map((e) => ({ ...e, at: up(e.at) })) })),
    wires: merged.wires.map((w) => ({ ...w, points: w.points.map(up),
      ...(w.edit && { edit: { ...w.edit, corners: w.edit.corners.map(up), axes: w.edit.axes.map(up) } }) })),
    // The options its bodies are tagged with (lib/occ.js option()), in order.
    options: [...new Set(runs.flatMap((r) => r.options))],
    choices,
    // Each configuration and how much higher it is shown than the default one (its own floor).
    configs: configs.length > 1 ? configs.map((config, i) => ({ config, lift: runs[i].shift[2] - shift[2] })) : [],
    // The `with` lists it is rendered with besides the default and each word alone (its optional RENDERS).
    renders: module.RENDERS ?? [],
    // The gap of the exploded view (lib/occ.js level()), when its bodies have levels.
    explode: merged.bodies.some((b) => b.level) ? VIEW?.explode ?? null : null,
    // What turns a point of the view back into the model's own frame (the viewer's inspect tool).
    frame: { shift, upsideDown: Boolean(VIEW?.upsideDown) },
  }
}

// One configuration of a model: its bodies, joints, stretches and wires in its own frame, and its view's shift.
const evaluateConfig = ({ main, held, VIEW }, model, config) => {
  const { bodies, place, firstPoints } = require(join(root, 'lib/occ.js'))
  // Shown upside down (its optional VIEW.upsideDown: a board whose parts hang under it), turned half a turn about x
  // here: its own frame stays what the assemblies place.
  const turn = VIEW?.upsideDown ? (list) => place(list, (s) => s.rotate(180, [0, 0, 0], [1, 0, 0])) : (list) => list
  // A part's held hardware (its optional held()) comes along as ghosts: drawn see-through, never printed.
  // Its options are the assemblies' (lib/occ.js option()): on the part itself, always shown.
  const ghosts = held ? turn(bodies(held())).map(({ options, ...b }) => ({ ...b, ghost: true })) : []
  const all = [...turn(bodies(main(config))), ...ghosts]
  // Joints (lib/occ.js joint()): their axis markers out of the bodies, read back as origin and direction.
  const list = all.filter((b) => !b.joint && !b.span && !b.drawn)
  const shift = viewShift(all.filter((b) => !b.joint && !b.span))
  const line = (shape) => [shape.startPoint, shape.endPoint].map((p) => [p.x, p.y, p.z])
  // Wires and ribbons: their centerline's points in order, a ribbon's across off its marker, a hand-routed wire's
  // corners and axes (lib/cables.js wire() `edit`) off its two.
  const wires = all.filter((b) => b.drawn).map(({ shape, marks, drawn, material, joints: path, options }) => {
    const across = drawn.kind === 'ribbon' && line(marks[0])
    const edit = drawn.edit && { ...drawn.edit, corners: firstPoints(marks[0], Infinity), axes: firstPoints(marks[1], Infinity) }
    return { ...drawn, points: firstPoints(shape, Infinity), material, ...(across && { across: across[1].map((v, i) => v - across[0][i]) }),
      ...(edit && { edit }), ...(path?.length && { joints: path }), ...(options && { options }) }
  })
  const joints = all.filter((b) => b.joint).map(({ shape, joint, joints: path, options, level }) => {
    const [a, b] = line(shape)
    return { ...joint, parent: path.at(-1) ?? null, origin: a, axis: b.map((v, i) => v - a[i]), ...(options && { options }), ...(level && { level }) }
  })
  // Cable stretches across joints (lib/cables.js span()): their two end markers read back the same way.
  const cables = []
  for (const { shape, marks: [mark, bowMark], joints: path, span, options } of all.filter((b) => b.span)) {
    const [at, tip] = line(shape)
    const [, side] = line(mark)
    const [, bow] = line(bowMark)
    const end = { at, out: tip.map((v, i) => v - at[i]), across: side.map((v, i) => v - at[i]),
      bow: bow.map((v, i) => v - at[i]), joint: path.at(-1) ?? null }
    const { name, index, ...section } = span
    const cable = cables.find((c) => c.name === name) ?? cables[cables.push({ name, ends: [] }) - 1]
    Object.assign(cable, section, options && { options })
    cable.ends[index] = end
  }
  const names = joints.map((j) => j.name)
  const twice = names.find((n, i) => names.indexOf(n) !== i)
  if (twice) throw new Error(`${model.source}: joint "${twice}" declared twice${Object.keys(config).length ? ` in ${JSON.stringify(config)}` : ''}`)
  return { bodies: list, joints, cables, wires, shift, options: [...new Set(all.flatMap((b) => b.options ?? []))] }
}

// The configurations' items merged: one of each alike (a body: its geometry where it is, its look and tags; a joint, a
// stretch, a wire: all it holds), tagged `when` with the configurations it is in unless all are.
const mergeRuns = (runs) => {
  if (runs.length === 1) return runs[0]
  const hash = (text) => createHash('sha1').update(text).digest('hex')
  const merge = (kind, signature) => {
    const found = new Map()
    runs.forEach((run, i) => run[kind].forEach((item, k) => {
      const key = signature(item, run)
      const entry = found.get(key) ?? found.set(key, { item, when: [] }).get(key)
      if (entry.when.at(-1) !== i) entry.when.push(i)
    }))
    return [...found.values()].map(({ item, when }) => (when.length === runs.length ? item : { ...item, when }))
  }
  const jointChain = (path, run) => JSON.stringify((path ?? []).map((name) => run.joints.find((j) => j.name === name)))
  return {
    bodies: merge('bodies', (b, run) => [hash(b.shape.serialize()), b.material, b.ghost, b.source, b.options, b.level, b.cable,
      jointChain(b.joints, run)].map((v) => JSON.stringify(v ?? null)).join('|')),
    joints: merge('joints', (j) => JSON.stringify(j)),
    cables: merge('cables', (c, run) => JSON.stringify(c) + jointChain(c.ends.map((e) => e.joint).filter(Boolean), run)),
    wires: merge('wires', (w, run) => JSON.stringify(w) + jointChain(w.joints, run)),
  }
}

// Shown and exported resting on the floor (z = 0, the viewer's grid), nothing through it, and centered on its box in
// x and y (the viewer turns about the grid's center). The model's own frame stays what the parts reference (a motor
// axis, a bearing face), so the move happens here, not in the model.
const viewShift = (list) => {
  const boxes = list.filter((b) => !b.ghost).map(({ shape }) => shape.boundingBox.bounds)
  const min = [0, 1, 2].map((i) => Math.min(...boxes.map((b) => b[0][i])))
  const max = [0, 1, 2].map((i) => Math.max(...boxes.map((b) => b[1][i])))
  const shift = [-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]]
  return shift.map((v) => (Math.abs(v) < 1e-9 ? 0 : v))
}

const checkDimension = (d, model) => {
  const point = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)
  if (typeof d.name !== 'string' || !point(d.from) || !point(d.to) || !point(d.offset)) {
    throw new Error(`${model.source}: bad dimension ${JSON.stringify(d)}, expected dimension(name, from, to, offset)`)
  }
  return d
}

// A body's place as a glTF matrix (column-major, the view's shift in it), or null: a body place() did not track (a
// cable, built where it goes) or moved some other way since (its first vertices checked), meshed where it is (its
// matrix the shift alone).
const RIGID = 1e-6
const SAME_POINT = 1e-4
const instanceOf = ({ local, probes, shape }, shift, firstPoints) => {
  if (!local) return null
  const [o, x, y] = probes.map((v) => v.boundingBox.center)
  const [ex, ey] = [x, y].map((p) => p.map((v, i) => v - o[i]))
  const ez = [ex[1] * ey[2] - ex[2] * ey[1], ex[2] * ey[0] - ex[0] * ey[2], ex[0] * ey[1] - ex[1] * ey[0]]
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  if (Math.abs(dot(ex, ex) - 1) > RIGID || Math.abs(dot(ey, ey) - 1) > RIGID || Math.abs(dot(ex, ey)) > RIGID) return null
  const apply = (p) => [0, 1, 2].map((i) => o[i] + ex[i] * p[0] + ey[i] * p[1] + ez[i] * p[2])
  const [before, after] = [firstPoints(local, 4), firstPoints(shape, 4)]
  if (before.length === 0 || before.length !== after.length) return null
  if (before.some((p, k) => Math.hypot(...apply(p).map((v, i) => v - after[k][i])) > SAME_POINT)) return null
  return [...ex, 0, ...ey, 0, ...ez, 0, ...o.map((v, i) => v + shift[i]), 1]
}

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const pad4 = (buffer, fill) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4, fill)])

// Binary glTF (GLB) of the bodies, what the viewer loads and the PNG renders draw: a node per body, placed by its matrix
// (instanceOf()) on a mesh shared by every body built alike (indexed positions, no normals: the viewer creases them,
// smaller file; their exact circular edges (center, radius) and the geometry's key in the mesh's extras, the circles
// what the measure tool snaps to), one PBR material per lib/materials.js name; the body's ghost flag, joints path,
// source file, options, configurations (`when`), exploded level and cable flag in the node's extras; the model's
// declared dimensions, its joints, its cable stretches across joints (their ends and section, their colors resolved),
// its wires and ribbons (centerline points, section, color), its options, choices and configurations in the scene's
// extras. refs (the build's, refIndex()): a mesh another model's GLB holds (a part's, a bought part's) is not written
// again, its node names that model and the key (`ref`, `key`, `material` its index): the viewer loads it from there,
// once for every model, only when shown. A light model (the site's hero): coarser meshing, no circles, more scene
// extras.
export const toGlb = ({ bodies, dimensions, joints = [], cables = [], wires = [], options = [], choices = [], configs = [], explode = null, frame },
  { meshing, circles: withCircles = true, extras = {}, refs = null, self = null } = {}) => {
  const { MATERIALS, DEFAULT_MATERIAL } = require(join(root, 'lib/materials.js'))
  const { firstPoints } = require(join(root, 'lib/occ.js'))
  const round = (v) => Math.round(v * 1e4) / 1e4
  const chunks = []
  let offset = 0
  const json = { asset: { version: '2.0', generator: 'VeezBot 3D', copyright: NOTICE, extras: NOTICE_LINKS }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [],
    materials: [], accessors: [], bufferViews: [] }
  const view = (typed, target) => {
    const data = pad4(Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), 0)
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: typed.byteLength, target })
    chunks.push(data)
    offset += data.length
    return json.bufferViews.length - 1
  }
  const look = (name) => {
    const m = MATERIALS[name]
    if (!m) throw new Error(`Unknown material "${name}"`)
    return { color: m.color.map(srgbToLinear), metalness: m.metalness, roughness: m.roughness }
  }
  const materialIndex = new Map()
  const geometry = new Map() // mesh key -> its accessors [positions, indices]
  const meshIndex = new Map() // mesh key and material -> its mesh
  const shift = frame?.shift ?? [0, 0, 0]
  const moved = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...shift, 1]
  for (const body of bodies) {
    const { shape, material = DEFAULT_MATERIAL, ghost = false, joints: path, source, options: tags, when, level, cable } = body
    const m = MATERIALS[material]
    if (!m) throw new Error(`Unknown material "${material}"`)
    if (!materialIndex.has(material)) {
      json.materials.push({ name: material, pbrMetallicRoughness: { baseColorFactor: [...m.color.map(srgbToLinear), 1],
        metallicFactor: m.metalness, roughnessFactor: m.roughness } })
      materialIndex.set(material, json.materials.length - 1)
    }
    const placed = instanceOf(body, shift, firstPoints)
    const matrix = placed ?? moved
    const { key, vertices: positions, triangles, circles } = meshBody(placed ? body.local : shape, { meshing, withCircles })
    const from = refs?.get(key)
    const ref = from && (from.includes(modelOf(source)) ? modelOf(source) : from.find((id) => id !== self))
    const meshKey = `${key}:${material}`
    if (!ref && !meshIndex.has(meshKey)) {
      if (!geometry.has(key)) {
        const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]
        positions.forEach((v, i) => {
          min[i % 3] = Math.min(min[i % 3], v)
          max[i % 3] = Math.max(max[i % 3], v)
        })
        json.accessors.push({ bufferView: view(positions, 34962), componentType: 5126, count: positions.length / 3, type: 'VEC3', min, max })
        json.accessors.push({ bufferView: view(Uint32Array.from(triangles), 34963), componentType: 5125, count: triangles.length, type: 'SCALAR' })
        geometry.set(key, [json.accessors.length - 2, json.accessors.length - 1])
      }
      const [position, indices] = geometry.get(key)
      json.meshes.push({
        primitives: [{ attributes: { POSITION: position }, indices, material: materialIndex.get(material) }],
        extras: { key, ...(withCircles && { circles: circles.map((c) => ({ center: c.center.map(round), radius: round(c.radius) })) }) },
      })
      meshIndex.set(meshKey, json.meshes.length - 1)
    }
    const extras = { ...(ghost && { ghost }), ...(path?.length && { joints: path }), ...(source && { source }), ...(tags && { options: tags }),
      ...(when && { when }), ...(level && { level }), ...(cable && { cable }),
      ...(ref && { ref, key, material: materialIndex.get(material) }) }
    json.nodes.push({ ...(!ref && { mesh: meshIndex.get(meshKey) }), matrix: matrix.map((v) => Math.round(v * 1e9) / 1e9),
      ...(Object.keys(extras).length && { extras }) })
    json.scenes[0].nodes.push(json.nodes.length - 1)
  }
  json.scenes[0].extras = { dimensions: dimensions.map((d) => ({ ...d, from: d.from.map(round), to: d.to.map(round),
    offset: d.offset.map(round) })), ...(joints.length && { joints: joints.map((j) => ({ ...j, origin: j.origin.map(round),
    axis: j.axis.map(round) })) }), ...(cables.length && { cables: cables.map(({ material, materials, ends, ...c }) => ({
    ...c, materials: (materials ?? [material]).map(look), ends: ends.map((e) => ({ ...e, at: e.at.map(round),
    out: e.out.map(round), across: e.across.map(round), bow: e.bow.map(round) })) })) }), ...(wires.length && { wires: wires.map(
    ({ points, material, across, edit, ...w }) => ({ ...w, points: points.flat().map((v) => Math.round(v * 1e3) / 1e3), material: look(material),
      ...(edit && { edit: { ...edit, corners: edit.corners.map((p) => p.map((v) => Math.round(v * 1e4) / 1e4)), axes: edit.axes.map((p) => p.map((v) => Math.round(v * 1e6) / 1e6)) } }),
      ...(across && { across: across.map(round) }) })) }), ...(options.length && { options }),
    ...(choices.length && { choices, configs: configs.map(({ config, lift }) => ({ config, lift: round(lift) })) }),
    ...(explode && { explode }), ...(frame && { frame }), ...extras }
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

// The model a body's source file is (parts/x.js -> parts/x), what its mesh is looked up in first.
const modelOf = (source) => source?.replace(/\.js$/, '')

// A GLB's JSON chunk.
export const glbJson = (glb) => JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString())

// The meshes the built GLBs of parts and bought parts hold: their geometry's key -> the models holding it. What the
// assemblies reference instead of holding them again (toGlb() refs); read from the files on disk, so a model built
// alone references what the last build wrote (a key not found there: the mesh is written in the assembly).
export const refIndex = () => {
  const index = new Map()
  for (const model of listModels().filter((m) => m.category.dir !== 'assemblies')) {
    let glb
    try {
      glb = readFileSync(join(root, model.glb))
    } catch {
      continue
    }
    for (const mesh of glbJson(glb).meshes ?? []) {
      const key = mesh.extras?.key
      if (key) index.set(key, [...new Set([...(index.get(key) ?? []), model.id])])
    }
  }
  return index
}

// The references of a GLB to other models' meshes that the files on disk don't hold (stale: rebuild it).
export const missingRefs = (glb) => {
  const found = new Map()
  const missing = []
  for (const node of glbJson(glb).nodes) {
    const { ref, key } = node.extras ?? {}
    if (!ref) continue
    if (!found.has(ref)) {
      try {
        found.set(ref, new Set(glbJson(readFileSync(join(root, MODELS_DIR, `${ref}.glb`))).meshes.map((m) => m.extras?.key)))
      } catch {
        found.set(ref, new Set())
      }
    }
    if (!found.get(ref).has(key)) missing.push(`${ref} ${key}`)
  }
  return missing
}

// Binary STL of an evaluated model's bodies (all in one file, ghosts left out), from the same triangles as the viewer.
export const toStl = ({ bodies, frame }) => {
  const all = bodies.filter((b) => !b.ghost).map(({ shape }) => {
    const { vertices, triangles } = meshBody(shape, { withCircles: true, shift: frame?.shift }) // the GLB's entry
    const out = new Float32Array(triangles.length * 3)
    triangles.forEach((v, i) => out.set(vertices.subarray(3 * v, 3 * v + 3), 3 * i))
    return out
  })
  const count = all.reduce((n, t) => n + t.length / 9, 0)
  const out = Buffer.alloc(84 + 50 * count)
  out.write(NOTICE, 0, 80, 'ascii') // the header: free text (never starting with `solid`, an ASCII STL's)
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
