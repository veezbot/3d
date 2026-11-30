// VeezBot - veezbot.com
// The gripper's two jaws, geared together, under its head (parts/grab-head.js): the grip servo's horn turns the first
// one (its arm sunk in a pocket on the top face, its hub through), the second turns the other way on a pivot screw
// from below, through it into the head's boss. Drawn closed, their pads 1 mm apart; print both flat, top face up.
// Units: mm.
// Frame: the first jaw's pivot (the grip servo's shaft) at the origin, the second's on -y, the fingers towards -x, the
// jaws' underside at z = 0. Each finger a straight root round the horn's arm, then an arc bowing out from the
// midline, thinning to its tip: closed, the tips meet and the arcs leave room between them.
// Sketch-first: each jaw one top view (gear, finger, holes) extruded once; the horn's pocket a top view cut from the
// top face, the pivot's counterbore one from the underside.

const { body, diameter, dimension } = require('../lib/occ')
const { clearanceRadius, counterboreRadius, fastenerAt, screw, screwLength } = require('../lib/fasteners')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { circle, extrudeZ, minus, polygon, spurGear, stadium, union } = require('../lib/shapes')
const { SERVO_SG90 } = require('../hardware/servo-sg90')

const { hub, arm } = SERVO_SG90.horn
const GEAR = { module: 1.25, teeth: 12 }
const CENTERS = GEAR.module * GEAR.teeth // between the pivots
const MID = -CENTERS / 2 // the jaws' midline
const THICKNESS = 8
const HOUSING_GAP = 1 // the jaws' top face under the servo's gear housing
const PAD_GAP = 0.5 // each pad from the midline, closed
// reach: pivot to tip; wall: round the horn's pocket in the root; tip: the finger's width there; bow: how far the arc
// bows out from its chord.
const FINGER = { reach: 40, wall: 1.2, tip: 2.4, bow: 4 }
const ARC_STEPS = 24
const OPEN = 30 // degrees each jaw turns open from closed: the jaws at rest
const OPEN_MORE = 45 // past rest, wider open
const PIVOT = { size: 'M2', counterbore: 2, bite: 3 }

// Heights in the grip servo's frame (shaft along +z): the jaws' top face, the horn's arm in its pocket.
const TOP = SERVO_SG90.housing.top + HOUSING_GAP
const POCKET = SERVO_SG90.horn.arm.z[1] + C - TOP // depth from the top face

// The first jaw's finger, closed: its root along -x from the pivot round the horn's arm, then a circular arc from the
// arm's tip to the finger's tip by the midline, bowing out (+y), its width thinning from the root's to the tip's.
const ROOT = arm.tipDiameter / 2 + C + FINGER.wall
const TIP = [-FINGER.reach, MID + PAD_GAP + FINGER.tip / 2]
const finger = () => {
  const p = [-arm.length, 0]
  const [dx, dy] = [TIP[0] - p[0], TIP[1] - p[1]]
  const chord = Math.hypot(dx, dy)
  const out = [dy / chord, -dx / chord] // the chord's normal on the +y side
  const r = (chord ** 2 / 4 + FINGER.bow ** 2) / (2 * FINGER.bow)
  const m = [(p[0] + TIP[0]) / 2, (p[1] + TIP[1]) / 2]
  const c = [m[0] - out[0] * (r - FINGER.bow), m[1] - out[1] * (r - FINGER.bow)]
  const [a0, a1] = [p, TIP].map(([x, y]) => Math.atan2(y - c[1], x - c[0]))
  const at = (t, side) => {
    const a = a0 + (a1 - a0) * t
    const rr = r + side * (2 * ROOT + (FINGER.tip - 2 * ROOT) * t) / 2
    return [c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a)]
  }
  const ts = Array.from({ length: ARC_STEPS + 1 }, (_, i) => i / ARC_STEPS)
  return union([
    stadium([0, 0], p, ROOT, ROOT),
    polygon([...ts.map((t) => at(t, 1)), ...ts.reverse().map((t) => at(t, -1))]),
  ])
}

// The first jaw: its gear a tooth towards the second's (-y), the finger; the horn's hub through.
const jawA = () => {
  const outline = minus(union([spurGear([0, 0], { ...GEAR, phase: -90 }), finger()]), [circle([0, 0], hub.diameter / 2 + C)])
  const pocket = stadium([0, 0], [-arm.length, 0], hub.diameter / 2 + C, arm.tipDiameter / 2 + C)
  return extrudeZ(outline, 0, THICKNESS).cut(extrudeZ(pocket, THICKNESS - POCKET, THICKNESS + 1))
}

// The second jaw: the first's finger mirrored about the midline, its gear a gap towards the first's; the pivot screw's
// clearance hole, its head sunk in the underside.
const jawB = () => {
  const at = [0, -CENTERS]
  const outline = minus(union([spurGear(at, { ...GEAR, phase: 90 + 180 / GEAR.teeth }), finger().mirror([1, 0], [0, MID], 'plane')]),
    [circle(at, clearanceRadius(PIVOT.size))])
  return extrudeZ(outline, 0, THICKNESS).cut(extrudeZ(circle(at, counterboreRadius(PIVOT.size)), -1, PIVOT.counterbore))
}

const main = () => [body(jawA()), body(jawB())]

// Its screw: the second jaw's pivot, from below into the head's boss (`tapped`: how deep the head's hole goes).
const pivotScrew = (tapped) => {
  const grip = THICKNESS - PIVOT.counterbore
  return fastenerAt(screw({ size: PIVOT.size, length: screwLength(grip + PIVOT.bite, grip + tapped) }), [0, -CENTERS, PIVOT.counterbore], '-z')
}

// Datasheet: the pivots, the pad gap, the reach, the thickness.
const dimensions = () => [
  dimension('pivots', [0, 0, THICKNESS], [0, -CENTERS, THICKNESS], [8, 0, 0]),
  dimension('tips', [TIP[0], MID - PAD_GAP, THICKNESS], [TIP[0], MID + PAD_GAP, THICKNESS], [-3, 0, 0]),
  dimension('reach', [0, ROOT, 0], [TIP[0], ROOT, 0], [0, 4, 0]),
  dimension('thickness', [-FINGER.reach, MID + PAD_GAP, 0], [-FINGER.reach, MID + PAD_GAP, THICKNESS], [-3, 0, 0]),
  diameter('hub hole', [0, 0, THICKNESS], hub.diameter + 2 * C),
]

// What the head and the assemblies rely on: the second pivot (on -y), the gears' tip radius, the fingers' root half
// width, the jaws' top face in the servo's frame, their thickness, how far each turns open at rest, the range each turns
// from rest (closed .. wider), the pivot screw.
const GRAB_JAWS = { centers: CENTERS, gearRadius: (GEAR.module * (GEAR.teeth + 2)) / 2, root: ROOT, mid: MID, top: TOP, thickness: THICKNESS, open: OPEN, range: [-OPEN, OPEN_MORE], pivot: PIVOT }

module.exports = { main, dimensions, jawA, jawB, pivotScrew, GRAB_JAWS }
