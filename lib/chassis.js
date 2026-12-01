// VeezBot - veezbot.com
// Layout of the chassis, built on the axes of the Raspberry Pi 3 B+ it carries: the plates are its footprint plus
// margins, the frame holes sit on its centerline and on the axes of the plate's corner fillets.
// Frame of the Pi (hardware/rpi-3b-plus.js): origin at its PCB corner, plate bottom face at z = 0.
// Sketch-first: a plate is one top-view drawing (rounded outline minus the Pi and frame holes minus the part's own
// cuts), extruded once.

const { diameter, dimension } = require('./occ')
const { clearanceHoles, clearanceRadius } = require('./fasteners')
const { extrudeZ, minus, roundedRect } = require('./shapes')
const { RPI_3B_PLUS } = require('../hardware/rpi-3b-plus')

const BOARD = RPI_3B_PLUS
const [PI_L, PI_W] = BOARD.size
const CENTER = [PI_L / 2, PI_W / 2]

const THICKNESS = 3
const MARGIN = [3.5, 2] // around the Pi footprint
const CORNER_RADIUS = 3
const SIZE = [PI_L + 2 * MARGIN[0], PI_W + 2 * MARGIN[1]]
const MIN = [CENTER[0] - SIZE[0] / 2, CENTER[1] - SIZE[1] / 2]
const MAX = [CENTER[0] + SIZE[0] / 2, CENTER[1] + SIZE[1] / 2]

// Extension mounts: 2 per end on the corner fillets' axis, 1 per end further in.
const FILLET_AXIS_X = SIZE[0] / 2 - CORNER_RADIUS
const FRAME_SPREAD_Y = 10
const FRAME_INNER_X = 6
const FRAME_HOLES = [-1, 1].flatMap((side) => [
  [CENTER[0] + side * FILLET_AXIS_X, CENTER[1] - FRAME_SPREAD_Y],
  [CENTER[0] + side * FILLET_AXIS_X, CENTER[1] + FRAME_SPREAD_Y],
  [CENTER[0] + side * (FILLET_AXIS_X - FRAME_INNER_X), CENTER[1]],
])
const FRAME_HOLE_SIZE = 'M2'

// Bottom plate top face to top plate bottom face. The plates are held by standoffs on the Pi's mounting holes, the Pi
// hanging upside down under the top plate on spacers.
const PLATE_GAP = 44
const PI_SPACER = 2

// Where the bought parts and the holders go under / on the bottom plate. A motor mount's origin is its own (see
// parts/motor-mount.js); facing: the shaft side, -1 towards y = 0, 1 towards y = max. 4 motors, 4 wheels.
const MOTOR_OFFSET = [28.99, 4.75]
const MOTOR_MOUNTS = [
  { at: [CENTER[0] - MOTOR_OFFSET[0], CENTER[1] - MOTOR_OFFSET[1]], facing: -1 },
  { at: [CENTER[0] + MOTOR_OFFSET[0], CENTER[1] + MOTOR_OFFSET[1]], facing: 1 },
  { at: [CENTER[0] - MOTOR_OFFSET[0], CENTER[1] + MOTOR_OFFSET[1]], facing: 1 },
  { at: [CENTER[0] + MOTOR_OFFSET[0], CENTER[1] - MOTOR_OFFSET[1]], facing: -1 },
]
// Battery holder on the plate, its cells along x (holder's x turned to the chassis' y).
const BATTERY = { at: [CENTER[0], 7.9] }
// Motor drivers under the plate, one per side, upside down (turned 180° about y): the first one's origin corner, the
// second one is it turned half a turn around the plate's center.
const DRIVER = { at: [54.75, 6] }
const DRIVER_TURNS = [0, 180]

// A point of the first driver's layout, turned by `turn` degrees around the center.
const aroundCenter = (turn, [x, y]) => {
  const a = (turn * Math.PI) / 180
  const [dx, dy] = [x - CENTER[0], y - CENTER[1]]
  return [CENTER[0] + dx * Math.cos(a) - dy * Math.sin(a), CENTER[1] + dx * Math.sin(a) + dy * Math.cos(a)]
}

// Rounded plate with the Pi and frame holes, minus `cuts` (drawings of the part's own holes and slots).
const plate = (cuts = []) => extrudeZ(minus(roundedRect(MIN, MAX, CORNER_RADIUS), [
  ...clearanceHoles(BOARD.holes.size, BOARD.holes.at),
  ...clearanceHoles(FRAME_HOLE_SIZE, FRAME_HOLES),
  ...cuts,
]), 0, THICKNESS)

// A plate's datasheet: outline, thickness, the Pi hole pattern, the frame holes the extensions screw on.
const plateDimensions = () => {
  const [x0, y0] = MIN
  const [x1, y1] = MAX
  const T = THICKNESS
  const [[px0, py0], [px1], [, py1]] = BOARD.holes.at
  const [[fx, fy0], [, fy1], [fxIn]] = FRAME_HOLES
  return [
    dimension('plate', [x0, y0, 0], [x1, y0, 0], [0, -5, 0]),
    dimension('plate', [x1, y0, 0], [x1, y1, 0], [5, 0, 0]),
    dimension('thickness', [x1, y1, 0], [x1, y1, T], [4, 4, 0]),
    dimension('Pi holes', [px0, py1, T], [px1, py1, T], [0, 0, 3]),
    dimension('Pi holes', [px1, py0, T], [px1, py1, T], [0, 0, 3]),
    dimension('frame holes', [fx, fy0, T], [fx, fy1, T], [x0 - fx - 3, 0, 0]),
    dimension('frame ends', [fx, fy1, T], [2 * CENTER[0] - fx, fy1, T], [0, y1 - fy1 + 3, 0]),
    dimension('frame inner', [fx, CENTER[1], T], [fxIn, CENTER[1], T], [0, fy0 - CENTER[1] - 3, 0]),
    diameter('Pi hole', [px1, py0, T], 2 * clearanceRadius(BOARD.holes.size)),
    diameter('frame hole', [fx, fy0, T], 2 * clearanceRadius(FRAME_HOLE_SIZE)),
  ]
}

const CHASSIS = {
  board: BOARD,
  center: CENTER,
  plate: { size: SIZE, min: MIN, max: MAX, thickness: THICKNESS, cornerRadius: CORNER_RADIUS, gap: PLATE_GAP },
  piSpacer: PI_SPACER,
  frameHoles: { size: FRAME_HOLE_SIZE, at: FRAME_HOLES },
  motorMounts: MOTOR_MOUNTS,
  battery: BATTERY,
  driver: DRIVER,
  driverTurns: DRIVER_TURNS,
}

module.exports = { CHASSIS, plate, plateDimensions, aroundCenter }
