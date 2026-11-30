// VeezBot - veezbot.com
// Neck of the compact robot's head: turned by the pan servo through the double horn under its bar, it holds the camera
// mount (parts/camera-mount.js) out in front between two cheeks: the tilt servo's horn in the left one, a pivot screw
// through the right one into the mount. Units: mm.
// Frame: on the pan axis (z), the lid's top face at z = 0, front towards -x, at rest.
// Sketch-first: bar and horn pockets are top views, the cheeks and their holes side views (x, z), each extruded once.
// Where the head goes: in front of the bar, low enough to keep it short, high enough that the head, turning about the
// tilt axis, clears the lid's cap and the bar.
// The head, in its head frame (CAMERA_MOUNT.asHead: tilt axis along y through the origin, lens towards -x, the tilt
// servo's shaft out of the y = min side): half width, the tilt horn's arm (y range), its box (x, z), the pivot screw.

const { body, diameter, dimension, place } = require('../lib/occ')
const { clearanceRadius, counterboreRadius, fastenerAt, screw, screwLength } = require('../lib/fasteners')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { circle, extrudeY, extrudeZ, minus, polygon, rect, stadium, union } = require('../lib/shapes')
const servo = require('../hardware/servo-sg90')
const { BODY_LID } = require('./body-lid')
const { LID_CAP } = require('./body-lid-cap')
const { CAMERA_MOUNT } = require('./camera-mount')
const { BODY } = require('../lib/body')

const { SERVO_SG90 } = servo
const { hub, arm } = SERVO_SG90.horn
const HEAD = CAMERA_MOUNT.asHead
const HOUSING_GAP = 0.5 // over the pan servo's gear housing
const ROOF = 1.5 // over the pan horn's arms
const BAR_RADIUS = 6
const BACK_ROUND = 2 // the bar's back corners, the cheeks' ends with them
const CHEEK = { gap: 1, thickness: 6, radius: 6 } // gap: to the head's side
const PIVOT = { boss: 4, counterbore: 2, bite: 3 } // boss: radius of the spacer across the gap, the only face rubbing the head
const HORN_RADII = [hub.diameter / 2 + C, arm.tipDiameter / 2 + C]
// Raised by this over the lid's cap so that the lens can look 30° down whatever the pan.
const LOOK_DOWN_ROOM = 3

// Pan servo heights over the lid: its ears rest on it.
const lift = (z) => z - SERVO_SG90.ears.z
const PAN_ARM = SERVO_SG90.horn.arm.z.map(lift)
const Z0 = lift(SERVO_SG90.housing.top) + HOUSING_GAP
const Z1 = PAN_ARM[1] + ROOF

// How far the head reaches from the tilt axis (it turns inside that radius): its bottom corners below the axis, its
// bottom back corner behind it. That reach below clears the lid's cap over the pan servo's ears, behind the bar.
const { x: [HX0, HX1], z: [HZ0] } = HEAD.bounds
const REACH = { below: Math.hypot(Math.max(-HX0, HX1), HZ0), back: Math.hypot(HX1, HZ0) }
const TX = -(BAR_RADIUS + REACH.back)
const TZ = LID_CAP.top + REACH.below + LOOK_DOWN_ROOM
const Y_IN = -(HEAD.halfWidth + CHEEK.gap)
const Y_OUT = Y_IN - CHEEK.thickness

// Puts a servo shape (hardware/servo-sg90.js frame) in place: the pan servo, as the lid holds it.
// The tilt horn, cut short, its arm along the cheek towards the bar's end (the whole arm, pointing back, stood out of
// the cheek).
const HORN_WALL = CHEEK.radius - HORN_RADII[0]
const BAR_END = (Z1 - Z0) / 2
const BAR_END_AT = [BAR_RADIUS - BAR_END, Z0 + BAR_END]
const TILT_ARM = servo.hornArm({ hornCut: true })
const TILT_WAY = Math.atan2(BAR_END_AT[1] - TZ, BAR_END_AT[0] - TX) // from +x (back), towards +z
const TILT_TIP = [TX + TILT_ARM.tipAt(C) * Math.cos(TILT_WAY), TZ + TILT_ARM.tipAt(C) * Math.sin(TILT_WAY)]
const TILT_RADII = [HORN_RADII[0], TILT_ARM.tipDiameter / 2 + C]
const TILT_HORN = { ...HEAD.horn, hornCut: true, hornAngle: HEAD.horn.hornAngle + (TILT_WAY * 180) / Math.PI }

const placePanServo = (shape) => BODY_LID.placeServo(shape).translate(-BODY.panAxis[0], -BODY.panAxis[1], -BODY_LID.top)

// Square ends: the cheeks go on down to its front and back faces.
const bar = () => extrudeZ(rect([-BAR_RADIUS, Y_OUT], [BAR_RADIUS, -Y_OUT]), Z0, Z1)
// A cheek seen from the side: round the tilt horn, as thick at its arm's tip as at its hub, then on straight down to
// the bar's back face, as high as the bar there, and to its front face's bottom edge, never under its underside.
const cheek = (y0, y1) => {
  const r = TILT_RADII[1] + HORN_WALL
  const tangent = ([px, pz], side) => {
    const [dx, dz] = [px - TILT_TIP[0], pz - TILT_TIP[1]]
    const a = Math.atan2(dz, dx) + side * Math.acos(r / Math.hypot(dx, dz))
    return [TILT_TIP[0] + r * Math.cos(a), TILT_TIP[1] + r * Math.sin(a)]
  }
  const [top, back, front] = [[BAR_RADIUS, Z1], [BAR_RADIUS, Z0], [-BAR_RADIUS, Z0]]
  return extrudeY(union([stadium([TX, TZ], TILT_TIP, CHEEK.radius, r), polygon([tangent(top, 1), top, back, front, tangent(front, -1)])]), y0, y1)
}

// What rounds the bar's back corners off, seen from above.
const backCorners = () => extrudeZ(union([-1, 1].map((s) => {
  const [x, y] = [BAR_RADIUS - BACK_ROUND, s * (-Y_OUT - BACK_ROUND)]
  return minus(rect([x, y], [BAR_RADIUS + 1, y + s * (BACK_ROUND + 1)]), [circle([x, y], BACK_ROUND)])
})), Z0 - 1, Z1 + 1)

// Pan horn's arms along y in the bar's underside, its hub through (the horn screw goes in from the top).
const panHorn = () => [
  extrudeZ(union([-1, 1].map((s) => stadium([0, 0], [0, s * arm.length], ...HORN_RADII))), Z0 - 1, PAN_ARM[1] + C),
  extrudeZ(circle([0, 0], HORN_RADII[0]), Z0 - 1, Z1 + 1),
]

// Tilt horn's arm towards the bar in the left cheek's inner face, its hub through.
const tiltHorn = () => [
  extrudeY(stadium([TX, TZ], TILT_TIP, ...TILT_RADII), HEAD.hornArm[0] - C, Y_IN + 1),
  extrudeY(circle([TX, TZ], HORN_RADII[0]), Y_OUT - 1, Y_IN + 1),
]

// Right cheek: a boss across the gap, the pivot screw through, its head sunk in the outer face.
const pivotCheek = () => cheek(-Y_IN, -Y_OUT).fuse(extrudeY(circle([TX, TZ], PIVOT.boss), HEAD.halfWidth, -Y_IN + 0.01))
const pivotHole = () => [
  extrudeY(circle([TX, TZ], clearanceRadius(HEAD.pivot.size)), HEAD.halfWidth - 1, -Y_OUT + 1),
  extrudeY(circle([TX, TZ], counterboreRadius(HEAD.pivot.size)), -Y_OUT - PIVOT.counterbore, -Y_OUT + 1),
]

const main = () => {
  const shape = [cheek(Y_OUT, Y_IN), pivotCheek()].reduce((a, b) => a.fuse(b), bar())
  const tools = [...panHorn(), ...tiltHorn(), ...pivotHole(), backCorners()].reduce((a, b) => a.fuse(b))
  return [body(shape.cut(tools))]
}

// Its screw: the pivot, its head in the counterbore, into the mount's tapped hole.
const fasteners = () => {
  const bearing = -Y_OUT - PIVOT.counterbore
  const length = screwLength(bearing - HEAD.halfWidth + PIVOT.bite, bearing - HEAD.halfWidth + HEAD.pivot.depth)
  return fastenerAt(screw({ size: HEAD.pivot.size, length }), [TX, bearing, TZ], '+y')
}

// The hardware it holds, in place (the viewer's ghosts, the assemblies): the pan servo it turns on, its screw.
const held = () => [place(servo.withHorn(BODY_LID.horn), placePanServo), fasteners()]

// Datasheet: the tilt axis from the pan axis and the lid, the bar's underside over the lid, the cheeks.
const dimensions = () => [
  dimension('tilt axis', [0, Y_OUT, TZ], [TX, Y_OUT, TZ], [0, 0, CHEEK.radius + 3]),
  dimension('tilt axis', [TX, Y_OUT, 0], [TX, Y_OUT, TZ], [-CHEEK.radius - 3, 0, 0]),
  dimension('bar underside', [BAR_RADIUS, 0, 0], [BAR_RADIUS, 0, Z0], [3, 0, 0]),
  dimension('cheek', [TX, Y_OUT, TZ + CHEEK.radius], [TX, Y_IN, TZ + CHEEK.radius], [0, 0, 3]),
  dimension('between cheeks', [TX, Y_IN, TZ + CHEEK.radius], [TX, -Y_IN, TZ + CHEEK.radius], [0, 0, 6]),
  diameter('pan hub', [0, 0, Z1], 2 * HORN_RADII[0], [0, 1, 0]),
  diameter('tilt hub', [TX, Y_OUT, TZ], 2 * HORN_RADII[0]),
]

// Where the head goes: its tilt axis in this frame, the head (CAMERA_MOUNT.asHead), the tilt servo's horn as it holds it.
const HEAD_NECK = { tiltAxis: [TX, 0, TZ], head: HEAD, tiltHorn: TILT_HORN }

module.exports = { main, held, fasteners, dimensions, HEAD_NECK }
