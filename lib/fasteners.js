// VeezBot - veezbot.com
// Metric fasteners (ISO dimensions) and the holes that take them. No thread: a plain shank at the nominal diameter.
// Convention: z = 0 is the bearing surface (the face the head or nut sits on), the shank goes towards -z.
// A countersunk head sits below z = 0, its top flush with the surface.
// Sketch-first: heads, shanks and washers are revolved (radius, z) profiles, hexes extruded; the hex socket is the one
// 3D cut (a hex in a revolved head). Holes for printed parts are radii: a part draws them in its own sketch.

const { draw } = require('replicad')
const { body, place } = require('./occ')
const { circle, extrudeZ, hexagon, minus, polygon, revolveZ } = require('./shapes')
const { HOLE_CLEARANCE, PRINT_CLEARANCE } = require('./print')

// d: nominal. socket: ISO 4762 (dk, k, s key, t depth). button: ISO 7380. countersunk: ISO 10642.
// nut: ISO 4032 (s across flats, m height). washer: ISO 7089 (d1, d2, h).
// tap: hole a screw cuts its own thread in (printed plastic). standoff: a male-female hex standoff's stud length.
const SIZES = {
  M2: {
    d: 2,
    socket: { dk: 3.8, k: 2, s: 1.5, t: 1 },
    button: { dk: 3.5, k: 1.1, s: 1.3, t: 0.7 },
    countersunk: { dk: 4.4, k: 1.2, s: 1.3, t: 0.8 },
    nut: { s: 4, m: 1.6 },
    washer: { d1: 2.2, d2: 5, h: 0.3 },
    tap: 1.7,
    standoff: { male: 4 },
  },
  'M2.5': {
    d: 2.5,
    socket: { dk: 4.5, k: 2.5, s: 2, t: 1.1 },
    button: { dk: 4.7, k: 1.3, s: 1.5, t: 0.9 },
    countersunk: { dk: 5.5, k: 1.5, s: 1.5, t: 0.9 },
    nut: { s: 5, m: 2 },
    washer: { d1: 2.7, d2: 6, h: 0.5 },
    tap: 2.2,
    standoff: { male: 6 },
  },
  M3: {
    d: 3,
    socket: { dk: 5.5, k: 3, s: 2.5, t: 1.3 },
    button: { dk: 5.7, k: 1.65, s: 2, t: 1 },
    countersunk: { dk: 6.72, k: 1.86, s: 2, t: 1.1 },
    nut: { s: 5.5, m: 2.4 },
    washer: { d1: 3.2, d2: 7, h: 0.5 },
    tap: 2.6,
    standoff: { male: 6 },
  },
  M4: {
    d: 4,
    socket: { dk: 7, k: 4, s: 3, t: 2 },
    button: { dk: 7.6, k: 2.2, s: 2.5, t: 1.3 },
    countersunk: { dk: 8.96, k: 2.48, s: 2.5, t: 1.5 },
    nut: { s: 7, m: 3.2 },
    washer: { d1: 4.3, d2: 9, h: 0.8 },
    tap: 3.5,
    standoff: { male: 8 },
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

// Built once per process for the same options, handed out as copies: an assembly holds the same screws many times,
// each slow to build (its thread).
const builtOnce = (make) => {
  const built = new Map()
  return (options) => {
    const key = JSON.stringify(options)
    if (!built.has(key)) built.set(key, make(options))
    const made = built.get(key)
    return { ...made, shape: made.shape.clone() }
  }
}

// head: 'socket' | 'button' | 'countersunk'. length: under the head (overall for countersunk, like ISO).
const screw = builtOnce(({ size, length, head = 'socket', material = 'stainless' }) => {
  const sp = spec(size)
  const headSpec = sp[head]
  if (!headSpec) throw new Error(`Unknown head "${head}"`)
  const shankTop = head === 'countersunk' ? -headSpec.k : 0
  return body(HEADS[head](headSpec, sp.d).fuse(shank(sp.d, length + shankTop).translateZ(shankTop)), material)
})

// Hex nut, bearing face at z = 0, going up: hex minus bore extruded, its corners cut by the ISO 30° chamfer cone (a
// revolved profile meeting the faces on the across-flats circle).
const nut = builtOnce(({ size, material = 'stainless' }) => {
  const { d, nut: { s, m } } = spec(size)
  const corner = s / Math.sqrt(3) + 0.01
  const rise = (corner - s / 2) * Math.tan(Math.PI / 6)
  const prism = extrudeZ(minus(hexagon(ORIGIN, s), [circle(ORIGIN, d / 2)]), 0, m)
  const cone = revolve([[0, 0], [s / 2, 0], [corner, rise], [corner, m - rise], [s / 2, m], [0, m]])
  return body(prism.intersect(cone), material)
})

const washer = ({ size, material = 'stainless' }) => {
  const { washer: { d1, d2, h } } = spec(size)
  return body(revolve([[d1 / 2, 0], [d2 / 2, 0], [d2 / 2, h], [d1 / 2, h]]), material)
}

// Hex standoff (brass), from z = 0 up to `length`, threaded (the bore at the nominal diameter, no thread). Female-female,
// or male-female (`male`): a stud on top (z = length up), through the board it carries into the next standoff's bore
// or a nut; the bore from below only, its depth the stud's.
const standoff = ({ size, length, male = false, material = 'gold' }) => {
  const { d, nut: { s }, standoff: { male: stud } } = spec(size)
  if (!male) return body(extrudeZ(minus(hexagon(ORIGIN, s), [circle(ORIGIN, d / 2)]), 0, length), material)
  const depth = Math.min(stud, length - 1)
  const hex = extrudeZ(minus(hexagon(ORIGIN, s), [circle(ORIGIN, d / 2)]), 0, depth)
    .fuse(extrudeZ(hexagon(ORIGIN, s), depth, length))
  return body(hex.fuse(extrudeZ(circle(ORIGIN, d / 2), length, length + stud)), material)
}
// The stud's length of a size's male-female standoffs.
const standoffStud = (size) => spec(size).standoff.male

// Screw lengths sold (under the head, overall for countersunk).
const LENGTHS = [3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 25, 30]
// The shortest sold length of at least `min` (the grip and enough thread to hold), at most `max` (what the hole takes).
const screwLength = (min, max = Infinity) => {
  const length = LENGTHS.find((l) => l >= min - 1e-6)
  if (!(length <= max + 1e-6)) throw new Error(`No screw length between ${min.toFixed(2)} and ${max.toFixed(2)} mm`)
  return length
}

// A fastener (screw, nut, washer: bearing face at z = 0, head or nut on +z) set with its bearing face at `at`, its
// head out towards `out`: one of the axes, '+x' ... '-z'.
const TURNS = {
  '+z': (s) => s,
  '-z': (s) => s.rotate(180, [0, 0, 0], [1, 0, 0]),
  '+x': (s) => s.rotate(90, [0, 0, 0], [0, 1, 0]),
  '-x': (s) => s.rotate(-90, [0, 0, 0], [0, 1, 0]),
  '+y': (s) => s.rotate(-90, [0, 0, 0], [1, 0, 0]),
  '-y': (s) => s.rotate(90, [0, 0, 0], [1, 0, 0]),
}
const fastenerAt = (fastener, at, out) => place(fastener, (s) => TURNS[out](s).translate(...at))

// Hole radii, drawn by the parts in their sketches.
const clearanceRadius = (size) => spec(size).d / 2 + HOLE_CLEARANCE
const tapRadius = (size) => spec(size).tap / 2
const counterboreRadius = (size, head = 'socket') => spec(size)[head].dk / 2 + PRINT_CLEARANCE
// Clearance holes of a size at [x, y] points, as drawings.
const clearanceHoles = (size, points) => points.map((p) => circle(p, clearanceRadius(size)))
// A countersunk screw's seat (90°) from a face at z = 0 into the part (+z), at [x, y]: the clearance hole above it is
// the part's own.
const countersink = (size, [x, y]) => {
  const [r0, r1] = [clearanceRadius(size), spec(size).countersunk.dk / 2 + PRINT_CLEARANCE]
  return revolveZ(polygon([[0, -1], [r1, -1], [r1, 0], [r0, r1 - r0], [0, r1 - r0]]), [x, y])
}

module.exports = { SIZES, screw, nut, washer, standoff, standoffStud, screwLength, fastenerAt, clearanceRadius, tapRadius, counterboreRadius, clearanceHoles, countersink }
