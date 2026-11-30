// VeezBot - veezbot.com
// Metric fasteners (ISO dimensions) and the holes that take them. No thread: a plain shank at the nominal diameter.
// Convention: z = 0 is the bearing surface (the face the head or nut sits on), the shank goes towards -z.
// A countersunk head sits below z = 0, its top flush with the surface.
// Sketch-first: heads, shanks and washers are revolved (radius, z) profiles, hexes extruded; the hex socket is the one
// 3D cut (a hex in a revolved head). Holes for printed parts are radii: a part draws them in its own sketch.

const { draw } = require('replicad')
const { body } = require('./occ')
const { circle, extrudeZ, hexagon, minus, polygon, revolveZ } = require('./shapes')
const { HOLE_CLEARANCE, PRINT_CLEARANCE } = require('./print')

// d: nominal. socket: ISO 4762 (dk, k, s key, t depth). button: ISO 7380. countersunk: ISO 10642.
// nut: ISO 4032 (s across flats, m height). washer: ISO 7089 (d1, d2, h).
// tap: hole a screw cuts its own thread in (printed plastic).
const SIZES = {
  M2: {
    d: 2,
    socket: { dk: 3.8, k: 2, s: 1.5, t: 1 },
    button: { dk: 3.5, k: 1.1, s: 1.3, t: 0.7 },
    countersunk: { dk: 4.4, k: 1.2, s: 1.3, t: 0.8 },
    nut: { s: 4, m: 1.6 },
    washer: { d1: 2.2, d2: 5, h: 0.3 },
    tap: 1.7,
  },
  'M2.5': {
    d: 2.5,
    socket: { dk: 4.5, k: 2.5, s: 2, t: 1.1 },
    button: { dk: 4.7, k: 1.3, s: 1.5, t: 0.9 },
    countersunk: { dk: 5.5, k: 1.5, s: 1.5, t: 0.9 },
    nut: { s: 5, m: 2 },
    washer: { d1: 2.7, d2: 6, h: 0.5 },
    tap: 2.2,
  },
  M3: {
    d: 3,
    socket: { dk: 5.5, k: 3, s: 2.5, t: 1.3 },
    button: { dk: 5.7, k: 1.65, s: 2, t: 1 },
    countersunk: { dk: 6.72, k: 1.86, s: 2, t: 1.1 },
    nut: { s: 5.5, m: 2.4 },
    washer: { d1: 3.2, d2: 7, h: 0.5 },
    tap: 2.6,
  },
  M4: {
    d: 4,
    socket: { dk: 7, k: 4, s: 3, t: 2 },
    button: { dk: 7.6, k: 2.2, s: 2.5, t: 1.3 },
    countersunk: { dk: 8.96, k: 2.48, s: 2.5, t: 1.5 },
    nut: { s: 7, m: 3.2 },
    washer: { d1: 4.3, d2: 9, h: 0.8 },
    tap: 3.5,
  },
}

const spec = (size) => {
  const s = SIZES[size]
  if (!s) throw new Error(`Unknown size "${size}", expected one of ${Object.keys(SIZES).join(', ')}`)
  return s
}

const ORIGIN = [0, 0]
const revolve = (outline) => revolveZ(polygon(outline), ORIGIN)

// Plain shank from z = 0 down to z = -length, 45° chamfer at the tip.
const shank = (d, length) => {
  const r = d / 2
  const c = Math.min(d * 0.15, length / 2)
  return revolve([[0, -length], [r - c, -length], [r, -length + c], [r, 0], [0, 0]])
}

// Hex key socket down from zTop, its drill point a cone.
const hexSocket = (s, t, zTop) => extrudeZ(hexagon(ORIGIN, s), zTop - t, zTop + 1)
  .fuse(revolve([[0, zTop - t - s / 2], [s / 2, zTop - t], [0, zTop - t]]))

const HEADS = {
  socket: ({ dk, k, s, t }) => {
    const c = k * 0.08
    return revolve([[0, 0], [dk / 2 - c, 0], [dk / 2, c], [dk / 2, k - c], [dk / 2 - c, k], [0, k]]).cut(hexSocket(s, t, k))
  },
  // Dome: a quarter ellipse, dk / 2 wide, k high.
  button: ({ dk, k, s, t }) => revolveZ(draw([0, 0]).lineTo([dk / 2, 0]).ellipseTo([0, k], dk / 2, k, 0, false, true).close(), ORIGIN)
    .cut(hexSocket(s, t, k)),
  countersunk: ({ dk, k, s, t }, d) =>
    revolve([[0, -k], [d / 2, -k], [dk / 2, -0.1], [dk / 2, 0], [0, 0]]).cut(hexSocket(s, t, 0)),
}

// head: 'socket' | 'button' | 'countersunk'. length: under the head (overall for countersunk, like ISO).
const screw = ({ size, length, head = 'socket', material = 'stainless' }) => {
  const sp = spec(size)
  const headSpec = sp[head]
  if (!headSpec) throw new Error(`Unknown head "${head}"`)
  const shankTop = head === 'countersunk' ? -headSpec.k : 0
  return body(HEADS[head](headSpec, sp.d).fuse(shank(sp.d, length + shankTop).translateZ(shankTop)), material)
}

// Hex nut, bearing face at z = 0, going up: hex minus bore extruded, its corners cut by the ISO 30° chamfer cone (a
// revolved profile meeting the faces on the across-flats circle).
const nut = ({ size, material = 'stainless' }) => {
  const { d, nut: { s, m } } = spec(size)
  const corner = s / Math.sqrt(3) + 0.01
  const rise = (corner - s / 2) * Math.tan(Math.PI / 6)
  const prism = extrudeZ(minus(hexagon(ORIGIN, s), [circle(ORIGIN, d / 2)]), 0, m)
  const cone = revolve([[0, 0], [s / 2, 0], [corner, rise], [corner, m - rise], [s / 2, m], [0, m]])
  return body(prism.intersect(cone), material)
}

const washer = ({ size, material = 'stainless' }) => {
  const { washer: { d1, d2, h } } = spec(size)
  return body(revolve([[d1 / 2, 0], [d2 / 2, 0], [d2 / 2, h], [d1 / 2, h]]), material)
}

// Hex standoff (brass), from z = 0 up to `length`, threads not modeled.
const standoff = ({ size, length, material = 'gold' }) => body(extrudeZ(hexagon(ORIGIN, spec(size).nut.s), 0, length), material)

// Hole radii, drawn by the parts in their sketches.
const clearanceRadius = (size) => spec(size).d / 2 + HOLE_CLEARANCE
const tapRadius = (size) => spec(size).tap / 2
const counterboreRadius = (size, head = 'socket') => spec(size)[head].dk / 2 + PRINT_CLEARANCE
// Clearance holes of a size at [x, y] points, as drawings.
const clearanceHoles = (size, points) => points.map((p) => circle(p, clearanceRadius(size)))

module.exports = { SIZES, screw, nut, washer, standoff, clearanceRadius, tapRadius, counterboreRadius, clearanceHoles }
