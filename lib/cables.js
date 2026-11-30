// VeezBot - veezbot.com
// Cables, shown where they run, not modeled for any part to fit: round wires (servo leads, jumper wires) and flat
// ribbons swept along a path through points, their corners bent round; the jumper wires' plug housings. Units: mm.
// A path is a list of [x, y, z] points; each corner is a bend of radius `bend` (smaller where the legs are short), or,
// `smooth`, the wire lies along a curve through every point, as a real one hangs between where it is held (each
// point is one: give one just past an end to set the way it leaves).
// A ribbon runs with its width along `across`, square to every leg of its path (it bends, it does not turn): a
// ribbon changing plane is two ribbons meeting at a fold.
// Wires and ribbons are drawn by the viewer (src/features/viewer/client/cables.js), not meshed here: a cable's body is
// its centerline, a compound of vertices that place() moves like any shape, and its section (`drawn`); a ribbon's
// across is a marker line beside it. Meshed, the swept wires were nine tenths of an assembly's file.

const { existsSync } = require('node:fs')
const { join, relative, resolve } = require('node:path')
const { ORIGIN, frame, onto, replicad } = require('./occ')

const ROOT = resolve(__dirname, '..')

// Every wire's diameter, jumper, servo lead or motor wire alike (a servo lead's wires side by side at its pitch).
const WIRE_DIAMETER = 1
const WIRE_STEP = WIRE_DIAMETER + 0.15 // two wires' centers side by side, or on two levels
const WIRE_CLEAR = WIRE_DIAMETER / 2 + 0.15 // a wire's center from a face it runs along
// A heat-shrink sleeve over a splice, along x or z.
const SLEEVE = { radius: 0.9, length: 3 }

const sub = (a, b) => a.map((v, i) => v - b[i])
const add = (a, b) => a.map((v, i) => v + b[i])
const scale = (a, k) => a.map((v) => v * k)
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]
const norm = (a) => Math.hypot(...a)
const unit = (a) => scale(a, 1 / norm(a))

// The path without repeated points.
const clean = (points) => points.filter((p, i) => i === 0 || norm(sub(p, points[i - 1])) > 1e-6)

// The path's spine as points: straight legs, an arc at each corner tangent to both legs, sampled every ARC_STEP.
const ARC_STEP = (12 * Math.PI) / 180
const spine = (points, bend) => {
  const out = [points[0]]
  for (let i = 1; i < points.length - 1; i++) {
    const [a, c, b] = [points[i - 1], points[i], points[i + 1]]
    const [u, v] = [unit(sub(c, a)), unit(sub(b, c))]
    const turn = Math.acos(Math.max(-1, Math.min(1, dot(u, v)))) // between the legs' directions
    if (turn < 1e-3) continue
    // Tangent length d for radius r: d = r tan(turn / 2), at most 45 % of each leg.
    const d = Math.min(bend * Math.tan(turn / 2), 0.45 * norm(sub(c, a)), 0.45 * norm(sub(b, c)))
    const [p, q] = [sub(c, scale(u, d)), add(c, scale(v, d))]
    const r = d / Math.tan(turn / 2)
    const center = add(p, scale(unit(sub(v, scale(u, dot(u, v)))), r)) // from p, square to u, towards v
    const [e1, e2] = [unit(sub(p, center)), unit(sub(q, center))]
    const n = Math.max(2, Math.ceil(turn / ARC_STEP))
    // Slerp from p to q about the center (the arc spans `turn`).
    for (let k = 0; k <= n; k++) {
      const t = (k / n) * turn
      const dir = add(scale(e1, Math.sin(turn - t) / Math.sin(turn)), scale(e2, Math.sin(t) / Math.sin(turn)))
      out.push(add(center, scale(dir, r)))
    }
  }
  out.push(points[points.length - 1])
  return clean(out)
}

// The curve through the points: centripetal Catmull-Rom (no loops, little overshoot), sampled about every `step` mm,
// each sample's small corner then bent round like a leg's.
const curveSamples = (points, step = 1.5) => {
  const p = [sub(scale(points[0], 2), points[1]), ...points, sub(scale(points.at(-1), 2), points.at(-2))]
  const samples = [points[0]]
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]]
    const knot = (a, b) => Math.max(Math.sqrt(norm(sub(b, a))), 1e-4)
    const [t1, t2, t3] = [knot(p0, p1), knot(p1, p2), knot(p2, p3)].reduce((acc, d) => [...acc, (acc.at(-1) ?? 0) + d], [])
    const at = (t) => {
      const lerp = (a, b, ta, tb) => add(scale(a, (tb - t) / (tb - ta)), scale(b, (t - ta) / (tb - ta)))
      const [a1, a2, a3] = [lerp(p0, p1, 0, t1), lerp(p1, p2, t1, t2), lerp(p2, p3, t2, t3)]
      return lerp(lerp(a1, a2, 0, t2), lerp(a2, a3, t1, t3), t1, t2)
    }
    const n = Math.max(3, Math.ceil(norm(sub(p2, p1)) / step))
    for (let k = 1; k <= n; k++) samples.push(at(t1 + ((t2 - t1) * k) / n))
  }
  return samples
}
// The points with each corner replaced by four, `r` and 2 `r` before and after it (at most half a leg): a smooth
// curve through them keeps the legs straight (a wire laid flat along its way) and turns at about that radius.
const cornered = (points, r) => points.flatMap((p, i) => {
  if (!i || i === points.length - 1) return [p]
  const [a, b] = [sub(p, points[i - 1]), sub(points[i + 1], p)]
  const before = (k) => sub(p, scale(unit(a), Math.min(k * r, (k * norm(a)) / 4)))
  const after = (k) => add(p, scale(unit(b), Math.min(k * r, (k * norm(b)) / 4)))
  return [before(2), before(1), after(1), after(2)]
}).filter((p, i, all) => !i || norm(sub(p, all[i - 1])) > 1e-3)
const centerline = (points) => replicad.makeCompound(points.map((p) => replicad.makeVertex(p)))

// Round wire of `diameter` through the points: a body (its material: the caller's), drawn by the viewer. `edit`: its
// route as handRoutes() gives it, for the viewer's route tool: its corners and three axes ride along as markers (moved
// with it, scripts/models.mjs reads them back in the view's frame).
const wire = (path, { diameter = WIRE_DIAMETER, bend = 3, smooth = false, edit = null } = {}) => {
  const points = smooth ? clean(curveSamples(clean(path))) : clean(path)
  // Smooth: the samples' corners are small turns, each bent at a radius past the wire's.
  return { shape: centerline(spine(points, smooth ? Math.max(diameter, 1) * 1.5 : bend)), drawn: { kind: 'wire', radius: diameter / 2,
    ...(edit && { edit: { file: edit.file, key: edit.key, name: edit.name, hand: edit.hand } }) },
    ...(edit && { marks: [centerline(edit.path), centerline([[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]])] }) }
}

// Wire routes placed by hand in the viewer (its route tool, dev server only), saved in a JSON file beside the model's
// source (`dir`, `file`): { [key]: { [name]: path } }, `key` one per configuration whose wires differ. -> route(key,
// name, path): the corners to draw the wire through (the hand ones if saved, else `path`) and its `edit` for wire().
const handRoutes = (dir, file) => {
  const full = join(dir, file)
  const saved = existsSync(full) ? require(full) : {}
  const rel = relative(ROOT, full).split('\\').join('/')
  return (key, name, path) => {
    const hand = saved[key]?.[name]
    const corners = hand ?? path
    return { path: corners, edit: { file: rel, key, name, path: corners, hand: Boolean(hand) } }
  }
}

// Flat ribbon through the points, `width` along `across`, `thickness` square to it and to the path: a body, drawn by
// the viewer.
const ribbon = (path, { width = 16, thickness = 0.15, across, bend = 2 }) => {
  const points = spine(clean(path), bend)
  return { shape: centerline(points), marks: [replicad.makeLine(points[0], add(points[0], unit(across)))],
    drawn: { kind: 'ribbon', width, thickness }, material: 'ribbon' }
}

// Parallel wires through the same path, side by side along `across` (a servo lead), bodies: each offset by its share of
// `pitch`. Exact parallels when `across` is square to the path's plane. `across` may be one per point (a lead that
// turns over along its way, smooth). `tails`: each wire's own points past the path's end (wires parting to their
// pins), one wire with the lead's part: no joint.
const lead = (points, { count, pitch = WIRE_DIAMETER, across, diameter = WIRE_DIAMETER, bend = 3, smooth = false, tails = [] }) =>
  Array.from({ length: count }, (_, i) => {
    const acrossAt = (k) => unit(Array.isArray(across[0]) ? across[k] : across)
    const shifted = points.map((p, k) => add(p, scale(acrossAt(k), (i - (count - 1) / 2) * pitch)))
    return wire([...shifted, ...(tails[i] ?? [])], { diameter, bend, smooth })
  })

// A stretch of cable between two ends that move apart (a joint turns between them): not built here, the viewer
// draws it along a curve through its ends at every pose (src/features/viewer/client/cables.js), the fixed parts each
// side are wires and ribbons. An end: `at`, `out` (the way the stretch leaves it), `across` (a ribbon's width, the
// order of a lead's wires: as the part it meets), `bow` (the side its slack bulges out to), `joints` (the path it
// moves with, outermost first; none: fixed). Section: { kind: 'ribbon', width, thickness, material } or
// { kind: 'wires', count, pitch, diameter, materials }, and `slack`: its length past the ends' distance at rest (the
// viewer keeps the stretch that long, bulging out to the ends' bow). A ribbon's `flat: false`: it may bend within its
// own plane (a short fixed run, ends offset sideways), else it bends only across its flat. `reach`: how straight it
// leaves each end at least (default: a ribbon half its width, a lead 1.5 mm).
// Two markers, lines that every later transform moves: scripts/models.mjs reads them back in the final frame.
const span = (name, ends, { slack = 0, ...section }) => {
  const length = norm(sub(ends[0].at, ends[1].at)) + slack
  return ends.map(({ at, out, across, bow, joints = [] }, index) => ({
    shape: replicad.makeLine(at, add(at, unit(out))),
    marks: [replicad.makeLine(at, add(at, unit(across))), replicad.makeLine(at, add(at, unit(bow)))],
    joints,
    span: { name, index, ...(index === 0 && { ...section, length }) },
  }))
}

// Jumper wire plug housing (2.54 mm pitch, 14 mm long) pushed on a header pin: its open end at `at`, along +z (or +y:
// pushed on a lead lying along y).
const PLUG = { size: 2.54, length: 14 }
const plug = ([x, y, z], axis = 'z') => {
  const square = replicad.drawRoundedRectangle(PLUG.size - 0.1, PLUG.size - 0.1, 0.3)
  return axis === 'y' ? square.translate(x, z).sketchOnPlane('XZ', [0, y + PLUG.length, 0]).extrude(PLUG.length)
    : square.translate(x, y).sketchOnPlane('XY', [0, 0, z]).extrude(PLUG.length)
}

// A point moved by the transforms a shape would go through (`fn`: shape => shape).
const pointThrough = (point, fn) => {
  const { center } = fn(replicad.makeVertex(point)).boundingBox
  return center
}

// A splice's sleeve centered on `center`, along x or z.
const sleeve = (center, axis) => {
  const dir = axis === 'x' ? [1, 0, 0] : [0, 0, 1]
  return replicad.makeCylinder(SLEEVE.radius, SLEEVE.length, add(center, scale(dir, -SLEEVE.length / 2)), dir)
}

// A flat cable's stiff end, its connector's way: from `at` (the connector's mouth) out along `out`, as wide as the cable
// along `across`, STIFFENER thick and long. The cable runs straight through it.
const STIFFENER = { thickness: 0.8, length: 4 }
const stiffener = (at, out, across, width) => {
  const { thickness: t, length } = STIFFENER
  const box = replicad.makeBaseBox(length, width, t).translate(length / 2, 0, -t / 2)
  return onto(ORIGIN, frame(at, cross(unit(out), unit(across)), unit(out))).place(box)
}

module.exports = { handRoutes, WIRE_DIAMETER, WIRE_STEP, WIRE_CLEAR, SLEEVE, STIFFENER, sleeve, stiffener, cornered, wire, ribbon, lead, span, plug, PLUG, pointThrough, vector: { add, sub, scale, unit, cross, dot } }
