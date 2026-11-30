// VeezBot - veezbot.com
// N20 motor holder, screwed under the bottom plate: the motor goes in from the open face, the plate closes it. An
// ear on each side; once hung, the one facing the robot's middle takes a male-female standoff instead of a screw, the
// guard under the floor screwed on it (parts/body-floor-guard.js): the same part serves the four corners.
// Units: mm.
// Frame: face against the plate at z = 0, motor shaft along +y, rear of the motor can at y = 0.
// Sketch-first: block (chamfered octagon) and ears (with their holes) are top-view drawings; the cavity is front-view
// (x, z) D profiles extruded along y.

const { body, diameter, dimension, frame, place } = require('../lib/occ')
const { clearanceRadius } = require('../lib/fasteners')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { chamferedBox, circle, extrudeY, extrudeZ, minus, rect, roundedRect, union } = require('../lib/shapes')
const motor = require('../hardware/n20-motor')

const { N20_MOTOR } = motor

const WALL = 1.4
const END_WALL = 0.85
const LIP = 0.85 // end walls overlap the motor by this much, so it can't slide out
const CHAMFER = 1

// Flat ears, the screw head or the standoff's hex under them: far enough out for the hex's corners to clear the wall,
// no wider than they need (the drivers' wires pass by the inner ones), near enough the rear for the outer ones to
// leave the floors' column screw heads beside them free (both bodies, lib/body.js).
const EARS = { at: [[-10.2, 9.5], [10.2, 9.5]], radius: 3.3, thickness: 2, size: 'M2' }

const AXIS_Z = N20_MOTOR.flats / 2 // the motor's lower flat rests on the plate
const CAVITY_R = N20_MOTOR.diameter / 2 + C
const BODY_X = CAVITY_R + WALL
const BODY_TOP = N20_MOTOR.flats + C + WALL
const Y0 = -C - END_WALL
const Y1 = N20_MOTOR.length + C + END_WALL

// D section open to the plate, (x, z): round sides above the axis, straight below, flat top.
const dProfile = (radius, top) => union([
  circle([0, AXIS_Z], radius).intersect(rect([-radius, 0], [radius, top])),
  rect([-radius, -1], [radius, AXIS_Z]),
])

const cavity = () => {
  const [gw, gh] = N20_MOTOR.gearbox.size
  const gx = gw / 2 + C
  return [
    extrudeY(dProfile(CAVITY_R, N20_MOTOR.flats + C), -C, N20_MOTOR.canLength),
    extrudeY(roundedRect([-gx, -3], [gx, gh + C], N20_MOTOR.gearbox.cornerRadius + C), N20_MOTOR.canLength - C, N20_MOTOR.length + C),
    extrudeY(dProfile(N20_MOTOR.diameter / 2 - LIP, N20_MOTOR.flats - LIP), Y0 - 1, Y1 + 1),
  ]
}

// Both ears, reaching into the body, a hole of `holeRadius` in each.
const earsSketch = (holeRadius) => union(EARS.at.map(([x, y]) => {
  const edge = Math.sign(x) * (BODY_X - 0.01)
  return minus(union([circle([x, y], EARS.radius), rect([x, y - EARS.radius], [edge, y + EARS.radius])]), [circle([x, y], holeRadius)])
}))

const main = () => {
  const block = chamferedBox([-BODY_X, Y0, 0], [BODY_X, Y1, BODY_TOP], CHAMFER)
  const ears = extrudeZ(earsSketch(clearanceRadius(EARS.size)), 0, EARS.thickness)
  return [body(block.fuse(ears).cut(cavity().reduce((a, b) => a.fuse(b))))]
}

// What the plate and the assembly need: the screw holes and where the motor sits.
const MOTOR_MOUNT = {
  ears: { size: EARS.size, at: EARS.at, seat: EARS.thickness }, // seat: the screw head's bearing face, over the plate
  motor: { at: [0, 0, AXIS_Z] },
  height: BODY_TOP,
  footprint: { min: [-BODY_X, Y0], max: [BODY_X, Y1] }, // seen from its open face
  chamfer: CHAMFER, // its block's edges
  length: Y1, // shaft-side face
  shaft: frame([0, Y1, AXIS_Z], [0, 1, 0], [1, 0, 0]), // where the motor's shaft comes out, its way out
}

// Datasheet: the screw holes the plate drills, the motor axis height, the block.
const dimensions = () => {
  const [[ex0, ey], [ex1]] = EARS.at
  const t = EARS.thickness
  return [
    dimension('ear holes', [ex0, ey, t], [ex1, ey, t], [0, EARS.radius + 3, 0]),
    dimension('ears from rear', [ex1, 0, t], [ex1, ey, t], [EARS.radius + 3, 0, 0]),
    dimension('motor axis', [BODY_X, Y0, 0], [BODY_X, Y0, AXIS_Z], [3, 0, 0]),
    dimension('length', [-BODY_X, Y0, BODY_TOP], [-BODY_X, Y1, BODY_TOP], [-3, 0, 0]),
    dimension('width', [-BODY_X, Y0, BODY_TOP], [BODY_X, Y0, BODY_TOP], [0, -3, 0]),
    dimension('height', [-BODY_X, Y0, 0], [-BODY_X, Y0, BODY_TOP], [-3, -3, 0]),
    diameter('ear hole', [ex0, ey, t], 2 * clearanceRadius(EARS.size)),
    diameter('motor', [0, Y0, AXIS_Z], 2 * CAVITY_R),
  ]
}

// The hardware it holds, in place (the viewer's ghosts, the assemblies).
const held = () => place(motor.main(), (s) => s.translate(...MOTOR_MOUNT.motor.at))

module.exports = { main, held, dimensions, MOTOR_MOUNT }
