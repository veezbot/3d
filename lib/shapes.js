// VeezBot - veezbot.com
// Sketch-first building blocks: a feature is a 2D drawing, holes included, extruded or revolved once; 3D booleans only
// join features of different heights or directions (2D booleans are cheap, 3D ones are what makes the kernel slow).

const { draw, drawCircle, drawRectangle, drawRoundedRectangle } = require('replicad')

// Drawings. Corners in any order.
const rect = ([x0, y0], [x1, y1]) =>
  drawRectangle(Math.abs(x1 - x0), Math.abs(y1 - y0)).translate((x0 + x1) / 2, (y0 + y1) / 2)
const roundedRect = ([x0, y0], [x1, y1], radius) =>
  drawRoundedRectangle(Math.abs(x1 - x0), Math.abs(y1 - y0), radius).translate((x0 + x1) / 2, (y0 + y1) / 2)
const circle = ([x, y], radius) => drawCircle(radius).translate(x, y)
// Regular hexagon, a corner on +x (a nut, a hex key).
const hexagon = ([x, y], acrossFlats) => {
  const r = acrossFlats / Math.sqrt(3)
  return polygon(Array.from({ length: 6 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 3), y + r * Math.sin((i * Math.PI) / 3)]))
}
const polygon = ([first, ...rest]) => rest.reduce((pen, p) => pen.lineTo(p), draw(first)).close()
const union = (drawings) => drawings.reduce((a, b) => a.fuse(b))
const minus = (drawing, holes) => holes.reduce((a, b) => a.cut(b), drawing)

// Two circles and their outer tangents: rounded slot, tapered servo arm, gear housing. The tangent points are c + r n
// with n.(b - a) = ra - rb: n leans towards the small circle.
const stadium = ([ax, ay], [bx, by], ra, rb = ra) => {
  const d = Math.hypot(bx - ax, by - ay)
  const u = [(bx - ax) / d, (by - ay) / d]
  const p = [-u[1], u[0]]
  const cos = (ra - rb) / d
  const sin = Math.sqrt(1 - cos * cos)
  const n = (side) => [cos * u[0] + side * sin * p[0], cos * u[1] + side * sin * p[1]]
  const at = ([cx, cy], r, [nx, ny]) => [cx + r * nx, cy + r * ny]
  return draw(at([ax, ay], ra, n(1)))
    .lineTo(at([bx, by], rb, n(1)))
    .threePointsArcTo(at([bx, by], rb, n(-1)), at([bx, by], rb, u))
    .lineTo(at([ax, ay], ra, n(-1)))
    .threePointsArcTo(at([ax, ay], ra, n(1)), at([ax, ay], ra, [-u[0], -u[1]]))
    .close()
}

// Convex hull of circles of one radius (bosses around holes): the hull of their centers, offset round.
const hullCircles = (centers, radius) => {
  const pts = [...centers].sort(([ax, ay], [bx, by]) => ax - bx || ay - by)
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list) => list.reduce((h, p) => {
    while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop()
    return [...h, p]
  }, [])
  const hull = [...half(pts).slice(0, -1), ...half([...pts].reverse()).slice(0, -1)]
  if (hull.length < 3) return stadium(hull[0], hull[hull.length - 1], radius)
  return polygon(hull).offset(radius, { lineJoinType: 'round' })
}

// Sketch extruded between two levels along an axis. Sketch coordinates: (x, y) for z, (x, z) for y, (y, z) for x.
// The plane 'XZ' points -y: its sketch goes at y1. Origins as points: a number is an offset along the normal.
const extrudeZ = (drawing, z0, z1) => drawing.sketchOnPlane('XY', [0, 0, z0]).extrude(z1 - z0)
const extrudeY = (drawing, y0, y1) => drawing.sketchOnPlane('XZ', [0, y1, 0]).extrude(y1 - y0)
const extrudeX = (drawing, x0, x1) => drawing.sketchOnPlane('YZ', [x0, 0, 0]).extrude(x1 - x0)

// Solid of revolution around the vertical axis through [x, y], from a (radius, z) profile (radius >= 0).
const revolveZ = (profile, [x, y]) =>
  profile.translate(x, 0).sketchOnPlane('XZ', [0, y, 0]).revolve([0, 0, 1], { origin: [x, y, 0] })

// Solid of revolution around the line along x through [y, z], from an (x, radius) profile (radius >= 0).
const revolveX = (profile, [y, z]) =>
  profile.translate(0, y).sketchOnPlane('XY', [0, 0, z]).revolve([1, 0, 0], { origin: [0, y, z] })

// Box with its vertical edges and the edges of the chosen faces cut at 45° (FDM: a chamfer prints, a fillet underneath
// would need support): three views intersected, the top one an octagon, the side and front ones chamfered at the
// chosen faces. Not the kernel's chamfer: it fails once two chamfers eat a whole face (a bar as thin as 2 chamfers).
const chamferedBox = ([x0, y0, z0], [x1, y1, z1], c, { top = true, bottom = false } = {}) => {
  const [b, t] = [bottom ? c : 0, top ? c : 0]
  const side = (u0, u1) => polygon([[u0, z0 + b], [u0 + b, z0], [u1 - b, z0], [u1, z0 + b], [u1, z1 - t], [u1 - t, z1], [u0 + t, z1], [u0, z1 - t]]
    .filter(([u, z], i, all) => i === 0 || u !== all[i - 1][0] || z !== all[i - 1][1]))
  return extrudeZ(rect([x0, y0], [x1, y1]).chamfer(c), z0, z1)
    .intersect(extrudeX(side(y0, y1), x0 - 1, x1 + 1))
    .intersect(extrudeY(side(x0, x1), y0 - 1, y1 + 1))
}

// Prism of any outline with its top and / or bottom edges cut at 45°, by `top` and `bottom` mm: `outline(inset)` draws
// the outline shrunk by inset; a chamfer is a loft from the full outline to the shrunk one (outlines of the same make,
// so the loft pairs their edges).
const chamferedPrism = (outline, z0, z1, { top = 0, bottom = 0 } = {}) => {
  const at = (inset, z) => outline(inset).sketchOnPlane('XY', [0, 0, z])
  return [
    bottom && at(bottom, z0).loftWith(at(0, z0 + bottom)),
    top && at(0, z1 - top).loftWith(at(top, z1)),
  ].filter(Boolean).reduce((a, x) => a.fuse(x), extrudeZ(outline(0), z0 + bottom, z1 - top))
}

// Spur gear seen from above, its center at [x, y]: module m, `teeth` teeth, involute flanks (20° pressure angle)
// between the base and the tip circles, radial below the base circle down to the root (addendum m, dedendum 1.25 m).
// phase: the first tooth's axis, degrees from +x. Two gears mesh at m (t1 + t2) / 2 apart, a tooth of one facing a gap
// of the other on the line between their centers.
const PRESSURE_ANGLE = (20 * Math.PI) / 180
const spurGear = ([x, y], { module: m, teeth, phase = 0, samples = 6 }) => {
  const r = (m * teeth) / 2
  const [base, tip, root] = [r * Math.cos(PRESSURE_ANGLE), r + m, r - 1.25 * m]
  const inv = (a) => Math.tan(a) - a
  // Half the tooth's thickness at a radius, as an angle from its axis.
  const half = (radius) => Math.PI / (2 * teeth) + inv(PRESSURE_ANGLE) - inv(Math.acos(Math.min(1, base / Math.max(radius, base))))
  const from = Math.max(base, root)
  const radii = [...(root < base ? [root] : []), ...Array.from({ length: samples + 1 }, (_, i) => from + ((tip - from) * i) / samples)]
  const at = (radius, a) => [x + radius * Math.cos(a), y + radius * Math.sin(a)]
  const points = Array.from({ length: teeth }, (_, k) => {
    const a = (phase * Math.PI) / 180 + (2 * Math.PI * k) / teeth
    return [...radii.map((rr) => at(rr, a - half(rr))), ...[...radii].reverse().map((rr) => at(rr, a + half(rr)))]
  }).flat()
  return polygon(points)
}

module.exports = {
  spurGear,
  rect, roundedRect, circle, hexagon, polygon, union, minus, stadium, hullCircles,
  extrudeX, extrudeY, extrudeZ, revolveX, revolveZ, chamferedBox, chamferedPrism,
}
