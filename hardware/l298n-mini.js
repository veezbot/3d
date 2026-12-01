// VeezBot - veezbot.com
// Mini dual H-bridge motor driver board (sold as "L298N mini", MX1508-type chip). Units: mm.
// Frame: PCB min corner at the origin, PCB bottom face at z = 0.
// Sketch-first: PCB outline minus its hole, capacitors and chip drawn and extruded.

const { body, diameter, dimension } = require('../lib/occ')
const { circle, extrudeZ, minus, rect, union } = require('../lib/shapes')

const SIZE = [24.5, 21]
const THICKNESS = 1.2
const HOLES = [[2, 12.55]]
const HOLE_DIAMETER = 3
const CAPACITORS = { at: [[8, 16], [14, 16]], diameter: 5, height: 5 }
const CHIP = { min: [9.68, 2], max: [14, 10.99], height: 1.3 }

const T = THICKNESS
const main = () => [
  body(extrudeZ(minus(rect([0, 0], SIZE), HOLES.map((p) => circle(p, HOLE_DIAMETER / 2))), 0, T), 'pcb'),
  body(extrudeZ(union(CAPACITORS.at.map((p) => circle(p, CAPACITORS.diameter / 2))), T, T + CAPACITORS.height), 'blackPlastic'),
  body(extrudeZ(rect(CHIP.min, CHIP.max), T, T + CHIP.height), 'blackPlastic'),
]

// Datasheet: board, its hole from the corner, the capacitors' top.
const dimensions = () => {
  const [[hx, hy]] = HOLES
  const [sx, sy] = SIZE
  return [
    dimension('board', [0, 0, 0], [sx, 0, 0], [0, -4, 0]),
    dimension('board', [sx, 0, 0], [sx, sy, 0], [4, 0, 0]),
    dimension('hole x', [0, hy, T], [hx, hy, T], [0, 0, 3]),
    dimension('hole y', [hx, 0, T], [hx, hy, T], [0, 0, 3]),
    diameter('hole', [hx, hy, T], HOLE_DIAMETER, [0, 1, 0]),
    dimension('height', [sx, 0, 0], [sx, 0, T + CAPACITORS.height], [4, -4, 0]),
  ]
}

// What a printed part needs to hold the board.
const L298N_MINI = {
  size: SIZE,
  thickness: THICKNESS,
  holes: { size: 'M2.5', diameter: HOLE_DIAMETER, at: HOLES },
}

module.exports = { main, dimensions, L298N_MINI }
