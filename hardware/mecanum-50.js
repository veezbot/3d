// VeezBot - veezbot.com
// Mecanum wheel for the N20 motor's D shaft, 50 mm overall, 22 mm wide, sold as one: dark grey hub of two toothed plates,
// 9 black rubber rollers at 45°, each on an axle between two teeth of the plates (each tooth thickened inwards into a
// boss, its face square to the axle), a white bushing between its ends and the bosses; a black cap sunk in each plate.
// Units: mm.
// Frame: axis along z, the outer face (the cap's) at z = 0, the face to the motor at z = WIDTH. `mecanum(hand)` builds
// either hand, 1 or -1 (a robot takes 2 of each, the rollers of diagonal wheels parallel: assemblies/compact/robot.js);
// main() shows hand 1.
// Sketch-first: plates (toothed discs) and drum extruded; the bosses: each tooth's outline extruded further in, kept
// around the axles (cylinders along them); the rollers' pockets (a box around each roller, grown by the clearance,
// between its bosses' faces) cut out of the lot; rollers and bushings revolved profiles, each placed on its axle.

const { body, diameter, dimension, frame, place } = require('../lib/occ')
const { circle, extrudeX, extrudeZ, minus, polygon, rect, revolveX } = require('../lib/shapes')
const { draw } = require('replicad')
const { N20_MOTOR } = require('./n20-motor')

const DIAMETER = 50
const WIDTH = 22
const ROLLERS = 9
const TILT = 45 // degrees, roller axle to the wheel axis
// Roller: axle at AXLE from the wheel axis, in the plane tangent to the wheel there; barrel from -HALF to +HALF along
// its axle, every section's circle reaching out to the wheel's 50 mm circle, no further (rollerRadius()); its ends
// chamfered.
const ROLLER = { axle: 20.5, half: 11, chamfer: 0.8 } // half: its pocket clear of the outer faces
const BUSHING = { radius: 1.8, length: 0.8 } // on the axle, between a roller's end and its boss
const CLEARANCE = 0.3 // between a roller and the hub
const SKIN = 1 // of a plate, outside its rollers' pockets
// Plates: one on each face, toothed (a tooth under each roller end, a notch between two); drum between them.
// radius: the teeth's tips, under the rollers' tops; notch: its center out past the rim.
const PLATE = { thickness: 3, radius: 23.5, notch: { radius: 4.5, out: 1.5 } }
const DRUM = 16 // radius, cut by the rollers' pockets
// Boss: within the tooth's outline, up to `rise` past the plate's inner face, `radius` around the axle, its face
// against the bushing.
const BOSS = { rise: 4, radius: 3.6 }
// Cap: in each plate's face, `sink` below it; radius kept inside the rollers' pockets (their inner side at
// ROLLER.axle - R_MID - CLEARANCE, ~15.7).
const CAP = { radius: 15, depth: 1, sink: 0.5 }

const R = DIAMETER / 2
const SIN = Math.sin((TILT * Math.PI) / 180)
// The section at s along the axle, radius r: its points (AXLE + r cos t, (s + r sin t) SIN) from the wheel axis
// (across the tangent plane, along it); r such that the farthest is at R, by bisection.
const rollerRadius = (s) => {
  const reach = (r) => Math.max(...Array.from({ length: 181 }, (_, i) => {
    const t = (i * Math.PI) / 360
    return Math.hypot(ROLLER.axle + r * Math.cos(t), (Math.abs(s) + r * Math.sin(t)) * SIN)
  }))
  let [lo, hi] = [0, R - ROLLER.axle]
  for (let k = 0; k < 40; k++) [lo, hi] = reach((lo + hi) / 2) > R ? [lo, (lo + hi) / 2] : [(lo + hi) / 2, hi]
  return lo
}
const R_MID = rollerRadius(0)
const PROFILE_ARCS = 4 // per half, each through three points of rollerRadius()
const LUG_FACE = ROLLER.half + BUSHING.length // the bosses' faces, along the axle

// A solid built along x, centered on the origin (its axle), set on roller i's axle: tilted about the radius, out to
// the axle, mid-width, turned to its place.
const onAxle = (shape, i, hand) =>
  shape.rotate(90, [0, 0, 0], [0, 0, 1]).rotate(hand * TILT, [0, 0, 0], [1, 0, 0])
    .translate(ROLLER.axle, 0, WIDTH / 2).rotate((i * 360) / ROLLERS, [0, 0, 0], [0, 0, 1])

// Points of rollerRadius() from s0 to s1, grown by `grow`, drawn on by arcs (each through three).
const arcs = (pen, s0, s1, grow) => {
  const n = 4 * PROFILE_ARCS
  const at = (i) => {
    const s = s0 + ((s1 - s0) * i) / n
    return [s, rollerRadius(s) + grow]
  }
  let p = pen.lineTo(at(0))
  for (let i = 0; i < n; i += 2) p = p.threePointsArcTo(at(i + 2), at(i + 1))
  return p
}

// Roller profile in (s along the axle, radius), its ends chamfered.
const roller = () => {
  const [h, c] = [ROLLER.half, ROLLER.chamfer]
  const r = rollerRadius(h - c) - c
  return revolveX(arcs(draw([-h, 0]).lineTo([-h, r]), -h + c, h - c, 0).lineTo([h, r]).lineTo([h, 0]).close(), [0, 0])
}

// A roller's room in the hub: a box between the bosses' faces, its widest section grown by the clearance, open outwards
// (local -y, once on its axle) past the rim.
const pocket = () => {
  const r = R_MID + CLEARANCE
  return extrudeX(rect([-(R - ROLLER.axle) - 2 * r, -r], [r, r]), -LUG_FACE, LUG_FACE)
}

const along = (s0, s1, radius) => revolveX(polygon([[s0, 0], [s1, 0], [s1, radius], [s0, radius]]), [0, 0])

// A plate: a disc notched between its teeth, the tooth of roller i at `toothAngle` past the roller's own angle; the
// bore through.
const plate = (toothAngle) => {
  const { radius: r, notch } = PLATE
  const step = 360 / ROLLERS
  const notches = Array.from({ length: ROLLERS }, (_, i) => {
    const a = ((i * step + toothAngle + step / 2) * Math.PI) / 180
    return circle([(r + notch.out) * Math.cos(a), (r + notch.out) * Math.sin(a)], notch.radius)
  })
  return minus(circle([0, 0], r), [...notches, N20_MOTOR.profiles.shaft()])
}

const each = (fn) => Array.from({ length: ROLLERS }, (_, i) => fn(i))
const fused = (list) => list.reduce((a, b) => a.fuse(b))

const hub = (hand) => {
  const t = PLATE.thickness
  // A roller's boss faces, on its axle: the top one (s > 0) turned by hand times this from the roller's angle.
  const end = (Math.atan2(LUG_FACE * SIN, ROLLER.axle) * 180) / Math.PI
  // Around the axles, from inside the pockets (whose cut makes the faces: no two faces of the boolean on one plane)
  // out past the plates.
  const [s0, s1] = [LUG_FACE - 1, LUG_FACE + 8]
  const axles = fused(each((i) => [onAxle(along(-s1, -s0, BOSS.radius), i, hand), onAxle(along(s0, s1, BOSS.radius), i, hand)]).flat())
  const bosses = extrudeZ(plate(-hand * end), 0, t + BOSS.rise).fuse(extrudeZ(plate(hand * end), WIDTH - t - BOSS.rise, WIDTH)).intersect(axles)
  // A pocket's corners, tilted, would break through the outer faces: kept a skin inside them.
  const inside = () => extrudeZ(circle([0, 0], R + 1), SKIN, WIDTH - SKIN)
  const pockets = (shape) => each((i) => i).reduce((h, i) => h.cut(onAxle(pocket(), i, hand).intersect(inside())), shape)
  // Plates and drum, bosses: each cut by the pockets on its own (one pocket at a time), then joined; all at once, the
  // kernel's cut kept only a scrap of the hub.
  const plates = extrudeZ(plate(-hand * end), 0, t)
    .fuse(extrudeZ(minus(circle([0, 0], DRUM), [N20_MOTOR.profiles.shaft()]), t, WIDTH - t))
    .fuse(extrudeZ(plate(hand * end), WIDTH - t, WIDTH))
    .cut(extrudeZ(circle([0, 0], CAP.radius), 0, CAP.sink + CAP.depth))
    .cut(extrudeZ(circle([0, 0], CAP.radius), WIDTH - CAP.sink - CAP.depth, WIDTH))
  return pockets(plates).fuse(pockets(bosses))
}

// Rollers and bushings placed (lib/occ.js place()): one mesh each for both hands, placed on every axle.
const mecanum = (hand = 1) => [
  body(hub(hand), 'darkGreyPlastic'),
  ...[CAP.sink, WIDTH - CAP.sink - CAP.depth].map((z) =>
    body(extrudeZ(minus(circle([0, 0], CAP.radius), [N20_MOTOR.profiles.shaft()]), z, z + CAP.depth), 'blackPlastic')),
  ...each((i) => place(body(roller(), 'rubber'), (s) => onAxle(s, i, hand))).flat(),
  ...each((i) => [-1, 1].map((side) => place(body(side < 0
    ? along(-LUG_FACE, -ROLLER.half, BUSHING.radius) : along(ROLLER.half, LUG_FACE, BUSHING.radius), 'whitePlastic'), (s) => onAxle(s, i, hand)))).flat(2),
]

const main = () => mecanum(1)

// Datasheet: over the rollers, the width, a roller, the bore.
const dimensions = () => [
  diameter('wheel', [0, 0, WIDTH / 2], DIAMETER),
  dimension('width', [0, -R, 0], [0, -R, WIDTH], [0, -3, 0]),
  diameter('roller', [ROLLER.axle, 0, WIDTH / 2], 2 * R_MID, [0, 1, 0]),
  diameter('bore', [0, 0, WIDTH], N20_MOTOR.shaft.diameter, [0, 1, 0]),
]

// hub: the frame it goes on the shaft by, on its axis at the face to the motor, z towards the motor.
const MECANUM_50 = { radius: R, width: WIDTH, rollers: ROLLERS, tilt: TILT, hub: frame([0, 0, WIDTH], [0, 0, 1], [1, 0, 0]) }

module.exports = { main, dimensions, mecanum, MECANUM_50 }
