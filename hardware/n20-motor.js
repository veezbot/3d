// VeezBot - veezbot.com
// N20 micro gear motor (12 mm, metal gearbox). Units: mm.
// Frame: shaft along +y, rear face of the motor can at y = 0, axis on x = 0, z = 0, can flats horizontal.
// Sketch-first: every feature is a front-view (x, z) drawing extruded along y.

const { body } = require('../lib/occ')
const { circle, extrudeY, rect, roundedRect } = require('../lib/shapes')

const DIAMETER = 12
const FLATS = 10 // across the can flats
const CAN_LENGTH = 15
const GEARBOX = { size: [12, 10], cornerRadius: 1, length: 9.25 }
const GEAR_PLATES = [[0, 1], [3.3, 4.3], [8.25, 9.25]] // y ranges from the can's front
const SHAFT = { diameter: 3, flat: 2.5, length: 10 } // flat: across the D
const REAR_BOSS = { diameter: 5, length: 1.2 }
const FRONT = CAN_LENGTH + GEARBOX.length

// Profiles, also drawn by the parts (the wheel's bore): (x, z) here, any plane there.
const canProfile = () => circle([0, 0], DIAMETER / 2).intersect(rect([-DIAMETER, -FLATS / 2], [DIAMETER, FLATS / 2]))
const shaftProfile = () => {
  const r = SHAFT.diameter / 2
  return circle([0, 0], r).intersect(rect([-r, -r], [r, SHAFT.flat - r]))
}

const main = () => {
  const [gw, gh] = GEARBOX.size
  const plate = () => roundedRect([-gw / 2, -gh / 2], [gw / 2, gh / 2], GEARBOX.cornerRadius)
  const plates = GEAR_PLATES.map(([a, b]) => extrudeY(plate(), CAN_LENGTH + a, CAN_LENGTH + b))
  return [
    body(extrudeY(canProfile(), 0, CAN_LENGTH), 'stainless'),
    body(plates.reduce((a, b) => a.fuse(b)), 'gold'),
    // Gear block between the outer plates, stopping on their faces: running to the gearbox's front, its face would lie
    // on the last plate's and flicker (z-fighting).
    body(extrudeY(rect([-gw / 2 + 1.5, -gh / 2 + 1], [gw / 2 - 1.5, gh / 2 - 1]),
      CAN_LENGTH + GEAR_PLATES[0][1], CAN_LENGTH + GEAR_PLATES[GEAR_PLATES.length - 1][0]), 'stainless'),
    body(extrudeY(shaftProfile(), FRONT, FRONT + SHAFT.length), 'stainless'),
    body(extrudeY(circle([0, 0], REAR_BOSS.diameter / 2), -REAR_BOSS.length, 0), 'blackPlastic'),
  ]
}

// What a printed part needs to hold the motor or drive from its shaft.
const N20_MOTOR = {
  diameter: DIAMETER,
  flats: FLATS,
  canLength: CAN_LENGTH,
  gearbox: GEARBOX,
  length: FRONT, // without shaft and rear boss
  shaft: SHAFT,
  profiles: { can: canProfile, shaft: shaftProfile },
}

module.exports = { main, N20_MOTOR }
