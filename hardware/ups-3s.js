// VeezBot - veezbot.com
// UPS board for 3 18650 cells in series: a 93 x 60 mm PCB, a 3-cell holder soldered on its top face, the charger and
// regulator parts under it. Four JST PH connectors on the x = 0 edge (charge input, switch, battery, 5 V out), a
// 2 x 3 I2C / power header and a boot button on the x = max edge, protection LEDs underneath. Its own hole pattern
// (86 x 46, M2.5), not the Pi's: it stacks on its own standoffs (lib/body.js, the 3S layout). Generic model: a 3S UPS
// board of this format, its outline and holes to check against the one bought. Units: mm.
// Frame: PCB min corner at the origin, PCB bottom face at z = 0, the holder and its cells on top, cells along x.
// Sketch-first: PCB outline minus holes, extruded; the holder's cradle one front-view (y, z) profile extruded along x,
// its end blocks and contacts top views; the cells side views extruded along x; the other parts plain boxes, one
// drawing per height.

const { body, diameter, dimension } = require('../lib/occ')
const { circle, extrudeX, extrudeZ, minus, rect, roundedRect, union } = require('../lib/shapes')

const SIZE = [93, 60]
const THICKNESS = 1.6
const CORNER_RADIUS = 3
const HOLE_INSET = [3.5, 7]
const HOLES = {
  size: 'M2.5',
  diameter: 3,
  at: [
    [HOLE_INSET[0], HOLE_INSET[1]],
    [SIZE[0] - HOLE_INSET[0], HOLE_INSET[1]],
    [HOLE_INSET[0], SIZE[1] - HOLE_INSET[1]],
    [SIZE[0] - HOLE_INSET[0], SIZE[1] - HOLE_INSET[1]],
  ],
}

const T = THICKNESS
const CELL = { diameter: 18.6, length: 65.2, pitch: 19.5 }
// Holder on the top face, between the hole columns: [x0, x1] along the cells, [y0, y1] across; floor: under the cells;
// end: the end blocks' length, height their top above the PCB.
const HOLDER = { x: [6, 83.5], y: [0.5, 59.5], floor: 1.2, end: 4.2, height: 19 }
const CELL_Y = [-1, 0, 1].map((i) => SIZE[1] / 2 + i * CELL.pitch)
const CELL_Z = T + HOLDER.floor + CELL.diameter / 2 // cells' axis
const GRIP = 3 // the cradle's rails rise this far above the cells' axis
const CONTACT = { width: 6.4, thickness: 0.4, z: [T + 3, T + 17] }
const INNER = [HOLDER.x[0] + HOLDER.end, HOLDER.x[1] - HOLDER.end] // between the end blocks
const CELL_X = (INNER[0] + INNER[1]) / 2

// Top face, x = 0 edge: JST PH 2-pin connectors, opening outwards: [depth, width, height], their outer face `overhang`
// past the edge; from y = 0: charge input, switch, battery, 5 V out.
const JST = { y: [17.5, 26.6, 35.7, 44.8], size: [5.8, 6, 4.5], overhang: 0.3 }
// Top face, x = max edge: the I2C / power header (2 x 3 socket), the boot button, the programming pads.
const HEADER = { min: [84.5, 15.5], max: [90.5, 24.5], height: 5 }
const BOOT = { min: [85.5, 30], max: [88.5, 34], height: 1.5 }
const PADS = { x: 85, y: [36, 41, 46], diameter: 1.8, height: 0.05 }

// Under the PCB, [x, y] centers and [x, y, height] sizes: inductor, SOP-8 / TSSOP chips, 2512 shunt resistors,
// protection LEDs.
const BOTTOM = [
  { at: [[28, 45.5]], size: [7.5, 7.5, 4], material: 'blackPlastic' },
  { at: [[72.8, 23.2], [63.7, 23.2], [54.4, 23.2], [72.8, 15.5], [63.7, 15.5], [54.4, 15.5], [24.7, 23.2], [24.7, 15.5], [38.4, 16.1]], size: [5, 4, 1.5], material: 'blackPlastic' },
  { at: [[51.4, 38.7]], size: [6.5, 4.4, 1.2], material: 'blackPlastic' },
  { at: [[49.7, 51.2], [49.7, 47.1], [40, 22.8]], size: [6.4, 3.2, 0.6], material: 'blackPlastic' },
  { at: [[87.4, 45.2], [87.4, 40.6], [87.4, 36.1]], size: [1.6, 0.8, 0.6], material: 'whitePlastic' },
]

const centered = ([x, y], [w, h]) => rect([x - w / 2, y - h / 2], [x + w / 2, y + h / 2])

// Cradle seen from the front, (y, z): a block from the PCB up past the cells' axis, cut by the three cells; the ribs
// between them grip the cells.
const cradle = () => {
  const [y0, y1] = HOLDER.y
  return extrudeX(minus(rect([y0, T], [y1, CELL_Z + GRIP]), CELL_Y.map((y) => circle([y, CELL_Z], CELL.diameter / 2 + 0.2))), ...INNER)
}

const holder = () => {
  const [y0, y1] = HOLDER.y
  const ends = union([HOLDER.x[0], INNER[1]].map((x) => rect([x, y0], [x + HOLDER.end, y1])))
  return cradle().fuse(extrudeZ(ends, T, T + HOLDER.height))
}

const cells = () => union(CELL_Y.map((y) => extrudeX(circle([y, CELL_Z], CELL.diameter / 2), CELL_X - CELL.length / 2, CELL_X + CELL.length / 2)))

const contacts = () => {
  const [x0, x1] = INNER
  const plates = CELL_Y.flatMap((y) => [[x0, x0 + CONTACT.thickness], [x1 - CONTACT.thickness, x1]].map(([a, b]) =>
    rect([a, y - CONTACT.width / 2], [b, y + CONTACT.width / 2])))
  return extrudeZ(union(plates), ...CONTACT.z)
}

const jsts = () => {
  const [d, w, h] = JST.size
  return extrudeZ(union(JST.y.map((y) => rect([-JST.overhang, y - w / 2], [d - JST.overhang, y + w / 2]))), T, T + h)
}

const bottom = () => BOTTOM.map(({ at, size: [w, h, z], material }) => body(extrudeZ(union(at.map((p) => centered(p, [w, h]))), -z, 0), material))

const main = () => [
  body(extrudeZ(minus(roundedRect([0, 0], SIZE, CORNER_RADIUS), HOLES.at.map((p) => circle(p, HOLES.diameter / 2))), 0, T), 'pcb'),
  body(holder(), 'blackPlastic'),
  body(cells(), 'cell'),
  body(contacts(), 'gold'),
  body(jsts(), 'whitePlastic'),
  body(extrudeZ(rect(HEADER.min, HEADER.max), T, T + HEADER.height), 'blackPlastic'),
  body(extrudeZ(rect(BOOT.min, BOOT.max), T, T + BOOT.height), 'whitePlastic'),
  body(extrudeZ(union(PADS.y.map((y) => circle([PADS.x, y], PADS.diameter / 2))), T, T + PADS.height), 'gold'),
  ...bottom(),
]

const ABOVE = Math.max(CELL_Z + CELL.diameter / 2, T + HOLDER.height, T + HEADER.height) - T // over the PCB's top face
const BELOW = Math.max(...BOTTOM.map(({ size }) => size[2]))

// Datasheet: board and holes, how high the cells stand, how deep the parts under it go, the cells' spacing.
const dimensions = () => {
  const [[x0, y0], [x1], [, y1]] = HOLES.at
  return [
    dimension('board', [0, 0, T], [SIZE[0], 0, T], [0, -5, 0]),
    dimension('board', [SIZE[0], 0, T], [SIZE[0], SIZE[1], T], [5, 0, 0]),
    dimension('holes', [x0, y1, T], [x1, y1, T], [0, 4, 0]),
    dimension('holes', [x0, y0, T], [x0, y1, T], [-5, 0, 0]),
    dimension('above', [SIZE[0], 0, T], [SIZE[0], 0, T + ABOVE], [4, -4, 0]),
    dimension('below', [0, 0, 0], [0, 0, -BELOW], [-4, -4, 0]),
    dimension('holder', [HOLDER.x[0], 0, T], [HOLDER.x[1], 0, T], [0, -4, 4]),
    dimension('cells', [HOLDER.x[1], CELL_Y[0], CELL_Z], [HOLDER.x[1], CELL_Y[2], CELL_Z], [4, 0, 0]),
    diameter('hole', [x1, y0, T], HOLES.diameter),
  ]
}

// What a printed part needs to carry the board: its holes, how far its parts go under it and over it (from its top
// face), the connectors on the x = 0 edge (the Pi's way: `edge`, `at` along it).
const UPS_3S = {
  size: SIZE,
  thickness: THICKNESS,
  holes: HOLES,
  below: BELOW,
  above: ABOVE,
  ports: JST.y.map((y) => ({ type: 'jst', edge: 'left', at: y, width: JST.size[1], height: JST.size[2], overhang: JST.overhang })),
}

module.exports = { main, dimensions, UPS_3S }
