// VeezBot - veezbot.com
// Layout of the compact robot's body, on the axes of the Raspberry Pi 3 B+ (the longest board it takes): open, a floor
// and a lid on columns holding, bottom to top, the UPS board with its cells, the Pi, the pan servo hanging from the
// lid; motors and drivers under the floor. One column per Pi mounting hole carries the whole stack: a standoff screwed on the floor, the UPS, a standoff,
// the Pi (or the Zero adapter), a standoff, the lid; the head over the Pi's middle. Versions (layout()): the 2-cell UPS (hardware/ups-2s.js) on the Pi's pattern, or the 3-cell one (hardware/ups-3s.js) on its own: its columns from the floor carry a deck (parts/body-deck-3s.js), the
// Pi's columns go on from the deck up to the lid.
// Frame of the Pi (hardware/rpi-3b-plus.js): origin at its PCB corner, front of the robot towards -x, the floor's
// bottom face at z = 0.

const { RPI_3B_PLUS } = require('../hardware/rpi-3b-plus')
const { RPI_3A_PLUS } = require('../hardware/rpi-3a-plus')
const { RPI_ZERO_2W } = require('../hardware/rpi-zero-2w')
const { UPS_2S } = require('../hardware/ups-2s')
const { UPS_3S } = require('../hardware/ups-3s')
const { SERVO_SG90 } = require('../hardware/servo-sg90')
const { MOTOR_MOUNT } = require('../parts/motor-mount')
const { PCB_THICKNESS } = require('./raspberry-pi')
const { SIZES } = require('./fasteners')
const { PRINT_CLEARANCE } = require('./print')
const { roundedRect } = require('./shapes')
const { WIRE_CLEAR } = require('./cables')

const BOARD = RPI_3B_PLUS
const [PI_L, PI_W] = BOARD.size

// The USB and Ethernet ports of the B+ stand this far past its x = max edge.
const PORT_OVERHANG = 2.1
// Around the boards, the same on every side: on the y = max one the wires down to the floor (assemblies/compact/robot.js),
// one layer close along the edge (5 V, GND, the drivers' inputs, the servos' supply beside the line), the panels'
// inner face as close past it and what their smooth curves bulge out (BEND).
const BEND = 0.5
const ROOM = WIRE_CLEAR + WIRE_CLEAR + BEND
const WALL = 1.8 // the outline's margin past the boards: the panels' thickness (parts/body-panel-front.js, -back.js, -left.js, -right.js)
const CORNER_RADIUS = 6 // outside
const FLOOR = 3 // thick enough to tap the motor mount and driver screws into
const CAP_WALL = 1.8 // the lid cap around the pan servo's ears (parts/body-lid-cap.js)

// The Zero sits on an adapter in place of the larger boards, centered across them.
const ZERO_OFFSET = [0, (RPI_3A_PLUS.size[1] - RPI_ZERO_2W.size[1]) / 2]

// The stack, bottom to top. Spacers: standard M2.5 hex standoffs, male-female under a board (its stud through the
// board into the next standoff), female-female under what is screwed from the top (the lid, the 3-cell UPS's deck).
const UPS_SPACER = UPS_2S.below // 20: the holders' end blocks rest on the floor
const PI_SPACER = 6 // over the UPS's top parts
const LID_THICKNESS = 2.5

// The 3-cell UPS, cells up: its standoffs on the floor clear of the parts under it, the deck's over its cells (standard
// M2.5 lengths). Centered across the Pi, its rear edge flush with the B+'s ports: its front columns stand ahead of
// the Pi's PCB, clear of its standoffs on the deck. The Pi stands on the deck on its own columns.
const UPS_3S_SPACER = 6 // over 4 mm under it
const DECK_SPACER = 25 // over its cells (19.8)
const DECK_THICKNESS = 2.5
const UPS_3S_AT = [PI_L + PORT_OVERHANG - UPS_3S.size[0], (PI_W - UPS_3S.size[1]) / 2]

// Motor mounts under the floor (parts/motor-mount.js frame; facing: the shaft side, -1 towards y = 0, 1 towards
// y = max), back to back in pairs around the center, their shaft side flush with the outline, their wheels just
// outside it. 4 motors, 4 wheels.
const MOTOR_X = 29 // from the center
const DRIVER_Y = -22 // the first driver's origin corner, from the center
const MOTOR_FACING = [[-1, -1, -1], [1, 1, 1], [-1, 1, 1], [1, -1, -1]] // [x side, y side, facing]

// 20: over the jumper wires' plugs on the GPIO header (14 mm on its 2.5 mm base) and their wires bending over them
// (assemblies/compact/robot.js), clear of the B+'s USB and Ethernet ports, under the pan servo.
const LID_SPACER = 20

// The layout of one version of the body: the floor and the lid on the columns, the UPS and the Pi in view between them.
// ups3s: the 3-cell UPS on its own columns, a deck over it carrying the Pi.
const layout = ({ ups3s = false } = {}) => {
  const LEVELS = {}
  const UPS = ups3s ? UPS_3S : UPS_2S
  LEVELS.floorTop = FLOOR
  LEVELS.upsBottom = LEVELS.floorTop + (ups3s ? UPS_3S_SPACER : UPS_SPACER)
  LEVELS.upsTop = LEVELS.upsBottom + UPS.thickness
  if (ups3s) {
    LEVELS.deckBottom = LEVELS.upsTop + DECK_SPACER
    LEVELS.deckTop = LEVELS.deckBottom + DECK_THICKNESS
  }
  LEVELS.piBottom = (ups3s ? LEVELS.deckTop : LEVELS.upsTop) + PI_SPACER
  LEVELS.piTop = LEVELS.piBottom + PCB_THICKNESS
  LEVELS.lidBottom = LEVELS.piTop + LID_SPACER
  LEVELS.lidTop = LEVELS.lidBottom + LID_THICKNESS

  // Pan servo, shaft up towards the front, dropped in the lid from the top, its ears under the lid's cap. Its body
  // hangs over the Pi where every board keeps low: across (y) clear of the A+ / B+'s camera connector (y < 22.5) and of
  // the Zero's GPIO header (y > 37), over the middle: behind the shaft (+x) it stops short of the A+'s USB port (x 53).
  // Ahead, as far as the buzzer's sleeve under the lid (x < 24, parts/body-lid.js) lets it: the head over the front.
  const PAN_AXIS = [31, 30]

  const UPS_AT = ups3s ? UPS_3S_AT : [0, 0]
  // The boards (the Pi's PCB, the UPS's; at x = max the B+'s ports, past its edge), the room around them.
  const BOARDS = {
    min: [0, 0].map((v, i) => Math.min(v, UPS_AT[i])),
    max: [PI_L + PORT_OVERHANG, PI_W].map((v, i) => Math.max(v, UPS_AT[i] + UPS.size[i])),
  }
  const INNER = { min: BOARDS.min.map((v) => v - ROOM), max: BOARDS.max.map((v) => v + ROOM) }
  // The wires' lanes: the first layer's axis, close along the boards' y = max edge; along their front (x = min) edge,
  // the gripper's leads up from the floor.
  const WIRES = { edgeY: BOARDS.max[1] + WIRE_CLEAR, frontX: BOARDS.min[0] - WIRE_CLEAR }
  const OUTER = { min: INNER.min.map((v) => v - WALL), max: INNER.max.map((v) => v + WALL) }
  const CENTER = [(OUTER.min[0] + OUTER.max[0]) / 2, (OUTER.min[1] + OUTER.max[1]) / 2]

  // One slot for both cables from the head, the camera's ribbon and the tilt servo's lead: just behind the pan servo's
  // cap, across the lid's middle (the ribbon in its y = min part, then under the lid to the Pi's camera connector).
  const CAP_BACK = PAN_AXIS[0] + SERVO_SG90.shaft.at[0] + SERVO_SG90.ears.length + PRINT_CLEARANCE + CAP_WALL
  const CABLE_SLOT = { center: [CAP_BACK + 1 + 3, CENTER[1]], size: [6, 26] }

  // Motor drivers under the floor between the mounts, upside down (turned 180° about y): the origin corner of
  // the one on the y = 0 side (turn 0), the other one is it turned half a turn around the center.
  const DRIVER = { at: [CENTER[0] + 12.25, CENTER[1] + DRIVER_Y] }
  const motorOffset = [MOTOR_X, (OUTER.max[1] - OUTER.min[1]) / 2 - MOTOR_MOUNT.length]

  // A point of the y = 0 side driver's layout, turned by `turn` degrees around the center.
  const aroundCenter = (turn, [x, y]) => {
    const a = (turn * Math.PI) / 180
    const [dx, dy] = [x - CENTER[0], y - CENTER[1]]
    return [CENTER[0] + dx * Math.cos(a) - dy * Math.sin(a), CENTER[1] + dx * Math.sin(a) + dy * Math.cos(a)]
  }

  // A point of a motor mount's frame (parts/motor-mount.js), seen from above once the mount hangs under the floor:
  // turned 180° about x when its shaft faces y = 0, about y otherwise.
  const onMount = ({ at: [mx, my], facing }, [x, y]) => (facing < 0 ? [mx + x, my - y] : [mx - x, my + y])

  // The body's outline seen from above.
  const outline = () => roundedRect(OUTER.min, OUTER.max, CORNER_RADIUS)

  const PI_COLUMNS = { size: BOARD.holes.size, at: BOARD.holes.at } // the hole pattern every board and the 2-cell UPS share
  const UPS_COLUMNS = { size: UPS_3S.holes.size, at: UPS_3S.holes.at.map(([x, y]) => [x + UPS_AT[0], y + UPS_AT[1]]) }
  const FLOOR_COLUMNS = ups3s ? UPS_COLUMNS : PI_COLUMNS

  // Wire passages through the floor, one on each row of columns (drivers to the Pi and the UPS), centered on the
  // floor's length; shortened to stay clear of the standoffs (their hex corners and a margin).
  const WIRE_SLOT = { length: 30, width: 3 }
  const standoffRoom = SIZES[FLOOR_COLUMNS.size].nut.s / Math.sqrt(3) + 1
  const WIRE_SLOTS = [...new Set(FLOOR_COLUMNS.at.map(([, y]) => y))].map((y) => {
    const xs = FLOOR_COLUMNS.at.filter((p) => p[1] === y).map(([x]) => x)
    const half = Math.min(CENTER[0] - Math.min(...xs), Math.max(...xs) - CENTER[0]) - standoffRoom
    return { center: [CENTER[0], y], size: [Math.min(WIRE_SLOT.length, Math.floor(4 * half) / 2), WIRE_SLOT.width] }
  })

  return {
    board: BOARD,
    ups: { ...UPS, model: ups3s ? 'ups-3s' : 'ups-2s', at: UPS_AT }, // hardware/<model>.js, its min corner
    center: CENTER,
    inner: INNER,
    outer: OUTER,
    wall: WALL,
    wires: WIRES,
    cornerRadius: CORNER_RADIUS,
    floor: FLOOR,
    levels: LEVELS,
    // The lid on the Pi's columns.
    lid: { thickness: LID_THICKNESS, capWall: CAP_WALL, cableSlot: CABLE_SLOT, columns: PI_COLUMNS },
    columns: FLOOR_COLUMNS, // the floor's: the stack's bottom
    wireSlots: WIRE_SLOTS,
    // The 3-cell UPS's deck: on the UPS's columns, the Pi's on it; its outline the UPS's.
    deck: ups3s ? { thickness: DECK_THICKNESS, columns: UPS_COLUMNS, piColumns: PI_COLUMNS, min: UPS_AT, max: UPS_AT.map((v, i) => v + UPS.size[i]) } : null,
    spacers: ups3s ? { ups: UPS_3S_SPACER, deck: DECK_SPACER, pi: PI_SPACER, lid: LID_SPACER } : { ups: UPS_SPACER, pi: PI_SPACER, lid: LID_SPACER },
    zeroOffset: ZERO_OFFSET,
    panAxis: PAN_AXIS,
    panServoBottom: LEVELS.lidTop - SERVO_SG90.ears.z,
    motorMounts: MOTOR_FACING.map(([sx, sy, facing]) => ({ at: [CENTER[0] + sx * motorOffset[0], CENTER[1] + sy * motorOffset[1]], facing })),
    driver: DRIVER,
    driverTurns: [180, 0], // A, B: A on the floor slot's side (the only one, one driver), B on the y = 0 side
    aroundCenter,
    onMount,
    outline,
  }
}

// The versions: on the 2-cell UPS (assemblies/compact/robot.js), on the 3-cell one (assemblies/compact/open-3s.js).
const BODY = layout()
const BODY_3S = layout({ ups3s: true })

module.exports = { BODY, BODY_3S, layout }
