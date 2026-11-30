// VeezBot - veezbot.com
// Plate extension, screwed on the front frame holes of the top plate: the base other front add-ons build on.
// Units: mm. Frame: lib/chassis.js, its bottom face at z = 0 (it sits on the top plate).

const { body } = require('../lib/occ')
const { CHASSIS } = require('../lib/chassis')
const { clearanceHoles } = require('../lib/fasteners')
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

module.exports = { main, outline, extension, THICKNESS }
