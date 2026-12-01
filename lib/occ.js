// VeezBot - veezbot.com
// The OpenCascade kernel (B-rep, through replicad) and the helpers that read and place its shapes. The kernel is a
// WASM module loaded once per process: kept on globalThis, the viewer's fresh re-require would otherwise reload it on
// every change.

const replicad = require('replicad')

const log = (...args) => console.log('[occ]', ...args)

const ready = () => {
  globalThis.__occ ??= (async () => {
    const started = Date.now()
    const oc = await require('replicad-opencascadejs')()
    replicad.setOC(oc)
    log(`kernel loaded in ${Date.now() - started} ms`)
    return oc
  })()
  return globalThis.__occ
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
const body = (shape, material = 'printed') => ({ shape, material })
const bodies = (list) => [].concat(list).flat(Infinity)
// A datasheet dimension of a model (its optional dimensions() export), drawn by the viewer: the distance from -> to,
// its line pushed by offset off the geometry. Points from the model's exported constants, never retyped.
const dimension = (name, from, to, offset = [0, 0, 0]) => ({ name, from, to, offset })
// A hole's or shaft's diameter: a dimension across it through its center, along the unit vector `across`.
const diameter = (name, center, size, across = [1, 0, 0]) => ({ ...dimension(`${name} Ø`,
  center.map((c, i) => c - (across[i] * size) / 2), center.map((c, i) => c + (across[i] * size) / 2)), kind: 'diameter' })
// Every transform consumes its shape (replicad deletes the original): place a copy to use a body twice.
const place = (list, fn) => bodies(list).map((b) => ({ ...b, shape: fn(b.shape) }))
const copy = (list) => place(list, (s) => s.clone())

// Indexed mesh of a shape ({ vertices: flat xyz, triangles: flat vertex indices }): what the viewer's GLB holds.
// Tolerance: chord height in mm (holes print round), angular in radians.
const mesh = (shape) => shape.mesh({ tolerance: 0.01, angularTolerance: 0.1 })

// Triangles of a shape, flat [x, y, z] x 3 per triangle: what the STL holds.
const triangles = (shape) => {
  const { vertices, triangles: indices } = mesh(shape)
  const out = new Float32Array(indices.length * 3)
  indices.forEach((v, i) => out.set(vertices.slice(3 * v, 3 * v + 3), 3 * i))
  return out
}

module.exports = { replicad, ready, log, sweep, silhouette, circles, body, bodies, dimension, diameter, place, copy, mesh, triangles }
