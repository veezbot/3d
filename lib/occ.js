// VeezBot - veezbot.com
// The OpenCascade kernel (B-rep, through replicad) and the helpers that read and place its shapes. The kernel is a
// WASM module loaded once per process (the viewer's dev server: per model, in a worker of its own).

const replicad = require('replicad')

const log = (...args) => console.log('[occ]', ...args)

let kernel = null
const ready = () => {
  kernel ??= (async () => {
    const started = Date.now()
    const oc = await require('replicad-opencascadejs')()
    replicad.setOC(oc)
    log(`kernel loaded in ${Date.now() - started} ms`)
    return oc
  })()
  return kernel
}

// A cylindrical face can face the motion on one side and away on the other (its center normal then square to it):
// its prism is invalid. Cut along its silhouette lines (at +-r from the axis, square to the motion): the plane holding
// the axis, its normal the motion made square to the axis. Each piece then faces one way. Cylinders only (the
// hardware here); a sphere or a torus would need more.
const silhouettePlanes = (shape, dir) => {
  const planes = []
  for (const face of shape.faces) {
    if (face.geomType !== 'CYLINDRE') continue // sic: replicad's own spelling
    const adaptor = face._geomAdaptor()
    const axis = adaptor.Cylinder().Axis()
    const [p, a] = [axis.Location(), axis.Direction()]
    adaptor.delete()
    const axisDir = new replicad.Vector([a.X(), a.Y(), a.Z()])
    const normal = dir.sub(axisDir.multiply(axisDir.dot(dir)))
    if (normal.Length < 1e-6) continue // axis along the motion: the face is parallel to it, nothing to sweep
    const n = normal.normalized()
    const origin = new replicad.Vector([p.X(), p.Y(), p.Z()])
    if (!planes.some((q) => Math.abs(Math.abs(q.n.dot(n)) - 1) < 1e-9 && Math.abs(q.n.dot(origin.sub(q.origin))) < 1e-6)) planes.push({ n, origin })
  }
  return planes
}

// Volume the solid sweeps when moved along `vector` (an insertion path): the solid, plus every face facing the motion
// extruded along it.
const sweep = (shape, vector) => {
  const v = new replicad.Vector(vector)
  const dir = v.normalized()
  let pieces = [shape]
  for (const { n, origin } of silhouettePlanes(shape, dir)) {
    const plane = new replicad.Plane(origin, null, n)
    pieces = pieces.flatMap((p) => ['positive', 'negative'].map((side) => p.clone().cutPlane(plane, 0, side)))
      .filter((p) => p && !p.isNull && p.faces.length > 0)
  }
  const prisms = pieces.flatMap((piece) => piece.faces)
    .filter((face) => face.normalAt().dot(dir) > 1e-6)
    .map((face) => replicad.basicFaceExtrusion(face, v))
  return prisms.reduce((acc, p) => acc.fuse(p), shape).simplify()
}

// Outline of the shapes seen along the normal of a named plane (a side view), as a 2D drawing in that plane's
// coordinates: swept through the plane, then cut by it. Holes hidden behind solid material fill up, like on a drawing.
const silhouette = (shapes, planeName, origin = 0) => {
  const shape = [].concat(shapes).map((s) => s.clone()).reduce((a, b) => a.fuse(b))
  const plane = replicad.createNamedPlane(planeName, origin)
  const reach = 2 * Math.max(...shape.boundingBox.bounds.flat().map(Math.abs)) + 10
  const n = plane.zDir
  const swept = sweep(shape.translate(n.x * -reach, n.y * -reach, n.z * -reach), [n.x * 2 * reach, n.y * 2 * reach, n.z * 2 * reach])
  const section = swept.intersect(replicad.drawRectangle(4 * reach, 4 * reach).sketchOnPlane(planeName, origin).face())
  return section.faces.map((f) => replicad.drawFaceOutline(f)).reduce((a, b) => a.fuse(b))
}

// Circular edges of a shape (holes, shafts, bosses), full circles or arcs: exact center, axis and radius, read from
// the B-rep, not guessed from facets. Arcs of the same circle are merged.
const circles = (shape, keep = () => true) => {
  const found = []
  for (const edge of shape.edges) {
    if (edge.geomType !== 'CIRCLE') continue
    const adaptor = edge._geomAdaptor()
    const circ = adaptor.Circle()
    const p = circ.Location()
    const d = circ.Axis().Direction()
    const c = { center: [p.X(), p.Y(), p.Z()], axis: [d.X(), d.Y(), d.Z()], radius: circ.Radius() }
    adaptor.delete()
    const same = found.find((f) => Math.abs(f.radius - c.radius) < 1e-6 && f.center.every((x, i) => Math.abs(x - c.center[i]) < 1e-6))
    if (!same && keep(c)) found.push(c)
  }
  return found
}

// A model's bodies: [{ shape, material }] (lib/materials.js names), what assemblies place, the viewer draws and the
// build exports.
// The model file that made a body (its first caller under parts/, hardware/, assemblies/ or a lib/ helper but this
// one), read off the stack: the viewer's inspect tool names it.
const SOURCE = /[\\/]((?:parts|hardware|assemblies|lib)[\\/][\w.-]+\.js)/
const sourceOf = () => new Error().stack.split('\n').slice(1).map((l) => l.match(SOURCE)?.[1].replace(/\\/g, '/'))
  .find((f) => f && f !== 'lib/occ.js')
const body = (shape, material = 'printed') => ({ shape, material, source: sourceOf() })
const bodies = (list) => [].concat(list).flat(Infinity)
// A datasheet dimension of a model (its optional dimensions() export), drawn by the viewer: the distance from -> to,
// its line pushed by offset off the geometry. Points from the model's exported constants, never retyped.
const dimension = (name, from, to, offset = [0, 0, 0]) => ({ name, from, to, offset })
// A hole's or shaft's diameter: a dimension across it through its center, along the unit vector `across`.
const diameter = (name, center, size, across = [1, 0, 0]) => ({ ...dimension(`${name} Ø`,
  center.map((c, i) => c - (across[i] * size) / 2), center.map((c, i) => c + (across[i] * size) / 2)), kind: 'diameter' })
// Every transform consumes its shape (replicad deletes the original): place a copy to use a body twice. A body's
// `marks` (lines a marker carries besides its shape: lib/cables.js span()) go through the same transforms.
// Instances: a placed body keeps the shape it had before its first move (`local`) and three probe points moved with it
// (the origin, the x and y units): scripts/models.mjs reads the move back as a matrix, meshes `local` once for every
// body built alike (the four wheels, a servo in every assembly) and places it by that matrix. Cables (drawn by the
// viewer) and markers are not tracked.
const PROBES = [[0, 0, 0], [1, 0, 0], [0, 1, 0]]
const place = (list, fn) => bodies(list).map((b) => {
  const tracked = !(b.cable || b.drawn || b.span || b.joint)
  const local = tracked ? b.local ?? b.shape.clone() : undefined
  const probes = tracked ? (b.probes ?? PROBES.map((p) => replicad.makeVertex(p))).map(fn) : undefined
  return { ...b, shape: fn(b.shape), ...(b.marks && { marks: b.marks.map(fn) }), ...(tracked && { local, probes }) }
})

// A shape's first vertices (at most n), [x, y, z] each: what checks an instance's matrix against the placed shape.
const firstPoints = (shape, n) => {
  const oc = replicad.getOC()
  const out = []
  for (const v of replicad.iterTopo(shape.wrapped, 'vertex')) {
    const p = oc.BRep_Tool.Pnt(v)
    out.push([p.X(), p.Y(), p.Z()])
    p.delete()
    if (out.length >= n) break
  }
  return out
}
const copy = (list) => place(list, (s) => s.clone())

// Attachment points. A frame on a model, in its own frame: a point and two square unit axes, z (the way it faces: a
// shaft's, a plug's way in) and x (what fixes the turn about z). A model exports the frames others go on (a socket, a
// shaft, a seat); onto() puts one model's frame on another's, both the same.
const frame = (at, z, x) => ({ at, z, x })
const cross3 = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d]
const basis = ({ z, x }) => [x, cross3(z, x), z]

// The move that puts frame `from` on frame `to`: its point on theirs, its axes along theirs. place: a shape moved (one
// rotation about the origin, then a translation; consumes it), point / vector / frame: the same move on them.
const onto = (from, to) => {
  const [a, b] = [basis(from), basis(to)]
  // R = B Aᵀ: the `from` axes onto the `to` ones.
  const R = [0, 1, 2].map((i) => [0, 1, 2].map((j) => [0, 1, 2].reduce((s, k) => s + b[k][i] * a[k][j], 0)))
  const vector = (v) => R.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2])
  const shift = vector(from.at).map((v, i) => to.at[i] - v)
  const point = (p) => vector(p).map((v, i) => v + shift[i])
  const cos = Math.min(1, Math.max(-1, (R[0][0] + R[1][1] + R[2][2] - 1) / 2))
  const angle = Math.acos(cos)
  const sin = [R[2][1] - R[1][2], R[0][2] - R[2][0], R[1][0] - R[0][1]]
  // Half a turn: sin is 0, the axis read off R + I (its largest column).
  const axis = Math.hypot(...sin) > 1e-9 ? sin : [0, 1, 2].map((j) => [0, 1, 2].map((i) => R[i][j] + (i === j ? 1 : 0)))
    .reduce((best, c) => (Math.hypot(...c) > Math.hypot(...best) ? c : best))
  const turned = angle < 1e-9 ? (s) => s : (s) => s.rotate((angle * 180) / Math.PI, [0, 0, 0], axis)
  return {
    place: (s) => turned(s).translate(...shift),
    point,
    vector,
    frame: (f) => frame(point(f.at), vector(f.z), vector(f.x)),
  }
}
// The frame against `f` (its z reversed), `gap` out from it along f's z: what goes against f's face.
const against = (f, gap = 0) => frame(f.at.map((v, i) => v + gap * f.z[i]), f.z.map((v) => -v), f.x)
// The world's own frame: onto(f, ORIGIN) brings a model's frame f to the origin, z up, x along x.
const ORIGIN = frame([0, 0, 0], [0, 0, 1], [1, 0, 0])

// A moving part of an assembly, turned by the viewer: its bodies turn about the axis through `origin` along `axis`,
// within `range` degrees from rest ([min, max]; null: endless, a wheel). `follows`: the name of another joint it turns
// with, by the same angle (two jaws geared together: the axis reversed turns it the other way); the viewer gives it no
// slider of its own. Marks the bodies with the joint (their
// `joints` path, outermost first: a joint inside another one moves with it) and adds the axis as a marker, a line from
// origin to origin + axis, that every later transform moves along with them: scripts/models.mjs reads it back in the
// final frame, so the joint is declared in the frame its bodies are built in.
const joint = (name, { origin, axis, range = null, follows = null }, list) => [
  ...bodies(list).map((b) => ({ ...b, joints: [name, ...(b.joints ?? [])] })),
  { shape: replicad.makeLine(origin, origin.map((v, i) => v + axis[i])), joint: { name, range, ...(follows && { follows }) }, joints: [] },
]

// What an assembly may be shown with or without (the gripper, the panels, the microphone): its bodies tagged with the
// option's name (`options`, outermost first), their joints, stretches and cables too. The viewer draws them when the
// option is on, off by default (its Options panel, the page's `?with=` list); the build renders the model with each
// option on besides (images/<model>+<option>.png).
const option = (name, list) => bodies(list).map((b) => ({ ...b, options: [name, ...(b.options ?? [])] }))

// The viewer's exploded view (its `exploded` switch, the model's VIEW.explode the gap): the bodies lifted `k` gaps above
// where they sit, added to a level they already have (the head on the lid: the lid's level, one more), their joints'
// axes too. Cables are hidden while exploded.
const level = (k, list) => bodies(list).map((b) => ({ ...b, level: (b.level ?? 0) + k }))

// Indexed mesh of a shape ({ vertices: flat xyz, triangles: flat vertex indices }): what the GLB and the STL hold
// (cached: scripts/mesh-cache.mjs).
// Tolerance: chord height in mm (holes print round), angular in radians; coarser for a light model (the site's hero).
const mesh = (shape, { tolerance = 0.01, angularTolerance = 0.1 } = {}) => shape.mesh({ tolerance, angularTolerance })

module.exports = { replicad, ready, log, sweep, silhouette, circles, body, bodies, dimension, diameter, place, copy, firstPoints, frame, onto, against, ORIGIN, joint, option, level, mesh }
