// VeezBot - veezbot.com
// Holder for 2 18650 cells side by side, black plastic with metal contacts, on the bottom plate (pegs in its slits, a
// strap through its slots). Units: mm.
// Frame: cells along y, centered on y = 0, first wall at x = 0, floor bottom at z = 0.
// Sketch-first: the outer walls are one side-view (y, z) drawing with true arcs, extruded along x; floor (minus its wire
// holes), dividers, ends, pegs and contacts are top-view drawings.

const { draw } = require('replicad')
const { body, dimension } = require('../lib/occ')
const { circle, extrudeX, extrudeZ, minus, rect, union } = require('../lib/shapes')

const CELLS = 2
const BAY_WIDTH = 18.3 // the thin walls flex around the cell
const BAY_LENGTH = 75.4 // cell + contact springs
const WALL = 1.2
const FLOOR = 2
const END_HEIGHT = 21.5 // above the floor
const DIVIDER_HEIGHT = 12.2
const CONTACT = { width: 6.4, depth: 5, height: 15 } // spring and plate contacts at each end of a bay
const WIRE_HOLE = { y: 27.8, diameter: 2.8 }
const PEG = { size: [1.5, 0.3], y: 36.35, height: 3 }

const PITCH = BAY_WIDTH + WALL
const WIDTH = CELLS * PITCH + WALL
const HALF = BAY_LENGTH / 2
const BAYS = Array.from({ length: CELLS }, (_, i) => WALL + BAY_WIDTH / 2 + i * PITCH)
const PEGS = BAYS.flatMap((x) => [[x, -PEG.y], [x, PEG.y]])

// Outer wall top edge from the middle (y = 0) to the end wall, as [point, arc midpoint | undefined] steps: low in the
// middle to grab the cells, two smooth steps (concave arc then convex arc, radius R) up to the end walls.
const R = 3
const polar = ([cx, cy], a) => [cx + R * Math.cos(a), cy + R * Math.sin(a)]
const sCurve = ([ya, za], [yb, zb]) => {
  const [ca, cb] = [[ya, za + R], [yb, zb - R]]
  const m = [(ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2]
  const [ta, tb] = [Math.atan2(m[1] - ca[1], m[0] - ca[0]), Math.atan2(m[1] - cb[1], m[0] - cb[0])]
  return [[[ya, za]], [m, polar(ca, (-Math.PI / 2 + ta) / 2)], [[yb, zb], polar(cb, (tb + Math.PI / 2) / 2)]]
}
const HALF_EDGE = [
  [[0, 7]],
  ...sCurve([9, 7], [14.66, 11]),
  ...sCurve([21.6, 11], [25.2, DIVIDER_HEIGHT]),
  [[HALF - R, DIVIDER_HEIGHT]],
  [[HALF, DIVIDER_HEIGHT + R], polar([HALF - R, DIVIDER_HEIGHT + R], -Math.PI / 4)],
]

// From (-HALF, 0) up the end, along the mirrored half edge to the middle, the half edge to +HALF, down, closed.
const outerWallSketch = () => {
  const flip = ([y, z]) => [-y, z]
  const last = HALF_EDGE.length - 1
  let pen = draw([-HALF, 0]).lineTo(flip(HALF_EDGE[last][0]))
  for (let i = last; i > 0; i--) {
    const [to, mid] = [flip(HALF_EDGE[i - 1][0]), HALF_EDGE[i][1]]
    pen = mid ? pen.threePointsArcTo(to, flip(mid)) : pen.lineTo(to)
  }
  for (let i = 1; i <= last; i++) {
    const [to, mid] = HALF_EDGE[i]
    pen = mid ? pen.threePointsArcTo(to, mid) : pen.lineTo(to)
  }
  return pen.lineTo([HALF, 0]).close()
}

const main = () => {
  const wireHoles = BAYS.flatMap((x) => [-1, 1].map((s) => circle([x, s * WIRE_HOLE.y], WIRE_HOLE.diameter / 2)))
  const [pw, pd] = PEG.size
  const holder = [
    extrudeZ(minus(rect([0, -HALF - WALL], [WIDTH, HALF + WALL]), wireHoles), 0, FLOOR),
    ...[0, CELLS * PITCH].map((x0) => extrudeX(outerWallSketch(), x0, x0 + WALL).translateZ(FLOOR)),
    extrudeZ(union(Array.from({ length: CELLS - 1 }, (_, i) => rect([(i + 1) * PITCH, -HALF], [(i + 1) * PITCH + WALL, HALF]))),
      FLOOR, FLOOR + DIVIDER_HEIGHT),
    extrudeZ(union([-1, 1].map((s) => rect([0, s * HALF], [WIDTH, s * (HALF + WALL)]))), 0, FLOOR + END_HEIGHT),
    extrudeZ(union(PEGS.map(([x, y]) => rect([x - pw / 2, y - pd / 2], [x + pw / 2, y + pd / 2]))), -PEG.height, 0),
  ].reduce((a, b) => a.fuse(b))
  const contacts = BAYS.flatMap((x) => [-1, 1].map((s) =>
    rect([x - CONTACT.width / 2, s * HALF], [x + CONTACT.width / 2, s * (HALF - CONTACT.depth)])))
  return [body(holder, 'blackPlastic'), body(extrudeZ(union(contacts), FLOOR, FLOOR + CONTACT.height), 'stainless')]
}

// Datasheet: footprint, end wall height, the pegs the plate slots.
const dimensions = () => {
  const y = HALF + WALL
  const [[px0, py0], [, py1], [px1]] = PEGS
  return [
    dimension('width', [0, -y, 0], [WIDTH, -y, 0], [0, -4, 0]),
    dimension('length', [WIDTH, -y, 0], [WIDTH, y, 0], [4, 0, 0]),
    dimension('height', [0, -y, 0], [0, -y, FLOOR + END_HEIGHT], [-4, 0, 0]),
    dimension('pegs', [px0, py0, 0], [px0, py1, 0], [-px0 - 4, 0, 0]),
    dimension('pegs', [px0, py1, 0], [px1, py1, 0], [0, 4, 0]),
  ]
}

// What the plate needs: its footprint and the pegs to slot.
const BATTERY_HOLDER = {
  size: [WIDTH, BAY_LENGTH + 2 * WALL],
  floor: FLOOR,
  bays: { count: CELLS, at: BAYS, length: BAY_LENGTH },
  pegs: { size: PEG.size, at: PEGS },
}

module.exports = { main, dimensions, BATTERY_HOLDER }
