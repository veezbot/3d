// VeezBot - veezbot.com
// Plate extension, screwed on the front frame holes of the top plate: the base other front add-ons build on.
// Units: mm. Frame: lib/chassis.js, its bottom face at z = 0 (it sits on the top plate).

const { body, diameter, dimension } = require('../lib/occ')
const { CHASSIS } = require('../lib/chassis')
const { clearanceHoles, clearanceRadius } = require('../lib/fasteners')
const { extrudeZ, hullCircles, minus, rect, union } = require('../lib/shapes')

const THICKNESS = CHASSIS.plate.thickness
const BOSS_RADIUS = 2.5

// Front end: the frame holes of the plate's x = min end.
const FRONT_HOLES = CHASSIS.frameHoles.at.filter(([x]) => x < CHASSIS.center[0])
const ys = FRONT_HOLES.map(([, y]) => y)
const xs = FRONT_HOLES.map(([x]) => x)

// Bosses around the holes, their hull filled up to the plate's front edge.
const outline = () => union([
  hullCircles(FRONT_HOLES, BOSS_RADIUS),
  rect([CHASSIS.plate.min[0], Math.min(...ys) - BOSS_RADIUS], [Math.min(...xs), Math.max(...ys) + BOSS_RADIUS]),
])

// Extension from a drawing that contains outline(): the front holes go through it, then the part's own cuts.
const extension = (drawing, cuts = []) =>
  extrudeZ(minus(drawing, [...clearanceHoles(CHASSIS.frameHoles.size, FRONT_HOLES), ...cuts]), 0, THICKNESS)

const main = () => [body(extension(outline()))]

// Datasheet: its holes (the plate's front frame holes), its reach past the plate's edge, thickness.
const dimensions = () => {
  const [x, xIn] = [Math.min(...xs), Math.max(...xs)]
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)]
  const edge = CHASSIS.plate.min[0]
  return [
    dimension('holes', [x, y0, THICKNESS], [x, y1, THICKNESS], [0, 0, 3]),
    dimension('inner hole', [x, CHASSIS.center[1], THICKNESS], [xIn, CHASSIS.center[1], THICKNESS], [0, 0, 3]),
    dimension('edge to holes', [edge, y1 + BOSS_RADIUS, 0], [x, y1 + BOSS_RADIUS, 0], [0, 4, 0]),
    dimension('thickness', [edge, y0 - BOSS_RADIUS, 0], [edge, y0 - BOSS_RADIUS, THICKNESS], [-4, 0, 0]),
    diameter('hole', [x, y0, THICKNESS], 2 * clearanceRadius(CHASSIS.frameHoles.size)),
  ]
}

module.exports = { main, dimensions, outline, extension, THICKNESS }
