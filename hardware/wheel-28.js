// VeezBot - veezbot.com
// Wheel for the N20 motor's D shaft, 34 mm overall: white plastic rim, black rubber tire, sold as one. Units: mm.
// Frame: axis along z, the outer face at z = 0, the hub boss on top (the motor's side).
// Sketch-first: rim = disc minus windows minus the motor's D shaft, hub boss = disc minus the shaft, both extruded;
// tire = revolved profile.

const { draw } = require('replicad')
const { body, diameter, dimension, frame } = require('../lib/occ')
const { circle, extrudeZ, minus, polygon, revolveZ } = require('../lib/shapes')
const { N20_MOTOR } = require('./n20-motor')

const DIAMETER = 34
const TREAD = 3 // tire thickness
const WIDTH = 6.6
const CHAMFER = 0.6 // tire edges
const RIM_RADIUS = DIAMETER / 2 - TREAD
const HUB = { radius: 4.5, boss: 0.7 } // boss: proud of the outer face
const SPOKES = 3
const SPOKE_ANGLE = 50 // degrees, at the hub
const WINDOW = { inner: HUB.radius + 1, outer: RIM_RADIUS - 2, corner: 1 }

// Window i, between spokes i and i + 1: its corner circles' centers (radial sides moved in by the corner radius, the
// arc and the chord moved in too) outline the sector shrunk by the corner radius; offset round, it is the window.
const windowSketch = (i) => {
  const r = WINDOW.corner
  const step = (2 * Math.PI) / SPOKES
  const [a0, a1] = [i * step + (SPOKE_ANGLE * Math.PI) / 360, (i + 1) * step - (SPOKE_ANGLE * Math.PI) / 360]
  const at = (radius, side) => {
    const a = side < 0 ? a0 + Math.asin(r / radius) : a1 - Math.asin(r / radius)
    return [radius * Math.cos(a), radius * Math.sin(a)]
  }
  const [rIn, rOut] = [WINDOW.inner + r, WINDOW.outer - r]
  const mid = (a0 + a1) / 2
  return draw(at(rIn, -1)).lineTo(at(rOut, -1)).threePointsArcTo(at(rOut, 1), [rOut * Math.cos(mid), rOut * Math.sin(mid)])
    .lineTo(at(rIn, 1)).close().offset(r, { lineJoinType: 'round' })
}

const rim = () => extrudeZ(minus(circle([0, 0], RIM_RADIUS), [
  ...Array.from({ length: SPOKES }, (_, i) => windowSketch(i)),
  N20_MOTOR.profiles.shaft(),
]), 0, WIDTH).fuse(extrudeZ(minus(circle([0, 0], HUB.radius), [N20_MOTOR.profiles.shaft()]), WIDTH, WIDTH + HUB.boss))

const tire = () => {
  const [r0, r1, w] = [RIM_RADIUS, DIAMETER / 2, WIDTH]
  return revolveZ(polygon([[r0, 0], [r1 - CHAMFER, 0], [r1, CHAMFER], [r1, w - CHAMFER], [r1 - CHAMFER, w], [r0, w]]), [0, 0])
}

const main = () => [body(rim(), 'whitePlastic'), body(tire(), 'blackPlastic')]

// Datasheet: tire on the motor side face, rim and bore on the hub side.
const dimensions = () => [
  diameter('wheel', [0, 0, 0], DIAMETER),
  dimension('width', [DIAMETER / 2, 0, 0], [DIAMETER / 2, 0, WIDTH], [3, 0, 0]),
  diameter('rim', [0, 0, WIDTH], 2 * RIM_RADIUS, [0, 1, 0]),
  diameter('hub', [0, 0, WIDTH + HUB.boss], 2 * HUB.radius),
  dimension('hub boss', [-HUB.radius, 0, WIDTH], [-HUB.radius, 0, WIDTH + HUB.boss], [-3, 0, 0]),
  diameter('bore', [0, 0, WIDTH + HUB.boss], N20_MOTOR.shaft.diameter, [0, 1, 0]),
]

// hub: the frame it goes on the shaft by, on its axis at the hub boss's face, z towards the motor.
const WHEEL_28 = { radius: DIAMETER / 2, width: WIDTH, hubBoss: HUB.boss, hub: frame([0, 0, WIDTH + HUB.boss], [0, 0, 1], [1, 0, 0]) }

module.exports = { main, dimensions, WHEEL_28 }
