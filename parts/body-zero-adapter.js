// VeezBot - veezbot.com
// Adapter for the Raspberry Pi Zero 2 W: takes the place of a larger board in the stack's columns (same outline as the
// A+, same thickness as a Pi's PCB, so the lid stays at the same height) and carries the Zero centered on it, screwed
// with nuts underneath. A rim under the window stiffens it, in the room the UPS leaves under the board. Units: mm.
// Frame: lib/body.js, its bottom face at z = 0.
// Sketch-first: plate (outline minus holes and window) and rim are top views, each extruded once; the header's slot a
// top view cut through both.

const { body, diameter, dimension, place } = require('../lib/occ')
const { BODY } = require('../lib/body')
const { clearanceHoles, clearanceRadius } = require('../lib/fasteners')
const { minus, extrudeZ, roundedRect } = require('../lib/shapes')
const { PCB_THICKNESS } = require('../lib/raspberry-pi')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { RPI_3A_PLUS } = require('../hardware/rpi-3a-plus')
const zero = require('../hardware/rpi-zero-2w')

const { RPI_ZERO_2W } = zero
const T = PCB_THICKNESS
const CORNER_RADIUS = 3
const RIM = { width: 2.5, depth: 2 }
const WINDOW_INSET = [10, 8] // from the outline: the rim clear of the nuts under the Zero's holes, both patterns outside

const SIZE = RPI_3A_PLUS.size
const [OX, OY] = BODY.zeroOffset
const ZERO_HOLES = RPI_ZERO_2W.holes.at.map(([x, y]) => [x + OX, y + OY])

const window = (grow = 0) => {
  const [ix, iy] = WINDOW_INSET.map((v) => v - grow)
  return roundedRect([ix, iy], [SIZE[0] - ix, SIZE[1] - iy], CORNER_RADIUS + grow)
}

// Under the Zero's GPIO header: its pins' soldered tails come through the board, past the window's ends.
const headerSlot = () => {
  const [[x0, y0], [x1, y1]] = [RPI_ZERO_2W.gpio.pin(1), RPI_ZERO_2W.gpio.pin(40)].map(([x, y]) => [x + OX, y + OY])
  const r = 1.27 + C
  return roundedRect([Math.min(x0, x1) - r, Math.min(y0, y1) - r], [Math.max(x0, x1) + r, Math.max(y0, y1) + r], r - 0.01)
}

const main = () => {
  const plate = extrudeZ(minus(roundedRect([0, 0], SIZE, CORNER_RADIUS), [
    ...clearanceHoles(BODY.columns.size, BODY.columns.at),
    ...clearanceHoles(RPI_ZERO_2W.holes.size, ZERO_HOLES),
    window(),
  ]), 0, T)
  const rim = extrudeZ(minus(window(RIM.width), [window()]), -RIM.depth, 0.01)
  return [body(plate.fuse(rim).cut(extrudeZ(headerSlot(), -RIM.depth - 1, T + 1)))]
}

// The hardware it holds, in place (the viewer's ghosts, the assemblies).
const held = () => place(zero.main(), (s) => s.translate(OX, OY, T))

// Datasheet: the column holes (the larger boards' pattern), the Zero's holes, thickness.
const dimensions = () => {
  const [[x0, y0], [x1], [, y1]] = BODY.columns.at
  const [[zx0, zy0], , [, zy1]] = ZERO_HOLES
  return [
    dimension('columns', [x0, y0, T], [x1, y0, T], [0, -5, 0]),
    dimension('columns', [x1, y0, T], [x1, y1, T], [5, 0, 0]),
    dimension('Zero holes', [zx0, zy0, T], [zx0, zy1, T], [0, 0, 3]),
    dimension('thickness', [0, 0, 0], [0, 0, T], [-4, -4, 0]),
    dimension('rim', [SIZE[0] / 2, WINDOW_INSET[1] - RIM.width, 0], [SIZE[0] / 2, WINDOW_INSET[1] - RIM.width, -RIM.depth], [0, -4, 0]),
    diameter('hole', [x0, y0, T], 2 * clearanceRadius(BODY.columns.size)),
  ]
}

const BODY_ZERO_ADAPTER = { thickness: T }

module.exports = { main, held, dimensions, BODY_ZERO_ADAPTER }
