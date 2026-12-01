// VeezBot - veezbot.com
// Camera yoke: turned by the pan servo through the double horn in its bar, it carries the camera mount between its
// arms: the tilt servo's single horn in one arm, a pivot screw through the other.
// Units: mm.
// Frame: the camera mount's (parts/camera-mount.js), as assembled at rest.
// Sketch-first: bar and flat arms are chamfered boxes, each arm's round end + spacer boss one revolved (x, r) profile
// on the tilt axis; horn pockets are side-view drawings extruded along their axis.

const { body, diameter, dimension } = require('../lib/occ')
const { clearanceRadius, counterboreRadius } = require('../lib/fasteners')
const { chamferedBox, circle, extrudeX, extrudeY, polygon, revolveX, stadium, union } = require('../lib/shapes')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { SERVO_SG90 } = require('../hardware/servo-sg90')
const { CAMERA_MOUNT } = require('./camera-mount')

const ARM = 4.3 // thickness along x
const HOUSING_GAP = 0.5 // between the pan servo's gear housing and the bar
const BAR_REACH = 15.85 // tilt axis to the bar's inner face: room for the mount's corners when it tilts
const END_RADIUS = 6.14
const CHAMFER = 1.5
const BOSS = { length: 1.48, taper: 1 } // spacer from the arm to the mount, radius shrinking by `taper`
const PIVOT_COUNTERBORE = 2

const { hub, arm } = SERVO_SG90.horn
// The bar holds the pan horn's arm in its inner face and stands on the servo's housing: its thickness follows.
const BAR = arm.z[1] - SERVO_SG90.housing.top - HOUSING_GAP
const [MX0, MX1] = CAMERA_MOUNT.span
const [AY, AZ] = CAMERA_MOUNT.tiltAxis
const MID_X = (MX0 + MX1) / 2
const Z0 = AZ - END_RADIUS
const Z1 = AZ + END_RADIUS
const Y_IN = AY - BAR_REACH
const Y_OUT = Y_IN - BAR
const X0 = MX0 - BOSS.length - ARM // outer face of the arm on the tilt servo side
const X1 = MX1 + BOSS.length + ARM
const HORN_RADII = [hub.diameter / 2 + C, arm.tipDiameter / 2 + C]

// One arm, on the tilt servo side (the other is its mirror): flat arm, round end chamfered outside, spacer boss.
const sideArm = () => chamferedBox([X0, Y_OUT, Z0], [X0 + ARM, AY, Z1], CHAMFER, { top: true, bottom: true })
  .fuse(revolveX(polygon([
    [X0, 0], [X0, END_RADIUS - CHAMFER], [X0 + CHAMFER, END_RADIUS], [X0 + ARM, END_RADIUS],
    [MX0, END_RADIUS - BOSS.taper], [MX0, 0],
  ]), [AY, AZ]))

// Single horn of the tilt servo, in a pocket from the arm's outer face to past the horn's arm, its hub through.
const tiltHorn = () => [
  extrudeX(stadium([AY, AZ], [AY - arm.length, AZ], ...HORN_RADII), X0 - 1, CAMERA_MOUNT.tiltHornArm[1] + C),
  extrudeX(circle([AY, AZ], HORN_RADII[0]), X0 - 1, MX0 + 1),
]

// Double horn of the pan servo, set in the bar's inner face, its hub through.
const panHorn = () => [
  extrudeY(union([-1, 1].map((s) => stadium([MID_X, AZ], [MID_X + s * arm.length, AZ], ...HORN_RADII))), Y_IN - arm.thickness, Y_IN + 1),
  extrudeY(circle([MID_X, AZ], HORN_RADII[0]), Y_OUT - 1, Y_IN + 1),
]

// Pivot screw into the mount, its head sunk in the arm.
const pivot = () => {
  const { size } = CAMERA_MOUNT.pivot
  return [
    extrudeX(circle([AY, AZ], clearanceRadius(size)), MX1 - 1 + 0.01, X1 + 0.01),
    extrudeX(circle([AY, AZ], counterboreRadius(size)), X1 - PIVOT_COUNTERBORE + 0.01, X1 + 0.01),
  ]
}

const main = () => {
  const arms = sideArm()
  const yoke = [arms.clone().mirror('YZ', [MID_X, 0, 0]), arms]
    .reduce((a, b) => a.fuse(b), chamferedBox([X0, Y_OUT, Z0], [X1, Y_IN, Z1], CHAMFER, { top: true, bottom: true }))
  return [body(yoke.cut([...tiltHorn(), ...panHorn(), ...pivot()].reduce((a, b) => a.fuse(b))))]
}

// Datasheet: room between the arms for the mount, arm and bar thickness, tilt axis to the bar.
const dimensions = () => [
  dimension('between arms', [X0 + ARM, Y_OUT, Z1], [X1 - ARM, Y_OUT, Z1], [0, 0, 3]),
  dimension('arm', [X0, Y_OUT, Z1], [X0 + ARM, Y_OUT, Z1], [0, 0, 3]),
  dimension('bar', [X0, Y_OUT, Z0], [X0, Y_IN, Z0], [-3, 0, 0]),
  dimension('tilt axis to bar', [X1, Y_IN, AZ], [X1, AY, AZ], [3, 0, 0]),
  dimension('height', [X1, Y_OUT, Z0], [X1, Y_OUT, Z1], [3, -3, 0]),
  diameter('pivot', [MX1, AY, AZ], 2 * clearanceRadius(CAMERA_MOUNT.pivot.size), [0, 1, 0]),
  diameter('counterbore', [X1, AY, AZ], 2 * counterboreRadius(CAMERA_MOUNT.pivot.size), [0, 0, 1]),
  diameter('horn hub', [X0, AY, AZ], 2 * HORN_RADII[0], [0, 1, 0]),
]

// Pan axis (along y), where the pan servo's horn sits: x, z.
const CAMERA_U = { panAxis: [MID_X, AZ], hornFace: Y_IN }

module.exports = { main, dimensions, CAMERA_U }
