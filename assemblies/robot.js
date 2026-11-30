// VeezBot - veezbot.com
// The whole robot: chassis plates on standoffs, motors and wheels, battery, driver, Raspberry Pi upside down between
// the plates, pan / tilt camera.
// Units: mm. Frame: lib/chassis.js (Raspberry Pi axes) lifted so that the wheels stand on z = 0, front towards -x.
// A body built once is copied for each place it goes (a transform consumes its shape).

const { copy, place } = require('../lib/occ')
const { CHASSIS } = require('../lib/chassis')
const { standoff } = require('../lib/fasteners')
const parts = (name) => require(`../parts/${name}`)
const hardware = (name) => require(`../hardware/${name}`)

const { MOTOR_MOUNT } = parts('motor-mount')
const { EXTENSION_CAMERA } = parts('extension-camera')
const { CAMERA_MOUNT } = parts('camera-mount')
const { CAMERA_U } = parts('camera-u')
const { SERVO_SG90 } = hardware('servo-sg90')
const { WHEEL_28 } = hardware('wheel-28')

const [CX, CY] = CHASSIS.center
const T = CHASSIS.plate.thickness
const TOP_Z = T + CHASSIS.plate.gap // top plate bottom face
const WHEEL_GAP = 0.5 // between the motor mount and the rim
// The mounts hang under the bottom plate: its bottom face stands this high above the ground.
const GROUND_CLEARANCE = WHEEL_28.radius + MOTOR_MOUNT.motor.at[2]

// Transforms as functions of a shape, applied in order (degrees, about axes through the origin or `at`).
const rx = (a) => (s) => s.rotate(a, [0, 0, 0], [1, 0, 0])
const ry = (a) => (s) => s.rotate(a, [0, 0, 0], [0, 1, 0])
const rz = (a, at = [0, 0, 0]) => (s) => s.rotate(a, at, [0, 0, 1])
const mv = (x, y, z) => (s) => s.translate(x, y, z)
const moved = (bodies, ...fns) => place(bodies, (s) => fns.reduce((acc, fn) => fn(acc), s))

// Motor mount, its motor and wheel, hanging under the plate (mount upside down, shaft to `facing`).
const drive = (built, { at: [x, y], facing }) => {
  const shaftY = MOTOR_MOUNT.length + WHEEL_GAP
  const local = [
    copy(built.mount),
    moved(copy(built.motor), mv(...MOTOR_MOUNT.motor.at)),
    moved(copy(built.wheel), rz(180), rx(-90), mv(0, shaftY, MOTOR_MOUNT.motor.at[2])), // bore flat on the shaft's
  ]
  return moved(local, facing < 0 ? rx(180) : ry(180), mv(x, y, 0))
}

const bottomDeck = () => {
  const built = { mount: parts('motor-mount').main(), motor: hardware('n20-motor').main(), wheel: hardware('wheel-28').main() }
  const driver = hardware('l298n-mini').main()
  return [
    parts('plate-bottom').main(),
    CHASSIS.motorMounts.map((m) => drive(built, m)),
    CHASSIS.driverTurns.map((turn) => moved(copy(driver), ry(180), mv(...CHASSIS.driver.at, 0), rz(turn, [CX, CY, 0]))),
    moved(hardware('battery-holder-18650').main(), rz(90), mv(...CHASSIS.battery.at, T)),
  ]
}

// Under the top plate: spacers, the Pi upside down (turned about x, its holes stay put), standoffs down to the bottom
// plate.
const BOARD = CHASSIS.board
const PI_TOP = TOP_Z - CHASSIS.piSpacer // PCB face against the spacers
const piDeck = () => {
  const spacer = [standoff({ size: BOARD.holes.size, length: CHASSIS.piSpacer })]
  const post = [standoff({ size: BOARD.holes.size, length: PI_TOP - BOARD.thickness - T })]
  return [
    moved(hardware('rpi-3b-plus').main(), rx(180), mv(0, BOARD.size[1], PI_TOP)),
    BOARD.holes.at.map(([x, y]) => [moved(copy(spacer), mv(x, y, PI_TOP)), moved(copy(post), mv(x, y, T))]),
  ]
}

// Camera group in the camera mount's frame, turned so that its pan axis stands up and the lens looks to the front:
// mount x -> robot y, mount y -> robot z, mount z -> robot x. The pan servo's horn sits in the yoke's bar pocket, the
// pan axes line up.
const camera = () => {
  const group = [
    parts('camera-mount').main(),
    place(hardware('servo-sg90').main({ hornSides: 1 }), CAMERA_MOUNT.placeServo),
    place(hardware('camera-ir-175').main(), CAMERA_MOUNT.placeCamera),
    parts('camera-u').main(),
  ]
  const servoZ = -(SERVO_SG90.ears.z + SERVO_SG90.ears.thickness)
  const [ax, ay] = EXTENSION_CAMERA.panAxis
  const [ux, uz] = CAMERA_U.panAxis
  return moved(group, rx(90), rz(90), mv(ax - uz, ay - ux, servoZ + SERVO_SG90.horn.arm.z[1] - CAMERA_U.hornFace))
}

const front = () => [
  parts('extension-camera').main(),
  place(hardware('servo-sg90').main(), EXTENSION_CAMERA.placeServo),
  camera(),
]

const main = () => moved([
  bottomDeck(),
  piDeck(),
  moved(parts('plate-top').main(), mv(0, 0, TOP_Z)),
  moved(front(), mv(0, 0, TOP_Z + T)),
], mv(0, 0, GROUND_CLEARANCE))

module.exports = { main }
