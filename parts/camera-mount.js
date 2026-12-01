// VeezBot - veezbot.com
// Camera holder that tilts: the IR camera is screwed under its floor, the tilt servo lies inside, its shaft out of
// the x = min face into the camera yoke (parts/camera-u.js), a pivot screw on the opposite face.
// Units: mm.
// Frame: the camera's (hardware/camera-ir-175.js) seen from its back, floor bottom at z = 0.
// Built on the servo model, nothing retyped:
// - pocket: outline of the placed servo seen from above (lying on its side), offset by the print clearance, extruded;
// - ear screws: at the 2.5 mm circles found on the placed servo, one side-view sketch of circles extruded;
// - pivot: coaxial with the shaft found on the placed servo.

const { body, circles, diameter, dimension, log, place, silhouette } = require('../lib/occ')
const { clearanceRadius, tapRadius } = require('../lib/fasteners')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { chamferedBox, circle, extrudeX, extrudeZ, union } = require('../lib/shapes')
const camera = require('../hardware/camera-ir-175')
const servo = require('../hardware/servo-sg90')

const { CAMERA_IR_175 } = camera
const { SERVO_SG90 } = servo
const FLOOR = 1
const MARGIN = 0.9 // around the camera board
const TOP_ROOM = 0.5 // above the servo
const CHAMFER = 1
const TILT_Y = 0.45 // tilt axis, along x
const EAR_TAP = 6 // screw length biting in the wall past the ear

const [CAM_L, CAM_H] = CAMERA_IR_175.size
const [S_LENGTH, S_DEPTH] = SERVO_SG90.body
const EARS = SERVO_SG90.ears
const X0 = -MARGIN
const X1 = CAM_L + MARGIN
// Servo lying on its side: height along -x (housing flush with the x = min face), length along -y, depth along z.
const SERVO_X = X0 + SERVO_SG90.housing.top // its bottom face
const SERVO_Y = TILT_Y + SERVO_SG90.shaft.at[0] // its x = 0 end
const Y0 = SERVO_Y - S_LENGTH - EARS.length
const Y1 = CAM_H + MARGIN
const TOP = FLOOR + S_DEPTH + TOP_ROOM

// Puts a servo shape (hardware/servo-sg90.js frame) in place.
const placeServo = (shape) => shape.rotate(90, [0, 0, 0], [1, 0, 0]).rotate(-90, [0, 0, 0], [0, 0, 1])
  .translate(SERVO_X, SERVO_Y, FLOOR)
// Puts the camera (its own frame) in place: it hangs under the floor, lens down.
const placeCamera = (shape) => shape.rotate(180, [0, 0, 0], [0, 1, 0]).translate(CAM_L, 0, 0)

// Drawn on the floor, the servo resting on it: no clearance under it, open at the top.
const pocket = (placedBody) => extrudeZ(silhouette([placedBody, placeServo(servo.keepout())], 'XY', FLOOR)
  .offset(C, { lineJoinType: 'miter' }), FLOOR, TOP + 1)

// Holes along x, all in one side-view sketch of circles at their (y, z), extruded once.
const holesAlongX = (centers, radius, x0, x1) => extrudeX(union(centers.map((c) => circle(c, radius))), x0, x1)

// Screws from the outer face through the ears, biting in the wall past them. Their x: the ears' body-side face.
const earScrews = (placed) => {
  const found = circles(placed, (c) => Math.abs(c.radius - EARS.holeDiameter / 2) < 1e-6)
  const x = Math.max(...found.map((c) => c.center[0]))
  const centers = [...new Map(found.map((c) => [c.center.slice(1).map((v) => v.toFixed(3)).join(), c.center.slice(1)])).values()]
  log(`camera-mount: ear holes found on the servo at x ${x.toFixed(2)}, (y, z) ${centers.map((c) => c.map((v) => v.toFixed(2)).join(' ')).join(' | ')}`)
  return [
    holesAlongX(centers, clearanceRadius(EARS.size), X0 - 1, x + C),
    holesAlongX(centers, tapRadius(EARS.size), x + C - 0.01, x + C + EAR_TAP),
  ]
}

const pivot = (shaft) => {
  const [axis] = circles(shaft, (c) => Math.abs(c.radius - SERVO_SG90.shaft.diameter / 2) < 1e-6)
  const [, y, z] = axis.center
  log(`camera-mount: shaft axis found on the servo at y ${y.toFixed(3)} z ${z.toFixed(3)}`)
  return holesAlongX([[y, z]], tapRadius(EARS.size), SERVO_X, X1 + 0.01)
}

// Camera screws through the whole part, floor to top.
const cameraHoles = () => extrudeZ(union(CAMERA_IR_175.holes.at.map((p) => circle(p, clearanceRadius(CAMERA_IR_175.holes.size)))), -1, TOP + 1)

const main = () => {
  const { body: servoBody, shaft } = servo.model()
  const placedBody = placeServo(servoBody)
  const tools = [pocket(placedBody), ...earScrews(placedBody), pivot(placeServo(shaft)), cameraHoles()]
  return [body(tools.reduce((part, tool) => part.cut(tool), chamferedBox([X0, Y0, 0], [X1, Y1, TOP], CHAMFER)))]
}

// Datasheet: the camera holes (placed with the camera), the tilt axis from the bottom and the front face.
const dimensions = () => {
  const [[hx0, hy0], [, hy1], [hx1]] = CAMERA_IR_175.holes.at.map(([x, y]) => [CAM_L - x, y]) // turned about y
  const [ay, az] = [TILT_Y, FLOOR + S_DEPTH / 2]
  return [
    dimension('camera holes', [hx0, hy0, TOP], [hx1, hy0, TOP], [0, 0, 2]),
    dimension('camera holes', [hx0, hy0, TOP], [hx0, hy1, TOP], [0, 0, 2]),
    dimension('tilt axis', [X0, ay, 0], [X0, ay, az], [-3, 0, 0]),
    dimension('tilt axis', [X0, Y0, TOP], [X0, ay, TOP], [0, 0, 3]),
    dimension('span', [X0, Y1, TOP], [X1, Y1, TOP], [0, 3, 0]),
    diameter('camera hole', [hx1, hy1, TOP], 2 * clearanceRadius(CAMERA_IR_175.holes.size)),
    diameter('pivot', [X1, ay, az], 2 * tapRadius(EARS.size), [0, 1, 0]),
  ]
}

// The hardware it holds, in place (the viewer's ghosts, the assemblies).
const held = () => [place(servo.main({ hornSides: 1 }), placeServo), place(camera.main(), placeCamera)]

const CAMERA_MOUNT = {
  span: [X0, X1], // along the tilt axis
  tiltHornArm: SERVO_SG90.horn.arm.z.map((z) => SERVO_X - z).sort((a, b) => a - b), // x range of the servo's horn arm
  tiltAxis: [TILT_Y, FLOOR + S_DEPTH / 2], // y, z
  pivot: { size: EARS.size },
  placeServo,
  placeCamera,
}

module.exports = { main, held, dimensions, CAMERA_MOUNT }
