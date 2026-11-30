// VeezBot - veezbot.com
// UPS board for 2 18650 cells, a Waveshare UPS HAT (B): the cells in holders under a PCB of the Raspberry Pi's size,
// the Pi's mounting holes through it (it stacks under the Pi on standoffs). Charges from an 8.4 V jack, gives the Pi
// its 5 V and its battery gauge (an INA219 on I2C, 0x42) through four pogo pins pressing under the GPIO header's
// pins 2, 3, 5 and 9 (5 V, SDA, SCL, GND: no wire), a 5 V USB-A out, a slide on / off switch; on the Pi's front edge (its micro-USB and HDMI side), under them. Positions read off
// the board's photo, heights the usual parts': to check against the one bought (dimensions()). Units: mm.
// Frame: the Raspberry Pi's (lib/raspberry-pi.js): PCB min corner at the origin, PCB bottom face at z = 0, the cells
// hanging below along x.
// Sketch-first: PCB outline minus holes, extruded; each holder's cradle one front-view (y, z) profile extruded along x,
// its end blocks and contacts top views; the cells side views extruded along x; top components plain boxes, the pogo
// pins circles extruded.

const { body, diameter, dimension } = require('../lib/occ')
const { circle, extrudeX, extrudeY, extrudeZ, minus, rect, roundedRect, union } = require('../lib/shapes')
const { mounting } = require('../lib/raspberry-pi')
const { RPI_3B_PLUS } = require('./rpi-3b-plus')

const SIZE = [85, 56]
const THICKNESS = 1.6
const CORNER_RADIUS = 3
const { holes: PI_HOLES } = mounting({ size: SIZE }) // the Pi's pattern
const HOLES = { ...PI_HOLES, diameter: 3 }

const CELL = { diameter: 18.6, length: 65.2 } // under 67 mm, the holders' limit
// Clip holder of one cell, under the PCB, open below: [length along x, width along y]; floor: against the PCB; end:
// the end blocks' length, their height the holder's below the PCB.
const HOLDER = { size: [77.6, 20.4], floor: 1, end: 4.2, height: 20 }
const HOLDER_Y = [-1, 1].map((s) => SIZE[1] / 2 + s * HOLDER.size[1] / 2) // centers, side by side
const CELL_Z = -(HOLDER.floor + CELL.diameter / 2) // cell axis, below the PCB
// Spring and plate contacts on the end blocks' inner faces, between these heights below the PCB.
const CONTACT = { width: 6.4, thickness: 0.4, z: [-17, -3] }

// On top, at an edge: `at` along it, size [depth in from the edge, width along it, height], `overhang` past it.
const DC_JACK = { type: 'dcJack', edge: 'front', at: 51.5, size: [9, 7, 5.5], overhang: 0 } // the 8.4 V charger
const USB_A = { type: 'usbA', edge: 'front', at: 37, size: [14, 13.1, 5.7], overhang: 0.5 } // 5 V out
const SWITCH = { type: 'switch', edge: 'front', at: 17, size: [4, 13.1, 5.7], overhang: 0 } // a USB port's face
const BOOT = { type: 'button', edge: 'left', at: 11, size: [3.5, 6, 3.5], overhang: 0.3 } // its charger's firmware
const PORTS = [DC_JACK, USB_A, SWITCH]
// Under the Pi's header pins (their numbers), up to their soldered tails under it, on the 6 mm standoffs (lib/body.js
// PI_SPACER), on the pins' axes.
const POGO_PINS = { vcc: 2, sda: 3, scl: 5, gnd: 9 }
const POGO = { pins: Object.values(POGO_PINS).map((n) => RPI_3B_PLUS.gpio.pin(n)), base: { radius: 1.2, height: 2 }, radius: 0.5, height: 6 - RPI_3B_PLUS.gpio.tail }
const LEDS = { x: 76, y: [50, 52.5], size: [1.6, 0.8, 0.6] }

const cx = SIZE[0] / 2
const [HL, HW] = HOLDER.size

// Cradle seen from the front, (y, z): a block from the PCB down to the cell's axis, cut by the cell: its thin rails
// grip it above the axis.
const cradleSketch = (y) => minus(rect([y - HW / 2, CELL_Z], [y + HW / 2, 0]), [circle([y, CELL_Z], CELL.diameter / 2 + 0.2)])

const INNER = [cx - HL / 2 + HOLDER.end, cx + HL / 2 - HOLDER.end] // between the end blocks

const holders = () => {
  const [x0, x1] = INNER
  const ends = union(HOLDER_Y.flatMap((y) => [x0 - HOLDER.end, x1].map((x) => rect([x, y - HW / 2], [x + HOLDER.end, y + HW / 2]))))
  return extrudeX(union(HOLDER_Y.map(cradleSketch)), x0, x1).fuse(extrudeZ(ends, -HOLDER.height, 0))
}

const cells = () => union(HOLDER_Y.map((y) => extrudeX(circle([y, CELL_Z], CELL.diameter / 2), cx - CELL.length / 2, cx + CELL.length / 2)))

const contacts = () => {
  const [x0, x1] = INNER
  const plates = HOLDER_Y.flatMap((y) => [[x0, x0 + CONTACT.thickness], [x1 - CONTACT.thickness, x1]].map(([a, b]) =>
    rect([a, y - CONTACT.width / 2], [b, y + CONTACT.width / 2])))
  return extrudeZ(union(plates), ...CONTACT.z)
}

// A box on the top face at its edge, `overhang` past it.
const edgeBox = ({ edge, at, size: [d, w, h], overhang }) => {
  const outline = {
    front: () => rect([at - w / 2, -overhang], [at + w / 2, d - overhang]),
    back: () => rect([at - w / 2, SIZE[1] + overhang - d], [at + w / 2, SIZE[1] + overhang]),
    left: () => rect([-overhang, at - w / 2], [d - overhang, at + w / 2]),
    right: () => rect([SIZE[0] + overhang - d, at - w / 2], [SIZE[0] + overhang, at + w / 2]),
  }[edge]()
  return extrudeZ(outline, THICKNESS, THICKNESS + h)
}

// Through a front-edge part's outer face (y = -overhang): a side view (x, z) extruded `depth` in, or `out` past it.
const front = ({ overhang }, sketch, depth, out = 1) => extrudeY(sketch, -overhang - out, -overhang + depth)
const midZ = ({ size: [, , h] }) => THICKNESS + h / 2
// The ports' ways in: the charger's barrel hole round its pin, the USB plug's opening; the slide switch's slot along
// the edge, its black knob at one end (on).
const JACK_HOLE = { radius: 1.9, depth: 7, pin: 0.65, pinSink: 1.5 }
const USB_OPENING = { width: 12.5, height: 5.1, depth: 12.5 }
const SWITCH_SLIDE = { slot: [9, 2.6], depth: 1.5, knob: [3.5, 2.4], out: 1.5 }
const dcJack = () => edgeBox(DC_JACK).cut(front(DC_JACK, circle([DC_JACK.at, midZ(DC_JACK)], JACK_HOLE.radius), JACK_HOLE.depth))
const jackPin = () => extrudeY(circle([DC_JACK.at, midZ(DC_JACK)], JACK_HOLE.pin), -DC_JACK.overhang + JACK_HOLE.pinSink, -DC_JACK.overhang + JACK_HOLE.depth)
const usbA = () => {
  const [{ width: w, height: h, depth }, z] = [USB_OPENING, midZ(USB_A)]
  return edgeBox(USB_A).cut(front(USB_A, rect([USB_A.at - w / 2, z - h / 2], [USB_A.at + w / 2, z + h / 2]), depth))
}
const slideSwitch = () => {
  const { slot: [w, h], depth } = SWITCH_SLIDE
  const z = midZ(SWITCH)
  return edgeBox(SWITCH).cut(front(SWITCH, rect([SWITCH.at - w / 2, z - h / 2], [SWITCH.at + w / 2, z + h / 2]), depth))
}
const switchKnob = () => {
  const { slot: [sw], depth, knob: [w, h], out } = SWITCH_SLIDE
  const [x, z] = [SWITCH.at - sw / 2 + w / 2, midZ(SWITCH)]
  return front(SWITCH, rect([x - w / 2, z - h / 2], [x + w / 2, z + h / 2]), depth, out)
}

const pogoPins = () => {
  const { pins, base, radius, height } = POGO
  return extrudeZ(union(pins.map((p) => circle(p, base.radius))), THICKNESS, THICKNESS + base.height)
    .fuse(extrudeZ(union(pins.map((p) => circle(p, radius))), THICKNESS + base.height - 0.01, THICKNESS + height))
}

const main = () => [
  body(extrudeZ(minus(roundedRect([0, 0], SIZE, CORNER_RADIUS), HOLES.at.map((p) => circle(p, HOLES.diameter / 2))), 0, THICKNESS), 'pcb'),
  body(holders(), 'blackPlastic'),
  body(cells(), 'cell'),
  body(contacts(), 'gold'),
  body(dcJack(), 'blackPlastic'),
  body(jackPin(), 'stainless'),
  body(usbA(), 'stainless'),
  body(slideSwitch(), 'stainless'),
  body(switchKnob(), 'blackPlastic'),
  body(edgeBox(BOOT), 'stainless'),
  body(pogoPins(), 'gold'),
  body(extrudeZ(union(LEDS.y.map((y) => rect([LEDS.x, y - LEDS.size[1] / 2], [LEDS.x + LEDS.size[0], y + LEDS.size[1] / 2]))),
    THICKNESS, THICKNESS + LEDS.size[2]), 'whitePlastic'),
]

// Datasheet: board and holes (the Pi's), how deep the holders hang, the cells' spacing, the ports along the front
// edge, the pogo pins' height.
const dimensions = () => {
  const [[x0, y0], [x1], [, y1]] = HOLES.at
  const t = THICKNESS
  const top = (p) => t + p.size[2]
  return [
    dimension('board', [0, 0, t], [SIZE[0], 0, t], [0, -5, 0]),
    dimension('board', [SIZE[0], 0, t], [SIZE[0], SIZE[1], t], [5, 0, 0]),
    dimension('holes', [x0, y1, t], [x1, y1, t], [0, 4, 0]),
    dimension('holes', [x0, y0, t], [x0, y1, t], [-5, 0, 0]),
    dimension('holders', [0, 0, 0], [0, 0, -HOLDER.height], [-4, -4, 0]),
    dimension('cells', [cx + HL / 2, HOLDER_Y[0], CELL_Z], [cx + HL / 2, HOLDER_Y[1], CELL_Z], [4, 0, 0]),
    dimension('jack', [0, 0, top(DC_JACK)], [DC_JACK.at, 0, top(DC_JACK)], [0, -3, 0]),
    dimension('USB', [0, 0, top(USB_A)], [USB_A.at, 0, top(USB_A)], [0, -6, 0]),
    dimension('pogo pins', [...POGO.pins[0], t], [...POGO.pins[0], t + POGO.height], [3, 0, 0]),
    diameter('hole', [x1, y0, t], HOLES.diameter),
  ]
}

// What a printed part needs to carry the board: its holes, how far the holders hang below, the tallest part on top,
// the ports on its edges (the Pi's way: `edge`, `at` along it).
const UPS_2S = {
  size: SIZE,
  thickness: THICKNESS,
  holes: HOLES,
  below: HOLDER.height,
  above: Math.max(...[...PORTS, BOOT].map((p) => p.size[2]), LEDS.size[2]),
  holders: { size: HOLDER.size, y: HOLDER_Y, x: [cx - HL / 2, cx + HL / 2] },
  ports: PORTS.map(({ type, edge, at, size: [, width, height], overhang }) => ({ type, edge, at, width, height, overhang })),
  pogo: POGO_PINS, // the header pins they press under
}

// The viewer shows it cells up, like the 3-cell board (scripts/models.mjs).
const VIEW = { upsideDown: true }

module.exports = { main, dimensions, UPS_2S, VIEW }
