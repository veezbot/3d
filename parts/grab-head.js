// VeezBot - veezbot.com
// Head of the gripper, a variation of the camera's (parts/camera-mount.js): the same box (edges chamfered) with the lift
// servo lying inside, dropped in from its open back, its ear screws in from the -y face, heads sunk, its shaft out of
// that face into the neck's horn cheek (parts/grab-neck.js), a pivot tapped in the +y face; but the servo turned shaft
// end up, so that the head hangs from the lift axis near its top. In place of the camera, in front of the box, no wall
// between the two servos: a cage as wide as the box around the grip servo, standing shaft down, slid in from the
// front, its gear housing along a slot in the cage's floor, its ears screwed up into the cage from below (through the
// floor); under the floor the jaws (parts/grab-jaws.js), the first on the grip servo's horn, the second on a pivot
// screw from below into a boss, just under the box, an arc round the back of their gears. Lifting swings the jaws
// forward and up. Units: mm.
// Frame (the gripper's: the neck and the assemblies share it): the lift axis along y through the origin, front towards
// -x, z up, the head at rest, hanging; the head centered on y = 0.
// Sketch-first: the box is a back view (y, z) extruded along x, its pocket the placed lift servo's outline seen from
// the back (silhouette), extruded along x; the cage one back view (y, z) extruded along x, its window the grip servo's outline the same way;
// the floor's holes a top view; the ear screws' holes side views along y (camera-mount.js's way).

const { body, circles, copy, diameter, dimension, frame, onto, place, silhouette } = require('../lib/occ')
const { WIRE_DIAMETER, pointThrough, vector: { add, sub } } = require('../lib/cables')
const { SIZES, clearanceRadius, counterboreRadius, fastenerAt, screw, screwLength, tapRadius } = require('../lib/fasteners')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { chamferedPrism, circle, extrudeX, extrudeY, extrudeZ, polygon, rect, union } = require('../lib/shapes')
const servo = require('../hardware/servo-sg90')
const jaws = require('./grab-jaws')

const { SERVO_SG90 } = servo
const { GRAB_JAWS } = jaws
const [L, D, H] = SERVO_SG90.body
const { shaft, ears, housing } = SERVO_SG90

// As the camera mount's: the room behind the servo, the ear screws; no floor in front of it (the grip
// servo's there).
const BACK_ROOM = 0.5
const EAR_TAP = 6 // the lift servo's ear screws, biting in the wall past the ear
const EAR_SINK = SIZES[ears.size].socket.k + 0.3 // their heads below the -y face: the neck's cheek turns past it
const PIVOT_WALL = 5.5 // the +y wall past the lift servo's bottom: the pivot's tapped depth (the camera mount's)
// The cage in front of the box.
const CAGE_WALL = 2.2 // its roof over the grip servo's body
const CAGE_LIP = 0.5 // the cage's sides past the grip servo's front: the camera mount's room over its servo
const JAW_GAP = 1 // the jaws' top under the box
const EAR_BITE = 2
const ACCESS = 2.5 // radius of the holes in the cage's floor under the grip servo's ear screws: a driver passes
const JAW_BOSS = 3.5 // radius of the boss under the floor the second jaw turns against
const CHAMFER = 1 // round the outline of the side, front and back faces
const GEAR_GUARD = { gap: 1, wall: 3 } // the arc round the back of the jaws' gears: off their teeth, its thickness

// Lift servo: its shaft along -y on the lift axis, its case down from it (shaft end up), its depth along x, its gear
// housing flush with the box's -y face (as in the camera mount).
const HALF = (housing.top + PIVOT_WALL) / 2 // the box's half width, along y
const LIFT_BOTTOM = housing.top - HALF // the servo's bottom, along y
const LIFT = onto(SERVO_SG90.seat, frame([0, LIFT_BOTTOM - ears.z, 0], [0, -1, 0], [0, 0, -1]))
const placeLift = LIFT.place
const liftAt = LIFT.point
// The lift servo's horn, held by the neck: a single arm, back and down along the cheek, LIFT_ARM degrees under the
// horizontal (towards +x); the angle it is turned on the shaft read through the servo's placing.
const LIFT_ARM = 30
const LIFT_ARM_DIR = [Math.cos((LIFT_ARM * Math.PI) / 180), 0, -Math.sin((LIFT_ARM * Math.PI) / 180)]
const liftHornAngle = () => {
  const at = liftAt([...shaft.at, 0])
  const along = (v) => liftAt([shaft.at[0] + v[0], shaft.at[1] + v[1], 0]).reduce((sum, c, i) => sum + (c - at[i]) * LIFT_ARM_DIR[i], 0)
  return (Math.atan2(along([0, 1]), along([1, 0])) * 180) / Math.PI
}
const LIFT_HORN = { hornSides: 1, hornAngle: liftHornAngle(), hornCut: true } // cut short: the neck's cheek round it shorter

const BOX_X = [-D / 2, D / 2 + BACK_ROOM]
const BOX_Y = [-HALF, HALF]
const BOX_Z = [liftAt([-ears.length, 0, 0])[2], liftAt([L + ears.length, 0, 0])[2]] // ear tip to ear tip

// Grip servo: shaft down, its case along -y from it, its depth along x against the lift servo, its ears centered
// across, the jaws on its horn just under the box.
const GRIP_X = BOX_X[0] - C - D // its y = 0 side
const GRIP_Y = -(L + 2 * ears.length) / 2 + ears.length // its x = 0 end
const JAW_TOP = BOX_Z[0] - JAW_GAP
const GRIP_Z = JAW_TOP + GRAB_JAWS.top // its bottom, now its top
const GRIP = onto(SERVO_SG90.seat, frame([GRIP_X + shaft.at[1], GRIP_Y + shaft.at[0], GRIP_Z - ears.z], [0, 0, -1], [0, -1, 0]))
const placeGrip = GRIP.place
const gripAt = GRIP.point
// The grip servo's horn: single arm, forward along the first jaw's finger, open at rest (servo angles turn the other
// way once it stands shaft down).
const GRIP_HORN = { hornSides: 1, hornAngle: GRAB_JAWS.open - 90 }

// As wide as the box: past it, the cage would run into the neck's cheeks turning round the axis.
const CAGE_Y = BOX_Y
const CAGE_X = [GRIP_X - CAGE_LIP, BOX_X[0]]
const FLOOR_TOP = gripAt([0, 0, H])[2] - C
const CAGE_Z = [BOX_Z[0], GRIP_Z + C + CAGE_WALL] // its floor's underside flush with the box's
const EAR_FACE = gripAt([0, 0, ears.z])[2] // the grip servo's ears' top face, against the cage
const GRIP_EARS = [-ears.holeInset, L + ears.holeInset].map((xs) => gripAt([xs, D / 2, 0]).slice(0, 2))
const FIRST = gripAt([...shaft.at, 0]).slice(0, 2) // the first jaw's pivot
const SECOND = [FIRST[0], FIRST[1] - GRAB_JAWS.centers]
const JAWS_AT = [...FIRST, JAW_TOP - GRAB_JAWS.thickness] // the jaws' frame origin (parts/grab-jaws.js)
const PIVOT_TAP = FLOOR_TOP - 0.5 - JAW_TOP // the second jaw's pivot, tapped from the boss's end to under the floor's top

// The servos' leads, out of the box's open back side by side along y, each its wires along `across` (one per point).
// The lift servo's straight up out of its case into its pocket's lead room, turned over (its wires along y) and back
// out; the grip servo's out of its case along +y, bending in its own plane to run back along a channel in the box's
// +y wall, over the lift servo's bottom. -> { lift, grip }: { path, across }.
const LEAD_OUT = 1.2 // straight out of the case before it bends
const LEAD_PAST = 1 // past the box's back
const leadOut = (placeServo) => {
  const { lead } = SERVO_SG90
  const at = pointThrough(lead.at, placeServo)
  const dir = (v) => sub(pointThrough(add(lead.at, v), placeServo), at)
  return { at, out: dir(lead.out), across: dir(lead.across) }
}
const LEAD_Z = 7.2 // the lift servo's lead out of the back, in its lead room (over its case's end, under the box's top)
const leadPaths = () => {
  const lift = leadOut(placeLift)
  const grip = leadOut(placeGrip)
  const [lx, ly] = lift.at
  const up = add(lift.at, lift.out.map((v) => v * LEAD_OUT))
  const [gx, , gz] = grip.at
  const out = add(grip.at, grip.out.map((v) => v * LEAD_OUT))
  const gy = grip.at[1] + WIRE_DIAMETER * 1.5 + C // the channel's middle: the lead's width past the case's end
  // In its own plane: turned as its way, a quarter turn about z (+y to +x).
  const [ax, ay] = grip.across
  const turned = [ay, -ax, 0]
  return {
    lift: { path: [lift.at, up, [lx + 2.5, ly, LEAD_Z], [BOX_X[1] + LEAD_PAST, ly, LEAD_Z]],
      across: [lift.across, lift.across, [0, 1, 0], [0, 1, 0]] },
    grip: { path: [grip.at, out, [gx + 2.5, gy, gz], [BOX_X[1] + LEAD_PAST, gy, gz]],
      across: [grip.across, grip.across, turned, turned] },
  }
}
// The grip servo's lead's channel, seen from the back, from the cage to the box's back.
const leadChannel = () => {
  const { path } = leadPaths().grip
  const [, y, z] = path.at(-1)
  const half = WIRE_DIAMETER * 1.5 + C
  return extrudeX(rect([y - half, z - WIRE_DIAMETER / 2 - C], [y + half, z + WIRE_DIAMETER / 2 + C]), GRIP_X, BOX_X[1] + 1)
}

// The outline of shapes seen along x, as a drawing in extrudeX's (y, z): silhouette() draws the 'YZ' plane in (z, -y).
const backView = (shapes) => silhouette(shapes, 'YZ', 0).rotate(90, [0, 0])

// The placed lift servo's body.
const liftBody = () => placeLift(servo.model().body)

// Its ear holes, found on the placed servo: their (x, z), their y the ears' body-side face (camera-mount.js earHoles).
const liftEarHoles = () => {
  const found = circles(liftBody(), (c) => Math.abs(c.radius - ears.holeDiameter / 2) < 1e-6)
  const y = Math.max(...found.map((c) => c.center[1]))
  const centers = [...new Map(found.map((c) => [[c.center[0], c.center[2]].map((v) => v.toFixed(3)).join(), [c.center[0], c.center[2]]])).values()]
  return { y, centers }
}
const holesAlongY = (centers, radius, y0, y1) => extrudeY(union(centers.map((c) => circle(c, radius))), y0, y1)

// The box: the lift servo's pocket (its outline and its lead's room seen from the back, out through the open back),
// its ear screws from the -y face, the pivot tapped in the +y wall.
const box = () => {
  const outline = backView([liftBody(), placeLift(servo.keepout())]).offset(C, { lineJoinType: 'miter' })
  const { y, centers } = liftEarHoles()
  const tools = [
    extrudeX(outline, -D / 2, BOX_X[1] + 1),
    holesAlongY(centers, counterboreRadius(ears.size), BOX_Y[0] - 1, BOX_Y[0] + EAR_SINK),
    holesAlongY(centers, clearanceRadius(ears.size), BOX_Y[0] - 1, y + C),
    holesAlongY(centers, tapRadius(ears.size), y + C - 0.01, y + C + EAR_TAP),
    holesAlongY([[0, 0]], tapRadius('M2'), LIFT_BOTTOM, BOX_Y[1] + 0.01),
  ]
  return tools.reduce((part, tool) => part.cut(tool), extrudeX(rect([BOX_Y[0], BOX_Z[0]], [BOX_Y[1], BOX_Z[1]]), ...BOX_X))
}

// The gear housing's way in through the cage's floor, from its place out through the front: as wide as it is long.
const housingSlot = () => {
  const [y0, y1] = housing.span.map((xs) => gripAt([xs, 0, 0])[1])
  return rect([CAGE_X[0] - 1, y0 - C], [FIRST[0], y1 + C])
}

// The cage, seen from the back: around the grip servo above its floor (its body, its ears' slot, its lead's room)
// read off the placed servo, open at the front, the lift servo behind; its floor's holes: the gear housing through and
// its slot out to the front (the servo slides in), the ear screws' access,
// the second jaw's pivot tapped from the boss; its roof sloping up to the box's top (a side view along y).
const cage = () => {
  const around = (z0, z1) => extrudeZ(rect([GRIP_X - 50, GRIP_Y - 50], [GRIP_X + 50, GRIP_Y + 50]), z0, z1)
  const window = backView([placeGrip(servo.model().body).intersect(around(FLOOR_TOP + 0.1, CAGE_Z[1])), placeGrip(servo.keepout())])
    .offset(C, { lineJoinType: 'miter' })
  const housingHole = silhouette(placeGrip(servo.model().body).intersect(around(CAGE_Z[0] - 10, FLOOR_TOP - 0.1)), 'XY', 0)
    .offset(C, { lineJoinType: 'round' })
  const sides = extrudeX(rect([CAGE_Y[0], CAGE_Z[0]], [CAGE_Y[1], CAGE_Z[1]]).cut(window), ...CAGE_X)
  const roof = extrudeY(polygon([[CAGE_X[0], CAGE_Z[1]], [BOX_X[0], CAGE_Z[1]], [BOX_X[0], BOX_Z[1]]]), ...CAGE_Y)
  return sides.fuse(roof)
    .cut(extrudeZ(union([housingHole, housingSlot()]), CAGE_Z[0] - 1, FLOOR_TOP + 0.01))
    .cut(extrudeZ(union(GRIP_EARS.map((p) => circle(p, ACCESS))), CAGE_Z[0] - 1, EAR_FACE - ears.thickness + 0.01))
    .cut(extrudeZ(union(GRIP_EARS.map((p) => circle(p, tapRadius(ears.size)))), EAR_FACE - 0.01, EAR_FACE + EAR_TAP))
    .fuse(extrudeZ(circle(SECOND, JAW_BOSS), JAW_TOP, CAGE_Z[0]))
    .cut(extrudeZ(circle(SECOND, tapRadius(GRAB_JAWS.pivot.size)), JAW_TOP - 1, JAW_TOP + PIVOT_TAP))
}

// The gears' guard, seen from above: an arc round the back of both gears, behind the fingers' roots however wide they
// open, down from the box to the jaws' underside, out to the box's sides less their chamfer (the neck's cheeks
// outside): its flanks go on from the chamfers' foot, nothing thin left to chamfer.
const gearGuard = () => {
  const r = GRAB_JAWS.gearRadius + GEAR_GUARD.gap
  const rings = union([FIRST, SECOND].map((p) => circle(p, r + GEAR_GUARD.wall)))
    .cut(union([FIRST, SECOND].map((p) => circle(p, r))))
    .intersect(rect([FIRST[0] + GRAB_JAWS.root + GEAR_GUARD.gap, BOX_Y[0] + CHAMFER], [BOX_X[1], BOX_Y[1] - CHAMFER]))
  return extrudeZ(rings, JAWS_AT[2], BOX_Z[0])
}

// The side view (x, z) of the box and the cage with its sloping roof, its corners chamfered (the front and back faces'
// edges), a prism along y chamfered at both ends (both side faces' outline): the head is cut to it, the boss and the
// guard under the box kept. Not the kernel's chamfer: the holes near the edges make it fail. Drawn in (x, -z),
// extruded along z, then turned to y.
const SIDE_VIEW = [[CAGE_X[0], CAGE_Z[0]], [BOX_X[1], BOX_Z[0]], [BOX_X[1], BOX_Z[1]], [BOX_X[0], BOX_Z[1]], [CAGE_X[0], CAGE_Z[1]]]
const chamferedSides = () => {
  const outline = (inset) => {
    const drawing = polygon(SIDE_VIEW.map(([x, z]) => [x, -z])).chamfer(CHAMFER)
    return inset ? drawing.offset(-inset, { lineJoinType: 'miter' }) : drawing
  }
  const below = extrudeZ(rect([CAGE_X[0] - 1, BOX_Y[0]], [BOX_X[1] + 1, BOX_Y[1]]), JAWS_AT[2] - 1, BOX_Z[0])
  return chamferedPrism(outline, BOX_Y[0], BOX_Y[1], { top: CHAMFER, bottom: CHAMFER }).rotate(-90, [0, 0, 0], [1, 0, 0])
    .fuse(below)
}

const main = () => [body(box().fuse(cage()).cut(leadChannel()).intersect(chamferedSides()).fuse(gearGuard()))]

// Its screws: the lift servo's ears from the -y face (camera-mount.js's), the grip servo's up into the cage.
const fasteners = () => {
  const { y, centers } = liftEarHoles()
  const bearing = BOX_Y[0] + EAR_SINK
  const liftEar = screw({ size: ears.size, length: screwLength(y + C - bearing + 3, y + C + EAR_TAP - bearing) })
  const gripEar = screw({ size: ears.size, length: screwLength(ears.thickness + EAR_BITE, ears.thickness + EAR_TAP) })
  return [
    centers.map(([x, z]) => fastenerAt(copy(liftEar), [x, bearing, z], '-y')),
    GRIP_EARS.map((p) => fastenerAt(copy(gripEar), [...p, EAR_FACE - ears.thickness], '-z')),
  ]
}
// The second jaw's pivot from below (its clearance hole and counterbore are the jaw's, the jaws standing under the head).
const jawPivot = () => place(jaws.pivotScrew(PIVOT_TAP), (s) => s.translate(...JAWS_AT))

// The hardware it holds, in place: the lift servo, the grip servo (each body, shaft, horn, horn screw), the screws.
const held = () => [place(servo.withHorn(LIFT_HORN), placeLift), place(servo.withHorn(GRIP_HORN), placeGrip), fasteners(), jawPivot()]

// Datasheet: the lift axis from the top and the back, the jaws under it, the head's size.
const dimensions = () => [
  dimension('axis from top', [BOX_X[1], BOX_Y[1], 0], [BOX_X[1], BOX_Y[1], BOX_Z[1]], [3, 0, 0]),
  dimension('axis from back', [0, BOX_Y[1], BOX_Z[1]], [BOX_X[1], BOX_Y[1], BOX_Z[1]], [0, 0, 3]),
  dimension('jaws under axis', [BOX_X[1], CAGE_Y[1], JAWS_AT[2]], [BOX_X[1], CAGE_Y[1], 0], [6, 0, 0]),
  dimension('box', [BOX_X[0], BOX_Y[0], BOX_Z[1]], [BOX_X[0], BOX_Y[1], BOX_Z[1]], [0, 0, 3]),
  dimension('cage', [CAGE_X[0], CAGE_Y[0], CAGE_Z[0]], [CAGE_X[0], CAGE_Y[1], CAGE_Z[0]], [0, 0, -3]),
  dimension('jaw pivots', [...FIRST, CAGE_Z[0]], [...SECOND, CAGE_Z[0]], [0, 0, -3]),
  diameter('pivot', [0, BOX_Y[1], 0], 2 * tapRadius('M2')),
]

// What the neck and the assemblies rely on. faces: the box's -y (horn) and +y (pivot) faces; pivot: the screw the head
// turns on, tapped in the +y face; back, top: the box's back face and top (their corner swings back as it lifts);
// hornArm: the lift horn's arm, its y range; jaws: their pivots, their frame's place; leads: the servos' leads out of
// its back (leadPaths()).
const GRAB_HEAD = {
  faces: BOX_Y,
  pivot: { size: 'M2', depth: PIVOT_WALL },
  back: BOX_X[1],
  top: BOX_Z[1],
  hornArm: SERVO_SG90.horn.arm.z.map((zs) => LIFT_BOTTOM - zs).sort((a, b) => a - b),
  liftHorn: LIFT_HORN,
  hornTip: [LIFT_ARM_DIR[0], LIFT_ARM_DIR[2]].map((v) => v * servo.hornArm(LIFT_HORN).tipAt(C)), // the lift horn's arm tip, (x, z) about the axis: its pocket's round
  hornTipDiameter: servo.hornArm(LIFT_HORN).tipDiameter,
  gripHorn: GRIP_HORN,
  jaws: [FIRST, SECOND],
  jawsAt: JAWS_AT,
  leads: leadPaths,
}

module.exports = { main, held, fasteners, jawPivot, dimensions, GRAB_HEAD }
