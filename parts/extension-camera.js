// VeezBot - veezbot.com
// Front extension holding the pan servo of the camera, shaft up on the robot's centerline. The servo slides in from
// the front and hangs by its ears under the extension. Units: mm.
// Frame: lib/chassis.js, its bottom face at z = 0 (it sits on the top plate).

const { body, diameter, dimension, place } = require('../lib/occ')
const { CHASSIS } = require('../lib/chassis')
const { clearanceHoles, clearanceRadius } = require('../lib/fasteners')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { rect, union } = require('../lib/shapes')
const servo = require('../hardware/servo-sg90')
const { extension, outline } = require('./extension-base')

const { SERVO_SG90 } = servo

const [LENGTH, DEPTH] = SERVO_SG90.body
const EAR_INSET = SERVO_SG90.ears.holeInset

// Pan axis: on the centerline, the servo's back face 4 mm ahead of the plate's front edge.
const BACK_X = CHASSIS.plate.min[0] - 4
const AXIS = [BACK_X - DEPTH / 2, CHASSIS.center[1]]
// Servo body along y, its shaft on the axis.
const Y0 = AXIS[1] - SERVO_SG90.shaft.at[0]
const Y1 = Y0 + LENGTH
const EAR_HOLES = [[AXIS[0], Y0 - EAR_INSET], [AXIS[0], Y1 + EAR_INSET]]

// The arms of the C reach past the ear holes by as much as the holes are inset in the ears.
const C_MIN = [BACK_X - DEPTH, Y0 - 2 * EAR_INSET]
const C_MAX = [CHASSIS.plate.min[0], Y1 + 2 * EAR_INSET]

const main = () => [body(extension(union([outline(), rect(C_MIN, C_MAX)]), [
  rect([C_MIN[0] - 1, Y0 - C], [BACK_X + C, Y1 + C]),
  ...clearanceHoles(SERVO_SG90.ears.size, EAR_HOLES),
]))]

// Puts a servo shape (hardware/servo-sg90.js frame) in place, its ears against the underside.
const placeServo = (shape) =>
  shape.rotate(90, [0, 0, 0], [0, 0, 1]).translate(BACK_X, Y0, -(SERVO_SG90.ears.z + SERVO_SG90.ears.thickness))

// The hardware it holds, in place (the viewer's ghosts, the assemblies).
const held = () => place(servo.main(), placeServo)

// Datasheet: the pan axis from the plate's front edge, the servo's slot and ear holes.
const dimensions = () => {
  const T = CHASSIS.plate.thickness
  const edge = CHASSIS.plate.min[0]
  return [
    dimension('pan axis', [AXIS[0], AXIS[1], T], [edge, AXIS[1], T], [0, 0, 4]),
    dimension('slot', [BACK_X + C, Y0 - C, T], [BACK_X - DEPTH - C, Y0 - C, T], [0, 0, 2]),
    dimension('slot', [BACK_X + C, Y0 - C, T], [BACK_X + C, Y1 + C, T], [0, 0, 2]),
    dimension('ear holes', [...EAR_HOLES[0], T], [...EAR_HOLES[1], T], [-DEPTH / 2 - 3, 0, 0]),
    diameter('ear hole', [...EAR_HOLES[1], T], 2 * clearanceRadius(SERVO_SG90.ears.size)),
  ]
}

const EXTENSION_CAMERA = { panAxis: AXIS, placeServo }

module.exports = { main, held, dimensions, EXTENSION_CAMERA }
