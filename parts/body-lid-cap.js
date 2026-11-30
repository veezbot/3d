// VeezBot - veezbot.com
// Cap of the compact robot's lid (parts/body-lid.js, both versions): it covers the pan servo's ears resting on the
// lid, clamped by the two ear screws through it, the ears and the lid into the nuts under it; the servo's body above
// the ears and its gear housing come out of its top. Print it upside down, its top on the bed. Units: mm.
// Frame: on the pan axis (z), the lid's top face at z = 0, front towards -x.
// Built on the servo model, nothing retyped: the cap, its cavity and its top opening are outlines of the placed servo
// seen from above (at its ears, above them), offset or boxed; the ear screws at the 2.5 mm circles found on it.
// Sketch-first: the cap (its top edge chamfered) is an outline extruded once, every hole and pocket a top view
// extruded once.

const { body, circles, copy, diameter, dimension, place, silhouette } = require('../lib/occ')
const { BODY } = require('../lib/body')
const { SIZES, clearanceHoles, clearanceRadius, fastenerAt, screw, screwLength } = require('../lib/fasteners')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { chamferedPrism, extrudeZ, roundedRect, union } = require('../lib/shapes')
const servo = require('../hardware/servo-sg90')
const { BODY_LID } = require('./body-lid')

const { SERVO_SG90 } = servo
const EARS = SERVO_SG90.ears
const CAP = { wall: BODY.lid.capWall, roof: 2, chamfer: 1 }
const EAR_TOP = EARS.thickness
const TOP = EAR_TOP + C + CAP.roof

// Puts a servo shape (hardware/servo-sg90.js frame) in place: the pan servo, as the lid holds it.
const placeServo = (shape) => BODY_LID.placeServo(shape).translate(-BODY.panAxis[0], -BODY.panAxis[1], -BODY_LID.top)

// The placed servo's outline seen from above, between two heights.
const BAND = 100
const outlineBetween = (placedBody, z0, z1) =>
  silhouette(placedBody.clone().intersect(extrudeZ(roundedRect([-BAND, -BAND], [BAND, BAND], 1), z0, z1)), 'XY', z0)

const earPoints = (placedBody) => circles(placedBody, (c) => Math.abs(c.radius - EARS.holeDiameter / 2) < 1e-6 &&
  Math.abs(c.center[2]) < 1e-6).map((c) => c.center.slice(0, 2))

const main = () => {
  const placedBody = placeServo(servo.model().body)
  const ears = earPoints(placedBody)
  const atEars = outlineBetween(placedBody, 0.1, EAR_TOP - 0.1) // body and ears
  const above = outlineBetween(placedBody, EAR_TOP + 0.1, EAR_TOP + BAND) // body and gear housing
  // The box around body and ears, grown by clearance and wall, its corners rounded as much.
  const [[x0, y0], [x1, y1]] = atEars.boundingBox.bounds
  const grow = C + CAP.wall
  const cap = chamferedPrism((inset) => roundedRect([x0 - grow + inset, y0 - grow + inset], [x1 + grow - inset, y1 + grow - inset], grow - inset),
    0, TOP, { top: CAP.chamfer })
  const tools = [
    extrudeZ(atEars.offset(C, { lineJoinType: 'miter' }), -1, EAR_TOP + C),
    extrudeZ(above.offset(C, { lineJoinType: 'miter' }), EAR_TOP, TOP + 1),
    extrudeZ(union(clearanceHoles(EARS.size, ears)), -1, TOP + 1),
  ].reduce((a, b) => a.fuse(b))
  return [body(cap.cut(tools))]
}

// Its screws: the pan servo's ears, from its top through the lid, into the nuts under it (parts/body-lid.js).
const fasteners = () => {
  const { m } = SIZES[EARS.size].nut
  const earScrew = screw({ size: EARS.size, length: screwLength(TOP + BODY_LID.top + m + 0.5) })
  return earPoints(placeServo(servo.model().body)).map((p) => fastenerAt(copy(earScrew), [...p, TOP], '+z'))
}

// The hardware it holds, in place (the viewer's ghosts): the pan servo, its screws.
const held = () => [place(servo.withHorn(BODY_LID.horn), placeServo), fasteners()]

// Datasheet: its height, the ear holes, its size around the ears.
const dimensions = () => {
  const [[ex0, ey0], [ex1, ey1]] = earPoints(placeServo(servo.model().body))
  const hy = SERVO_SG90.body[1] / 2 + C + CAP.wall
  return [
    dimension('height', [8, hy, 0], [8, hy, TOP], [0, 4, 0]),
    dimension('ear holes', [ex0, ey0, TOP], [ex1, ey1, TOP], [0, 0, 3]),
    dimension('width', [8, -hy, 0], [8, hy, 0], [6, 0, 0]),
    diameter('ear hole', [ex0, ey0, TOP], 2 * clearanceRadius(EARS.size)),
  ]
}

// What stands on the lid under the head: its top over the lid's top face (parts/head-neck.js).
const LID_CAP = { top: TOP }

module.exports = { main, held, dimensions, LID_CAP }
