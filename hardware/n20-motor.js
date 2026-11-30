// VeezBot - veezbot.com
// N20 micro gear motor (12 mm, metal gearbox). Units: mm.
// Frame: shaft along +y, rear face of the motor can at y = 0, axis on x = 0, z = 0, can flats horizontal.
// Sketch-first: every feature is a front-view (x, z) drawing extruded along y.

const { body, diameter, dimension } = require('../lib/occ')
const { circle, extrudeY, rect, roundedRect, union } = require('../lib/shapes')

const DIAMETER = 12
const FLATS = 10 // across the can flats
const CAN_LENGTH = 15
const GEARBOX = { size: [12, 10], cornerRadius: 1, length: 9.25 }
const GEAR_PLATES = [[0, 1], [3.3, 4.3], [8.25, 9.25]] // y ranges from the can's front
const SHAFT = { diameter: 3, flat: 2.5, length: 10 } // flat: across the D
const REAR_BOSS = { diameter: 5, length: 1.2 }
// Solder tabs on the rear face, either side of the boss: [thickness along x, width along z], out along -y.
const TABS = { x: [-4, 4], size: [0.3, 1.6], length: 2.5 }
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
    body(extrudeY(union(TABS.x.map((x) => rect([x - TABS.size[0] / 2, -TABS.size[1] / 2], [x + TABS.size[0] / 2, TABS.size[1] / 2]))),
      -TABS.length, 0), 'gold'),
  ]
}

// Datasheet: can and gearbox on the -x side, the gearbox's front face, the shaft.
const dimensions = () => {
  const [gw, gh] = GEARBOX.size
  const r = DIAMETER / 2
  const tip = FRONT + SHAFT.length
  return [
    diameter('can', [0, 0, 0], DIAMETER),
    dimension('flats', [0, 0, -FLATS / 2], [0, 0, FLATS / 2], [-r - 3, 0, 0]),
    dimension('can', [-r, 0, 0], [-r, CAN_LENGTH, 0], [-3, 0, 0]),
    dimension('gearbox', [-gw / 2, CAN_LENGTH, 0], [-gw / 2, FRONT, 0], [-3, 0, 0]),
    dimension('gearbox width', [-gw / 2, FRONT, gh / 2], [gw / 2, FRONT, gh / 2], [0, 0, 3]),
    dimension('gearbox height', [gw / 2, FRONT, -gh / 2], [gw / 2, FRONT, gh / 2], [3, 0, 0]),
    dimension('shaft', [SHAFT.diameter / 2, FRONT, 0], [SHAFT.diameter / 2, tip, 0], [3, 0, 0]),
    diameter('shaft', [0, tip, 0], SHAFT.diameter),
    dimension('shaft D', [0, tip, -SHAFT.diameter / 2], [0, tip, SHAFT.flat - SHAFT.diameter / 2], [-4, 2, 0]),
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
  tabs: TABS.x.map((x) => [x, -TABS.length, 0]), // their tips, where the wires are soldered
}

module.exports = { main, dimensions, N20_MOTOR }
