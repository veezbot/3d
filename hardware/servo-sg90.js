// VeezBot - veezbot.com
// SG90 micro servo (9 g): main() the servo alone (its horns: hardware/servo-sg90-horns.js), withHorn() with a horn and
// its screw on the output (double by default), as the parts hold it. Units: mm.
// Frame: shaft along +z, body min corner at the origin, length along x, depth along y.
// Sketch-first: every feature is a top-view drawing extruded along z.

const { body, diameter, dimension, frame } = require('../lib/occ')
const { circle, extrudeZ, minus, rect, stadium, union } = require('../lib/shapes')
const { SIZES, fastenerAt, screw, screwLength } = require('../lib/fasteners')

const BODY = [22.8, 11.9, 23.9] // length, depth, height
const EAR = { z: 17.2, thickness: 2.4, length: 4.7, holeInset: 2.35, holeDiameter: 2.5, slotWidth: 1 }
const SHAFT = { at: [16.85, BODY[1] / 2], diameter: 4.8, top: 31.8 }
const GEAR_HOUSING = { radius: 5.95, minor: { x: 11.3, radius: 3 }, top: 28.3 }
// Wires leave the bottom of the x = L end: room a part keeps free for them (not the real cable), before clearance.
const CABLE = { out: 2.5, height: 6.75 }

// Horn: hub on the shaft, flat arm(s) tapering to a rounded tip. z = 0: underside of the arm.
const HORN = {
  hub: { diameter: 7.3, bottom: -1.3, top: 3.8, screw: 2.6 }, // splined bore on the long (top) side, screw hole through
  arm: { length: 15.45, tipDiameter: 4.8, thickness: 2 }, // length: hub axis to tip axis
  holes: { diameter: 1, from: 5.45, pitch: 2.5, count: 5 }, // from: first hole from the hub axis
  cut: { at: 3, past: 0.6 }, // a horn cut short: its end cut square `past` beyond its third hole's edge
}

// A horn's arm, whole or cut short (its holder then holds less): length from the hub axis to the tip's axis (cut: to
// its square end), tip diameter (the arm's width where it ends), holes left; tipAt(clear): from the hub axis, the
// center of the round of radius tipDiameter / 2 + clear a pocket ends on (cut: back from the end, round its corners).
const hornArm = ({ hornCut = false } = {}) => {
  const { hub, arm, holes, cut } = HORN
  if (!hornCut) return { length: arm.length, tipDiameter: arm.tipDiameter, holes: holes.count, tipAt: () => arm.length }
  const length = holes.from + (cut.at - 1) * holes.pitch + holes.diameter / 2 + cut.past
  const tipDiameter = hub.diameter + (arm.tipDiameter - hub.diameter) * (length / arm.length)
  return { length, tipDiameter, holes: cut.at, tipAt: (clear) => length - Math.sqrt(clear * clear + tipDiameter * clear) }
}

// The horn goes on upside down: its long hub side down on the shaft, just above the gear housing. Its arm then spans
// HORN_ARM along z.
const HORN_TOP = GEAR_HOUSING.top + 0.3 + HORN.hub.top
const HORN_ARM = [HORN_TOP - HORN.arm.thickness, HORN_TOP]

const [L, D, H] = BODY
const HORN_SCREW = { size: 'M2', bite: 2, head: 'button' }

// Both ears, seen from the top: tab, screw hole, slot from the hole out through the tab's end.
const earsSketch = () => union([[-EAR.length, 0, -EAR.holeInset], [L + EAR.length, L, L + EAR.holeInset]]
  .map(([end, root, holeX]) => minus(rect([end, 0], [root, D]), [
    circle([holeX, D / 2], EAR.holeDiameter / 2),
    rect([holeX, D / 2 - EAR.slotWidth / 2], [end + Math.sign(end - root), D / 2 + EAR.slotWidth / 2]),
  ])))

const housingSketch = () => stadium(SHAFT.at, [GEAR_HOUSING.minor.x, SHAFT.at[1]], GEAR_HOUSING.radius, GEAR_HOUSING.minor.radius)

// Horn in its own frame: hub axis along z, z = 0 the underside of the arm(s), arm towards +x (and -x when double).
// The arms' drawing stops at the hub; the hub is two rings (screw hole below the splined bore): no 3D cut.
// sides: 1 single arm, 2 double arm. cut: cut short (hornArm()).
const horn = ({ sides = 2, cut = false } = {}) => {
  const { hub, holes } = HORN
  const arm = hornArm({ hornCut: cut })
  const tips = sides === 2 ? [HORN.arm.length, -HORN.arm.length] : [HORN.arm.length]
  const ends = tips.map((x) => Math.sign(x) * arm.length)
  const armsSketch = minus(union(tips.map((x) => stadium([0, 0], [x, 0], hub.diameter / 2, HORN.arm.tipDiameter / 2))), [
    circle([0, 0], hub.diameter / 2),
    ...(cut ? ends.map((x) => rect([x, -hub.diameter], [x + Math.sign(x) * HORN.arm.length, hub.diameter])) : []),
    ...tips.flatMap((x) => Array.from({ length: arm.holes }, (_, i) =>
      circle([Math.sign(x) * (holes.from + i * holes.pitch), 0], holes.diameter / 2))),
  ])
  const boreBottom = hub.top - (SHAFT.top - GEAR_HOUSING.top)
  const ring = (inner) => minus(circle([0, 0], hub.diameter / 2), [circle([0, 0], inner)])
  return union([
    extrudeZ(armsSketch, 0, HORN.arm.thickness),
    extrudeZ(ring(hub.screw / 2), hub.bottom, boreBottom),
    extrudeZ(ring(SHAFT.diameter / 2), boreBottom, hub.top),
  ])
}

// The servo as bought, by body: what a part takes its references from (holes, shaft axis, faces).
// hornSides: 1 single arm, 2 double arm. hornAngle: the arm turned on the shaft from +x, degrees about +z. hornCut: its
// arm(s) cut short (hornArm()).
const model = ({ hornSides = 2, hornAngle = 0, hornCut = false } = {}) => ({
  body: union([
    extrudeZ(rect([0, 0], [L, D]), 0, H),
    extrudeZ(earsSketch(), EAR.z, EAR.z + EAR.thickness),
    extrudeZ(housingSketch(), H, GEAR_HOUSING.top),
  ]),
  // Bored for the horn screw (no thread).
  shaft: extrudeZ(minus(circle(SHAFT.at, SHAFT.diameter / 2), [circle(SHAFT.at, SIZES[HORN_SCREW.size].d / 2)]), GEAR_HOUSING.top, SHAFT.top),
  horn: horn({ sides: hornSides, cut: hornCut }).mirror('XY').rotate(hornAngle, [0, 0, 0], [0, 0, 1]).translate(...SHAFT.at, HORN_TOP),
})

// Room a part keeps free beside the servo itself: the wire exit.
const keepout = () => extrudeZ(rect([L, 0], [L + CABLE.out, D]), 0, CABLE.height)

// The horn screw, supplied with it: its head on the hub's screw side, into the shaft's end.
const hornScrew = () => {
  const bearing = HORN_TOP - HORN.hub.bottom
  const length = screwLength(bearing - SHAFT.top + HORN_SCREW.bite)
  return fastenerAt(screw({ size: HORN_SCREW.size, length, head: HORN_SCREW.head }), [...SHAFT.at, bearing], '+z')
}

// Body, shaft: the servo as it comes out of its bag.
const main = () => {
  const m = model()
  return [body(m.body, 'blackPlastic'), body(m.shaft, 'stainless')]
}

// Body, shaft, horn, horn screw: the last three turn together.
const withHorn = (options) => {
  const m = model(options)
  return [body(m.body, 'blackPlastic'), body(m.shaft, 'stainless'), body(m.horn, 'blackPlastic'), hornScrew()]
}

// Datasheet: what to check on a bought one with calipers, and what the parts hold it by.
const dimensions = () => {
  const earTop = EAR.z + EAR.thickness
  const [shaftX, shaftY] = SHAFT.at
  // Close to the geometry, each on a free side: the overall size lines (the viewer's) sit further out. ~10 at most.
  return [
    dimension('body', [0, 0, 0], [L, 0, 0], [0, -3, 0]),
    dimension('depth', [L, 0, 0], [L, D, 0], [3, 0, 0]),
    dimension('height', [0, 0, 0], [0, 0, H], [-3, 0, 0]),
    dimension('ears', [-EAR.length, D, earTop], [L + EAR.length, D, earTop], [0, 3, 0]),
    dimension('ear holes', [-EAR.holeInset, D / 2, earTop], [L + EAR.holeInset, D / 2, earTop], [0, -D / 2 - 3, 0]),
    dimension('ear bottom', [L + EAR.length, D, 0], [L + EAR.length, D, EAR.z], [0, 3, 0]),
    dimension('shaft axis', [L, shaftY, SHAFT.top], [shaftX, shaftY, SHAFT.top], [0, 0, 3]),
    dimension('shaft top', [L, 0, 0], [L, 0, SHAFT.top], [3, -3, 0]),
    diameter('ear hole', [L + EAR.holeInset, D / 2, earTop], EAR.holeDiameter),
    diameter('shaft', [shaftX, shaftY, SHAFT.top], SHAFT.diameter, [0, 1, 0]),
  ]
}

// What a printed part needs to hold the servo or its horn.
const SERVO_SG90 = {
  body: BODY,
  ears: { ...EAR, size: 'M2' },
  shaft: SHAFT,
  // Gear housing on top: its height and its extent along x.
  housing: { top: GEAR_HOUSING.top, span: [GEAR_HOUSING.minor.x - GEAR_HOUSING.minor.radius, SHAFT.at[0] + GEAR_HOUSING.radius] },
  horn: { ...HORN, arm: { ...HORN.arm, z: HORN_ARM } },
  // Its lead (3 wires, 1 mm each) out of the bottom of the x = L end, along +x, the wires side by side along y.
  lead: { at: [L, D / 2, 1.5], out: [1, 0, 0], across: [0, 1, 0], count: 3, pitch: 1 },
  // The frame a part seats it by: on the shaft's axis level with the ears' underside, z the shaft's way, x along the
  // case away from the shaft.
  seat: frame([SHAFT.at[0], SHAFT.at[1], EAR.z], [0, 0, 1], [-1, 0, 0]),
}

module.exports = { main, withHorn, model, horn, hornArm, keepout, dimensions, SERVO_SG90 }
