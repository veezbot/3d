// VeezBot - veezbot.com
// IR LED board that comes with the IR camera (hardware/camera-ir-175.js), a pair screwed on its front: an IR LED under
// a lens, a photoresistor switching it at night, both powered through the two screw pads. Units: mm.
// Frame: PCB min corner at the origin, the screw pads' end at x = 0, the LED's round end at x = max, LED along +z.
// Sketch-first: PCB outline minus holes and the notch between the pads, extruded; LED and photoresistor revolved
// (radius, z) profiles.

const { body, diameter, dimension } = require('../lib/occ')
const { circle, extrudeZ, minus, polygon, rect, revolveZ, roundedRect, union } = require('../lib/shapes')

const SIZE = [28, 20]
const THICKNESS = 1
const PAD_RADIUS = 3 // the pads' rounded corners
const HOLES = { size: 'M2', diameter: 2.2, at: [[2.5, 3.25], [2.5, 16.75]] } // the camera's pitch: 13.5
const NOTCH = { at: [-1.5, SIZE[1] / 2], radius: 4.5 } // between the pads
const LED = { at: [SIZE[0] - SIZE[1] / 2, SIZE[1] / 2], base: [9, 5], barrel: 7.5, height: 14, lens: 2.5 } // base: [radius, height]
const LDR = { at: [7.5, 4.5], radius: 2.5, height: 6 }

const T = THICKNESS
const [L, W] = SIZE

// Pads' end with rounded corners, the LED's end a half disc.
const outline = () => minus(union([roundedRect([0, 0], [LED.at[0], W], PAD_RADIUS), rect([PAD_RADIUS, 0], [LED.at[0], W]),
  circle(LED.at, W / 2)]), [circle(NOTCH.at, NOTCH.radius), ...HOLES.at.map((p) => circle(p, HOLES.diameter / 2))])

// (radius, z) profiles, from the PCB's top face.
const ledBody = () => revolveZ(polygon([[0, T], [LED.base[0], T], [LED.base[0], T + LED.base[1]], [LED.barrel, T + LED.base[1]],
  [LED.barrel, LED.height], [LED.barrel - 1, LED.height], [LED.barrel - 1, LED.height - LED.lens], [0, LED.height - LED.lens]]), LED.at)
const ledLens = () => revolveZ(polygon([[0, LED.height - LED.lens], [LED.barrel - 1, LED.height - LED.lens],
  [LED.barrel - 1, LED.height - 0.5], [0, LED.height - 0.5]]), LED.at)
// A photoresistor in its black sleeve, standing on z0 at `at`: the glossy cell sunk in the sleeve's open top, below
// its rim (sitting on it, it stood out of the sleeve).
const PHOTO_CELL = { wall: 0.4, sink: 0.6, thickness: 0.3 }
const photoresistor = (at, z0, { radius, height }) => {
  const [r, top, { wall, sink, thickness }] = [radius - PHOTO_CELL.wall, z0 + height, PHOTO_CELL]
  return [
    body(revolveZ(polygon([[0, z0], [radius, z0], [radius, top], [r, top], [r, top - sink], [0, top - sink]]), at), 'blackPlastic'),
    body(revolveZ(polygon([[0, top - sink], [r, top - sink], [r, top - sink + thickness], [0, top - sink + thickness]]), at), 'ldr'),
  ]
}

const main = () => [
  body(extrudeZ(outline(), 0, T), 'pcb'),
  body(ledBody(), 'blackPlastic'),
  body(ledLens(), 'diffuser'),
  ...photoresistor(LDR.at, T, LDR),
]

// Datasheet: board, pads' hole pitch, the LED's height.
const dimensions = () => {
  const [[hx, hy0], [, hy1]] = HOLES.at
  return [
    dimension('board', [0, 0, 0], [L, 0, 0], [0, -4, 0]),
    dimension('board', [L, 0, 0], [L, W, 0], [4, 0, 0]),
    dimension('holes', [hx, hy0, T], [hx, hy1, T], [-5, 0, 0]),
    dimension('height', [L, 0, 0], [L, 0, LED.height], [4, -4, 0]),
    diameter('hole', [hx, hy0, T], HOLES.diameter),
    diameter('LED', [...LED.at, LED.height], 2 * LED.barrel),
  ]
}

// What the camera needs to carry it: its holes (the pads' end), thickness.
const CAMERA_IR_LED = { size: SIZE, thickness: T, holes: HOLES }

module.exports = { main, dimensions, photoresistor, CAMERA_IR_LED }
