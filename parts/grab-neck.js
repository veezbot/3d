// VeezBot - veezbot.com
// Neck of the gripper, made like the camera's (parts/head-neck.js): two cheeks the same on either side of the head
// (parts/grab-head.js), on the lift axis near its top, the lift servo's horn sunk in the -y one (its arm down), a pivot
// screw through the +y one into the head. A back plate joins them, as far behind the axis as the head reaches (its
// top swings back as the jaws lift), against the front face of the compact robot's floor, a tab under the floor across
// its width, held from below by a screw in its middle (parts/body-floor.js taps the hole) and by the floor's two front
// column screws, through it and the floor into the standoffs. Units: mm.
// Frame: the gripper's (parts/grab-head.js): the lift axis along y through the origin, front towards -x, z up.
// GRAB_NECK.place puts it on the floor (lib/body.js frame).
// Sketch-first: the cheeks are side views (x, z) extruded along y, the back plate a back view (y, z) along x, the tab a
// top view along z; holes drawn in each.

const { body, copy, diameter, dimension } = require('../lib/occ')
const { BODY } = require('../lib/body')
const { SIZES, clearanceHoles, clearanceRadius, counterboreRadius, fastenerAt, screw, screwLength } = require('../lib/fasteners')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { WIRE_DIAMETER } = require('../lib/cables')
const { circle, extrudeX, extrudeY, extrudeZ, minus, polygon, rect, roundedRect, stadium, union } = require('../lib/shapes')
const servo = require('../hardware/servo-sg90')
const { WHEEL_28 } = require('../hardware/wheel-28')
const { MOTOR_MOUNT } = require('./motor-mount')
const { GRAB_HEAD } = require('./grab-head')

const { SERVO_SG90 } = servo
const { hub } = SERVO_SG90.horn
const [HEAD_Y0, HEAD_Y1] = GRAB_HEAD.faces

const GAP = 1 // between the head and the neck: its faces, its back
const CHEEK = { thickness: 5, hub: 7, tip: 5 } // hub, tip: radii round the axis, round the horn's arm tip
const PLATE = 3 // the back plate
const PIVOT = { boss: 4, counterbore: 2, bite: 3 } // boss: radius of the spacer across the gap, the only face rubbing the head
const TAB = { thickness: 3, depth: 7.8 } // depth: under the floor from its front face, at least (it reaches past the front columns)
const MOUNT_ROOM = 5 // the tab stays this far from a motor mount's ear screw: the ear, the screw's head under it
const FLOOR_BITE = 2 // least thread in the floor
const COLUMN_BITE = 3.5 // in the standoff's thread, as parts/body-floor.js
const COLUMN_EDGE = 1 // the tab past a column screw's head
const NOTCH_FILLET = 1.5 // the corners of the tab's notches round the mount ears, inside and at their mouth
const TAB_CORNER = 1.5 // the tab's back corners, at the floor's sides
// The jaws over the ground at rest, on the small wheels: the floor's underside over the ground, as the robot stands.
const JAWS_OVER_GROUND = 2
const FLOOR_OVER_GROUND = WHEEL_28.radius + MOTOR_MOUNT.motor.at[2]
// The lift servo's travel from rest: up to 90 swings the jaws up; down to -20, the gripper's mechanical limit.
const LIFT_RANGE = [-20, 90]

const AXIS_HEIGHT = JAWS_OVER_GROUND - GRAB_HEAD.jawsAt[2] - FLOOR_OVER_GROUND // over the floor's underside
const FLOOR_Z = -AXIS_HEIGHT
// The head's top swings back as it lifts: the back plate, and the floor, past the circle its top back corner turns on.
const HEAD_REACH = Math.hypot(GRAB_HEAD.back, GRAB_HEAD.top)
const PLATE_X = [HEAD_REACH + GAP, HEAD_REACH + GAP + PLATE]
const FLOOR_FACE = PLATE_X[1]
const TAB_Z = [FLOOR_Z - TAB.thickness, FLOOR_Z]
const HORN_Y = [HEAD_Y0 - GAP - CHEEK.thickness, HEAD_Y0 - GAP]
const PIVOT_Y = [HEAD_Y1 + GAP, HEAD_Y1 + GAP + CHEEK.thickness]
const Y = [HORN_Y[0], PIVOT_Y[1]]
const TOP = CHEEK.hub

// Gripper frame -> floor frame (lib/body.js): the floor's front face on the back plate, the gripper centered across.
const OFFSET = [BODY.outer.min[0] - FLOOR_FACE, BODY.center[1], -FLOOR_Z]
const placeOnFloor = (shape) => shape.translate(...OFFSET)

// The floor's front columns (the nearest its face) in this frame: their screws go through the tab, the tab reaches past
// their heads, across and along.
const FRONT_X = Math.min(...BODY.columns.at.map(([x]) => x))
const FRONT_COLUMNS = BODY.columns.at.filter(([x]) => x === FRONT_X).map(([x, y]) => [x - OFFSET[0], y - OFFSET[1]])
const COLUMN_REACH = SIZES[BODY.columns.size].socket.dk / 2 + COLUMN_EDGE
const TAB_X = [FLOOR_FACE, Math.max(FLOOR_FACE + TAB.depth, ...FRONT_COLUMNS.map(([x]) => x + COLUMN_REACH))]
// The tab on to the floor's sides, cut round its corners (its outline).
const TAB_Y = [BODY.outer.min[1] - OFFSET[1], BODY.outer.max[1] - OFFSET[1]]

// The screw through the tab into the floor, from below: in its middle.
const FLOOR_SCREW = { size: 'M2', x: (TAB_X[0] + TAB_X[1]) / 2, y: [0] }
const floorScrewPoints = () => FLOOR_SCREW.y.map((y) => [FLOOR_SCREW.x, y])
// The motor mounts' ear screws in this frame: the tab cut clear of them.
const mountEars = () => BODY.motorMounts.flatMap((m) => MOTOR_MOUNT.ears.at.map((p) => BODY.onMount(m, p)))
  .map(([x, y]) => [x - OFFSET[0], y - OFFSET[1]])

// A cheek seen from the side, as the camera neck's (parts/head-neck.js): round about the axis and the lift horn's arm
// tip, then straight on from the arm's tip to the back plate, tangent to it: to the plate's top back edge, to its
// bottom front corner.
const tangent = ([cx, cz], r, [px, pz], side) => {
  const [dx, dz] = [px - cx, pz - cz]
  const a = Math.atan2(dz, dx) + side * Math.acos(r / Math.hypot(dx, dz))
  return [cx + r * Math.cos(a), cz + r * Math.sin(a)]
}
const cheek = () => {
  const tip = GRAB_HEAD.hornTip
  const [topBack, bottomBack, bottomFront] = [[PLATE_X[1], FLOOR_Z + BODY.floor], [PLATE_X[1], TAB_Z[0]], [PLATE_X[0], TAB_Z[0]]]
  return union([
    stadium([0, 0], tip, CHEEK.hub, CHEEK.tip),
    polygon([tip, tangent(tip, CHEEK.tip, topBack, 1), topBack, bottomBack, bottomFront, tangent(tip, CHEEK.tip, bottomFront, -1)]),
  ])
}

// Horn cheek: the lift horn's arm sunk in its inner face (down), its hub through.
const hornCheek = () => extrudeY(minus(cheek(), [circle([0, 0], hub.diameter / 2 + C)]), ...HORN_Y)
  .cut(extrudeY(stadium([0, 0], GRAB_HEAD.hornTip, hub.diameter / 2 + C, GRAB_HEAD.hornTipDiameter / 2 + C), GRAB_HEAD.hornArm[0] - C, HORN_Y[1] + 1))
// Pivot cheek: a boss across the gap to the head, the pivot screw through, its head sunk in the outer face.
const pivotCheek = () => {
  const hole = () => circle([0, 0], clearanceRadius(GRAB_HEAD.pivot.size))
  return extrudeY(minus(cheek(), [hole()]), ...PIVOT_Y)
    .fuse(extrudeY(minus(circle([0, 0], PIVOT.boss), [hole()]), HEAD_Y1, PIVOT_Y[0]))
    .cut(extrudeY(circle([0, 0], counterboreRadius(GRAB_HEAD.pivot.size)), PIVOT_Y[1] - PIVOT.counterbore, PIVOT_Y[1] + 1))
}
// The back plate between the cheeks, from the tab up to the floor's top: against the floor's face, higher it holds nothing.
const backPlate = () => extrudeX(rect([Y[0], TAB_Z[0]], [Y[1], FLOOR_Z + BODY.floor]), ...PLATE_X)
// The tab under the floor, across it to its sides, within its outline, its back corners rounded; a square notch from
// its back edge round each motor mount ear it reaches, its corners rounded, inside and where it leaves the edge.
const earNotch = ([x, y]) => {
  const r = NOTCH_FILLET
  const [x1, y0, y1] = [TAB_X[1], y - MOUNT_ROOM, y + MOUNT_ROOM]
  return union([
    roundedRect([x - MOUNT_ROOM, y0], [x1 + MOUNT_ROOM, y1], r),
    minus(rect([x1 - r, y0 - r], [x1 + 0.01, y0 + 0.01]), [circle([x1 - r, y0 - r], r)]),
    minus(rect([x1 - r, y1 - 0.01], [x1 + 0.01, y1 + r]), [circle([x1 - r, y1 + r], r)]),
  ])
}
const tabOutline = () => roundedRect([TAB_X[0] - 2 * TAB_CORNER, TAB_Y[0]], [TAB_X[1], TAB_Y[1]], TAB_CORNER)
  .intersect(BODY.outline().translate(-OFFSET[0], -OFFSET[1]))
const tab = () => extrudeZ(minus(tabOutline(), [
  ...clearanceHoles(FLOOR_SCREW.size, floorScrewPoints()),
  ...clearanceHoles(BODY.columns.size, FRONT_COLUMNS),
  ...mountEars().filter(([x]) => x - MOUNT_ROOM < TAB_X[1]).map(earNotch),
]), ...TAB_Z)

const main = () => [body([pivotCheek(), tab(), backPlate()].reduce((a, b) => a.fuse(b), hornCheek()))]

// Its screws: the head's pivot (tapped in the head: it turns with it), the tab's into the floor, the front columns'
// through the tab (longer than the floor's own by the tab).
const pivotScrew = () => {
  const { size, depth } = GRAB_HEAD.pivot
  const bearing = PIVOT_Y[1] - PIVOT.counterbore
  const grip = bearing - HEAD_Y1
  return fastenerAt(screw({ size, length: screwLength(grip + PIVOT.bite, grip + depth) }), [0, bearing, 0], '+y')
}
const floorScrews = () => {
  const s = screw({ size: FLOOR_SCREW.size, length: screwLength(TAB.thickness + FLOOR_BITE, TAB.thickness + BODY.floor) })
  const c = screw({ size: BODY.columns.size, length: screwLength(TAB.thickness + BODY.floor + COLUMN_BITE) })
  return [
    floorScrewPoints().map((p) => fastenerAt(copy(s), [...p, TAB_Z[0]], '-z')),
    FRONT_COLUMNS.map((p) => fastenerAt(copy(c), [...p, TAB_Z[0]], '-z')),
  ]
}

// The hardware it holds, in place: its screws (the head brings the servos).
const held = () => [pivotScrew(), floorScrews()]

// Datasheet: the lift axis from the floor's face and underside, between the cheeks, the front column screws.
const dimensions = () => {
  const [p0, p1] = FRONT_COLUMNS
  return [
    dimension('axis to floor face', [0, Y[1], TOP], [FLOOR_FACE, Y[1], TOP], [0, 0, 3]),
    dimension('axis over floor', [TAB_X[1], Y[1], FLOOR_Z], [TAB_X[1], Y[1], 0], [3, 0, 0]),
    dimension('between cheeks', [0, HORN_Y[1], TOP], [0, PIVOT_Y[0], TOP], [0, 0, 3]),
    dimension('tab', [TAB_X[1], TAB_Y[0], TAB_Z[0]], [TAB_X[1], TAB_Y[1], TAB_Z[0]], [3, 0, 0]),
    dimension('column screws', [...p0, TAB_Z[0]], [...p1, TAB_Z[0]], [0, 0, -3]),
    diameter('lift hub', [0, HORN_Y[0], 0], hub.diameter + 2 * C),
  ]
}

// The head's servo leads (parts/grab-head.js leads()) come back from it over the back plate's top and the floor's,
// side by side: from the plate's front edge, its top (this frame); the band they take across, in the floor's frame
// (the front panel's notch: parts/body-panel-front.js).
const PLATE_TOP = [PLATE_X[0], FLOOR_Z + BODY.floor]
const leadBand = () => {
  const ys = Object.values(GRAB_HEAD.leads()).map(({ path }) => path.at(-1)[1] + OFFSET[1])
  const half = WIRE_DIAMETER * 1.5
  return [Math.min(...ys) - half, Math.max(...ys) + half]
}

// What the floor and the assemblies rely on: the lift range, the gripper frame on the floor, the tapped hole in the
// floor (lib/body.js frame), where the leads come back.
const GRAB_NECK = {
  liftRange: LIFT_RANGE,
  offset: OFFSET,
  place: placeOnFloor,
  plateTop: PLATE_TOP,
  leadBand,
  floorScrews: { size: FLOOR_SCREW.size, at: floorScrewPoints().map(([x, y]) => [x + OFFSET[0], y + OFFSET[1]]) },
}

module.exports = { main, held, pivotScrew, floorScrews, dimensions, GRAB_NECK }
