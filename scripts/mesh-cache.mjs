// VeezBot - veezbot.com
// The meshes of bodies (and their exact circular edges) cached on disk, keyed by the body's geometry: its B-rep
// serialized in the model's own frame and the meshing settings. A body unchanged since it was last meshed (most of an
// assembly when one part changes: the robot around the gripper) is read back instead of meshed again; meshing is
// about half of a model's evaluation. In the model's own frame: the view's shift moves with any part that grows the
// model's box, it is added to the vertices after. Entries unused for PRUNE_DAYS are deleted.

import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const root = resolve(import.meta.dirname, '..')
const DIR = join(root, 'node_modules/.cache/veezbot-meshes')
const FORMAT = 1 // bumped when the entries' layout or what they hold changes
const PRUNE_DAYS = 14

let pruned = false
const prune = () => {
  pruned = true
  const old = Date.now() - PRUNE_DAYS * 864e5
  for (const name of readdirSync(DIR)) {
    const path = join(DIR, name)
    try {
      if (statSync(path).mtimeMs < old) rmSync(path, { force: true })
    } catch {
      // another process removed or renamed it meanwhile
    }
  }
}

// Entry: u32 vertex count, u32 index count, u32 circles' JSON length, the vertices (f32), the indices (u32), the JSON.
const write = (path, { vertices, triangles, circles }) => {
  const json = Buffer.from(JSON.stringify(circles ?? null))
  const head = Buffer.alloc(12)
  head.writeUInt32LE(vertices.length, 0)
  head.writeUInt32LE(triangles.length, 4)
  head.writeUInt32LE(json.length, 8)
  const v = Float32Array.from(vertices)
  const t = Uint32Array.from(triangles)
  const tmp = `${path}.${process.pid}.${Math.random().toString(36).slice(2)}`
  writeFileSync(tmp, Buffer.concat([head, Buffer.from(v.buffer), Buffer.from(t.buffer), json]))
  renameSync(tmp, path) // whole or absent: workers and the build may mesh the same body at once
}

const read = (path) => {
  const data = readFileSync(path)
  const [nv, nt, nj] = [0, 4, 8].map((at) => data.readUInt32LE(at))
  const copy = (start, bytes) => data.buffer.slice(data.byteOffset + start, data.byteOffset + start + bytes)
  const vertices = new Float32Array(copy(12, 4 * nv))
  const triangles = new Uint32Array(copy(12 + 4 * nv, 4 * nt))
  const circles = JSON.parse(data.subarray(12 + 4 * nv + 4 * nt, 12 + 4 * nv + 4 * nt + nj).toString())
  return { vertices, triangles, circles }
}

/**
 * A body's mesh in the view: { key (its geometry's and the settings' hash: same key, same mesh), vertices (Float32Array,
 * shifted), triangles (Uint32Array), circles ([{ center, radius }] shifted, or null without `withCircles`) }. shape: in
 * the model's own frame; shift: the view's ([x, y, z]).
 */
export const meshBody = (shape, { meshing = {}, withCircles = false, shift = [0, 0, 0] } = {}) => {
  const { mesh, circles } = require(join(root, 'lib/occ.js'))
  mkdirSync(DIR, { recursive: true })
  if (!pruned) prune()
  const key = createHash('sha1').update(JSON.stringify([FORMAT, meshing, withCircles])).update(shape.serialize()).digest('hex')
  const path = join(DIR, `${key}.bin`)
  let entry = null
  try {
    entry = read(path)
    const now = new Date()
    utimesSync(path, now, now) // still in use: kept by the prune
  } catch {
    const { vertices, triangles } = mesh(shape, meshing)
    entry = { vertices, triangles, circles: withCircles ? circles(shape).map(({ center, radius }) => ({ center, radius })) : null }
    write(path, entry)
    entry = read(path)
  }
  const vertices = Float32Array.from(entry.vertices, (v, i) => v + shift[i % 3])
  return {
    key,
    vertices,
    triangles: entry.triangles,
    circles: entry.circles?.map(({ center, radius }) => ({ center: center.map((c, i) => c + shift[i]), radius })) ?? null,
  }
}
