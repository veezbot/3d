// VeezBot - veezbot.com
// IR camera module for the Raspberry Pi, 175° fisheye lens. main() the camera alone; main({ leds: true }) with its two
// IR LED boards (hardware/camera-ir-led.js) screwed on its front by its four holes, one each side, as the robot holds
// it. On the front too: the ribbon's connector at the bottom edge, the photoresistor
// beside it. Units: mm.
// Frame: plate min corner at the origin, holes in two pairs at the top and the middle, connector at y = 0, lens along +z.
// Sketch-first: plate, block and connector are top-view drawings extruded, the lens barrel, the dome and the
// photoresistor revolved profiles.

const { body, diameter, dimension, frame, place, replicad } = require('../lib/occ')
const { circle, extrudeZ, minus, polygon, rect, revolveZ, roundedRect, union } = require('../lib/shapes')
const irLed = require('./camera-ir-led')

const { CAMERA_IR_LED } = irLed

// BASE PLATE
const PLATE_L = 32 // Length
const PLATE_H = 26.5 // Height
const PLATE_E = 1 // Thickness

const HOLE_OFFSET_X = 2
const HOLE_OFFSET_Y = 2
const HOLE_SPACING_Y = 13.5
const HOLE_DIAM = 2
const HOLE_SIZE = 'M2'

// CENTRAL BLOCK
const BLOCK_L = 22.75
const BLOCK_H = 25.65
const BLOCK_E = 6
const BLOCK_FILLET = 5

const CENTER = [PLATE_L / 2, PLATE_H - HOLE_OFFSET_Y - HOLE_SPACING_Y / 2] // between the hole pairs

// CYLINDERS, stacked on the block, bottom to top: [diameter, height]
const CYLINDERS = [
  [15, 5],
  [12, 4],
  [21.5, 2.5],
  [18.5, 2.5],
]

// DOME: spherical cap of height DOME_H cut from a sphere of diameter DOME_D.
const DOME_D = 22.5
const DOME_H = 3

const HOLES = [
  [HOLE_OFFSET_X, PLATE_H - HOLE_OFFSET_Y],
  [HOLE_OFFSET_X, PLATE_H - HOLE_OFFSET_Y - HOLE_SPACING_Y],
  [PLATE_L - HOLE_OFFSET_X, PLATE_H - HOLE_OFFSET_Y],
  [PLATE_L - HOLE_OFFSET_X, PLATE_H - HOLE_OFFSET_Y - HOLE_SPACING_Y],
]

// Ribbon connector (15 pins, 1 mm pitch) along the bottom edge: its body, the latch at the edge. Photoresistor beside it.
const CONNECTOR = { width: 21, depth: 4.5, height: 2.5, latch: 1.2 }
const LDR = { at: [3, 5], radius: 2.5, height: 6 }

const BARREL_Z = PLATE_E + BLOCK_E
const DOME_Z = BARREL_Z + CYLINDERS.reduce((z, [, h]) => z + h, 0)

const plateSketch = () => minus(rect([0, 0], [PLATE_L, PLATE_H]), HOLES.map((p) => circle(p, HOLE_DIAM / 2)))

const blockSketch = () => roundedRect([CENTER[0] - BLOCK_L / 2, CENTER[1] - BLOCK_H / 2], [CENTER[0] + BLOCK_L / 2, CENTER[1] + BLOCK_H / 2], BLOCK_FILLET)

// (radius, z) outline of the stacked cylinders: a staircase closed on the axis.
const barrelProfile = () => {
  const points = [[0, BARREL_Z]]
  let z = BARREL_Z
  for (const [d, h] of CYLINDERS) {
    points.push([d / 2, z], [d / 2, z + h])
    z += h
  }
  points.push([0, z])
  return polygon(points)
}

// (radius, z) outline of the spherical cap: its base at DOME_Z.
const domeProfile = () => {
  const r = DOME_D / 2
  const zc = DOME_Z + DOME_H - r // sphere center
  const a = Math.sqrt(r * r - (DOME_Z - zc) ** 2) // base radius
  const mid = (Math.atan2(DOME_Z - zc, a) + Math.PI / 2) / 2
  return replicad.draw([0, DOME_Z]).lineTo([a, DOME_Z])
    .threePointsArcTo([0, DOME_Z + DOME_H], [r * Math.cos(mid), zc + r * Math.sin(mid)]).close()
}

// Bodies by material: what a part takes its references from (plate holes, lens axis).
const model = () => ({
  plate: extrudeZ(plateSketch(), 0, PLATE_E),
  body: union([extrudeZ(blockSketch(), PLATE_E, BARREL_Z), revolveZ(barrelProfile(), CENTER)]),
  lens: revolveZ(domeProfile(), CENTER),
})

const connector = (y0, y1) => extrudeZ(rect([PLATE_L / 2 - CONNECTOR.width / 2, y0], [PLATE_L / 2 + CONNECTOR.width / 2, y1]),
  PLATE_E, PLATE_E + CONNECTOR.height)

// The LED boards on the front, their pads on the hole pairs: the left one turned half a turn, both reaching outwards.
const LED_HOLE = CAMERA_IR_LED.holes.at[0]
const placeLeds = [
  (s) => s.rotate(180, [0, 0, 0], [0, 0, 1]).translate(HOLES[0][0] + LED_HOLE[0], HOLES[0][1] + LED_HOLE[1], PLATE_E),
  (s) => s.translate(HOLES[3][0] - LED_HOLE[0], HOLES[3][1] - LED_HOLE[1], PLATE_E),
]

const main = ({ leds = false } = {}) => {
  const m = model()
  return [
    body(m.plate, 'pcb'), body(m.body, 'blackPlastic'), body(m.lens, 'glass'),
    body(connector(CONNECTOR.latch, CONNECTOR.depth), 'blackPlastic'), body(connector(0, CONNECTOR.latch), 'whitePlastic'),
    ...irLed.photoresistor(LDR.at, PLATE_E, LDR),
    leds ? placeLeds.map((fn) => place(irLed.main(), fn)) : [],
  ]
}

// Datasheet: plate and its holes, the lens' widest ring, the overall height.
const dimensions = () => {
  const [[x0, yTop], [, yBottom], [x1]] = HOLES
  const ringZ = BARREL_Z + CYLINDERS.slice(0, 3).reduce((z, [, h]) => z + h, 0)
  return [
    dimension('plate', [0, 0, 0], [PLATE_L, 0, 0], [0, -4, 0]),
    dimension('plate', [PLATE_L, 0, 0], [PLATE_L, PLATE_H, 0], [4, 0, 0]),
    dimension('holes', [x0, yTop, PLATE_E], [x1, yTop, PLATE_E], [0, 3, 0]),
    dimension('holes', [x0, yBottom, PLATE_E], [x0, yTop, PLATE_E], [-4, 0, 0]),
    dimension('hole inset', [0, yTop, PLATE_E], [x0, yTop, PLATE_E], [0, 6, 0]),
    diameter('hole', [x1, yBottom, PLATE_E], HOLE_DIAM),
    diameter('lens', [CENTER[0], CENTER[1], ringZ], CYLINDERS[2][0]),
    dimension('height', [PLATE_L, 0, 0], [PLATE_L, 0, DOME_Z + DOME_H], [4, -4, 0]),
  ]
}

// What a printed part needs to hold the camera.
const CAMERA_IR_175 = {
  size: [PLATE_L, PLATE_H],
  thickness: PLATE_E,
  leds: { thickness: CAMERA_IR_LED.thickness }, // on the front, under the screws' heads
  holes: { size: HOLE_SIZE, diameter: HOLE_DIAM, at: HOLES },
  // The ribbon out of its connector: from the latch's edge, along -y, flat on the plate, its width along x.
  ribbon: { at: [PLATE_L / 2, 0, PLATE_E + CONNECTOR.height / 2], out: [0, -1, 0], across: [1, 0, 0], width: 16 },
  // The frame it is held by: its plate's back face, at its middle, z the lens's way, x along its length.
  back: frame([PLATE_L / 2, PLATE_H / 2, 0], [0, 0, 1], [1, 0, 0]),
}

module.exports = { main, model, dimensions, CAMERA_IR_175 }
