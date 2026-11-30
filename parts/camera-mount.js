// VeezBot - veezbot.com
// Camera holder that tilts: the IR camera is screwed under its floor, the tilt servo lies inside, its shaft out of
// the x = min face into the neck (parts/head-neck.js), a pivot screw on the opposite face.
// Units: mm.
// Frame: the camera's (hardware/camera-ir-175.js) seen from its back, floor bottom at z = 0.
// Built on the servo model, nothing retyped:
// - pocket: outline of the placed servo seen from above (lying on its side), offset by the print clearance, extruded;
// - lead notch: the servo's keepout, its outline extruded with the pocket's: the lead leaves it out of the open top;
// - ear screws: at the 2.5 mm circles found on the placed servo, one side-view sketch of circles extruded;
// - pivot: coaxial with the shaft found on the placed servo.

const { ORIGIN, body, circles, copy, diameter, dimension, frame, log, onto, place, silhouette } = require('../lib/occ')
const { SIZES, clearanceRadius, counterboreRadius, fastenerAt, nut, screw, screwLength, tapRadius } = require('../lib/fasteners')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { chamferedBox, circle, extrudeX, extrudeZ, union } = require('../lib/shapes')
const { STIFFENER, pointThrough, vector: { add } } = require('../lib/cables')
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
const EAR_SINK = SIZES[SERVO_SG90.ears.size].socket.k + 0.3 // ear screw heads below the face: the neck's cheek runs past it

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

const AXIS_Z = FLOOR + S_DEPTH / 2 // the tilt axis
// Puts a servo shape (hardware/servo-sg90.js frame) in place: its shaft on the tilt axis out of the x = min face, its
// case along +y.
const placeServo = onto(SERVO_SG90.seat, frame([SERVO_X - EARS.z, TILT_Y, AXIS_Z], [-1, 0, 0], [0, 1, 0])).place
// A nut on each camera screw between the camera and the floor: the gap the camera's ribbon can run in.
const CAMERA_GAP = SIZES[CAMERA_IR_175.holes.size].nut.m
const RIBBON_OVER = 1.5 // the ribbon and the lead over the y = max face

// Puts the camera (its own frame) in place: it hangs under the floor, on its spacer nuts, lens down.
const placeCamera = onto(CAMERA_IR_175.back, frame([CAM_L / 2, CAM_H / 2, -CAMERA_GAP], [0, 0, -1], [-1, 0, 0])).place

// Drawn on the floor, the servo resting on it: no clearance under it, open at the top.
const pocket = (placedBody) => extrudeZ(silhouette([placedBody, placeServo(servo.keepout())], 'XY', FLOOR)
  .offset(C, { lineJoinType: 'miter' }), FLOOR, TOP + 1)

// The servo's lead along the part: out of the notch's open top, flat on the top face (z = TOP) along y beside the
// camera's ribbon to the y = max edge, out along +z with the ribbon, its wires side by side along x. Straight out of
// the notch it ran into the neck's bar behind the head. -> { at, out, across, inside: its path }, in this part's frame.
const leadExit = () => {
  const { lead } = SERVO_SG90
  const [ax, ay, az] = pointThrough(lead.at, placeServo)
  const [[, y0], [, y1]] = placeServo(servo.keepout()).boundingBox.bounds
  const cy = (y0 + y1) / 2
  const [flat, over, back] = [TOP + 0.6, Y1 + RIBBON_OVER, TOP + 4] // back: room for a soft bend over the edge
  const inside = [[ax, ay, az], [ax, cy, az], [ax, cy, flat], [ax, over, flat], [ax, over, back]]
  return { at: inside.at(-1), out: [0, 0, 1], across: [1, 0, 0], inside }
}

// Holes along x, all in one side-view sketch of circles at their (y, z), extruded once.
const holesAlongX = (centers, radius, x0, x1) => extrudeX(union(centers.map((c) => circle(c, radius))), x0, x1)

// The ear holes found on the placed servo: their (y, z), their x the ears' body-side face.
const earHoles = (placed) => {
  const found = circles(placed, (c) => Math.abs(c.radius - EARS.holeDiameter / 2) < 1e-6)
  const x = Math.max(...found.map((c) => c.center[0]))
  const centers = [...new Map(found.map((c) => [c.center.slice(1).map((v) => v.toFixed(3)).join(), c.center.slice(1)])).values()]
  log(`camera-mount: ear holes found on the servo at x ${x.toFixed(2)}, (y, z) ${centers.map((c) => c.map((v) => v.toFixed(2)).join(' ')).join(' | ')}`)
  return { x, centers }
}

// Screws from the outer face, heads sunk, through the ears, biting in the wall past them.
const earScrews = (placed) => {
  const { x, centers } = earHoles(placed)
  return [
    holesAlongX(centers, counterboreRadius(EARS.size), X0 - 1, X0 + EAR_SINK),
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
  return [body(tools.reduce((part, tool) => part.cut(tool), chamferedBox([X0, Y0, 0], [X1, Y1, TOP], CHAMFER, { bottom: true })))]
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

// Its screws: the tilt servo's ears from the outer face; the camera's from the camera's side through its LED boards, its
// board, a spacer nut (CAMERA_GAP) and the part, nuts on the top.
const fasteners = () => {
  const { x, centers } = earHoles(placeServo(servo.model().body))
  const bearing = X0 + EAR_SINK
  const ear = screw({ size: EARS.size, length: screwLength(x + C - bearing + 3, x + C + EAR_TAP - bearing) })
  const { size } = CAMERA_IR_175.holes
  const plate = CAMERA_IR_175.thickness + CAMERA_IR_175.leds.thickness
  const cameraScrew = screw({ size, length: screwLength(TOP + CAMERA_GAP + plate + SIZES[size].nut.m + 0.5) })
  const cameraNut = nut({ size })
  const points = CAMERA_IR_175.holes.at.map(([hx, hy]) => [CAM_L - hx, hy]) // turned about y
  return [
    centers.map(([y, z]) => fastenerAt(copy(ear), [bearing, y, z], '-x')),
    points.flatMap((p) => [fastenerAt(copy(cameraScrew), [...p, -CAMERA_GAP - plate], '-z'), fastenerAt(copy(cameraNut), [...p, -CAMERA_GAP], '+z'),
      fastenerAt(copy(cameraNut), [...p, TOP], '+z')]),
  ]
}

// The hardware it holds, in place (the viewer's ghosts, the assemblies): servo, camera, screws.
const held = (horn = AS_HEAD.horn) => [place(servo.withHorn(horn), placeServo), place(camera.main({ leds: true }), placeCamera), fasteners()]

// As the compact robot's head (parts/head-neck.js), in the head frame: the tilt axis along y through the origin, the
// camera centered on the neck and standing above the axis, lens towards -x; the horn's arm turned to point back.
const MID_X = (X0 + X1) / 2
const AS_HEAD = {
  halfWidth: (X1 - X0) / 2,
  hornArm: SERVO_SG90.horn.arm.z.map((z) => SERVO_X - z - MID_X).sort((a, b) => a - b),
  bounds: { x: [-AXIS_Z, TOP - AXIS_Z], z: [Y0 - TILT_Y, Y1 - TILT_Y] },
  horn: { hornSides: 1, hornAngle: 90, hornCut: true },
  pivot: { size: EARS.size, depth: X1 - SERVO_X },
  // On the tilt axis, the part's y up, its z along x.
  place: onto(frame([MID_X, TILT_Y, AXIS_Z], [0, 1, 0], [0, 0, 1]), ORIGIN).place,
}

// The camera's ribbon along the part: out of its connector, round the camera's edge, up the gap between the camera
// and the floor (its spacer nuts' height, clear of them: they stand at the camera's sides), over the y = max face (over
// the servo) and on back past the top. -> { path, across, end: { at, out, across } }, in this part's frame.
const ribbonPath = () => {
  const { at, out, across } = CAMERA_IR_175.ribbon
  const start = pointThrough(at, placeCamera)
  const turned = pointThrough(add(at, across), placeCamera).map((v, i) => v - start[i])
  const [x, y, z] = start
  const edge = y + out[1] * STIFFENER.length // its stiff end straight out, past the camera's edge
  const [gap, over, back] = [-CAMERA_GAP / 2, Y1 + RIBBON_OVER, TOP + 2]
  const path = [start, [x, edge, z], [x, edge, gap], [x, over, gap], [x, over, back]]
  return { path, across: turned, end: { at: path.at(-1), out: [0, 0, 1], across: turned } }
}

// The held camera and tilt servo, placed; the camera's ribbon along the part; the tilt servo's lead out of it.
const CAMERA_MOUNT = { asHead: AS_HEAD, placeCamera, placeServo, ribbonPath, leadExit }

module.exports = { main, held, dimensions, CAMERA_MOUNT }
