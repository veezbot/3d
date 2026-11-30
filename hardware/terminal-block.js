// VeezBot - veezbot.com
// PCB screw terminal block, the small green kind (2.54 mm pitch), 2 poles by default: a wire stripped and pushed in
// its front entry, clamped by the screw on top. Generic model: its outline and pitch to check against the one bought.
// Units: mm.
// Frame: on the PCB's top face (z = 0), poles along x from the origin (pole i at x = i pitch), entries towards -y,
// pins down through the PCB.
// Sketch-first: the block is a side-view (y, z) profile extruded along x minus the entries (one front view) and the
// screw wells (one top view); the screws are revolved profiles, their slots one top view; the pins one top view.

const { body, diameter, dimension } = require('../lib/occ')
const { circle, extrudeX, extrudeY, extrudeZ, polygon, rect, revolveZ, union } = require('../lib/shapes')

const PITCH = 2.54
const DEPTH = 6.2 // along y
const HEIGHT = 8.2
const FRONT_HEIGHT = 5.8 // the front face under its chamfer
const CHAMFER = 2 // its top's run back from the front
const ENTRY = { size: [1.8, 1.8], z: 1.6 } // wire entry, its bottom over the PCB
const SCREW = { diameter: 1.9, well: 2.2, y: 0.5, head: 0.8, slot: 0.4, sink: 0.8 } // y: off the block's middle, to the back
const PIN = { size: 0.6, length: 3.5 }

// The block of `poles` poles: its x extent, the pole centers.
const extent = (poles) => [-PITCH / 2, (poles - 0.5) * PITCH]
const poleX = (poles) => Array.from({ length: poles }, (_, i) => i * PITCH)

const block = (poles) => {
  const [x0, x1] = extent(poles)
  const [y0, y1] = [-DEPTH / 2, DEPTH / 2]
  const side = polygon([[y0, 0], [y1, 0], [y1, HEIGHT], [y0 + CHAMFER, HEIGHT], [y0, FRONT_HEIGHT]])
  const entries = extrudeY(union(poleX(poles).map((x) => rect([x - ENTRY.size[0] / 2, ENTRY.z], [x + ENTRY.size[0] / 2, ENTRY.z + ENTRY.size[1]]))),
    y0 - 1, SCREW.y)
  const wells = extrudeZ(union(poleX(poles).map((x) => circle([x, SCREW.y], SCREW.well / 2))), WELL_FLOOR, HEIGHT + 1)
  return extrudeX(side, x0, x1).cut(entries.fuse(wells))
}

// Slotted screw heads, sunk in their wells, resting on the well's floor: the slot's bottom stays above it (a face on
// the floor's flickered through the slot).
const WELL_FLOOR = HEIGHT - SCREW.sink - SCREW.head
const screws = (poles) => {
  const top = WELL_FLOOR + SCREW.head
  const heads = union(poleX(poles).map((x) => revolveZ(polygon([[0, top - SCREW.head], [SCREW.diameter / 2, top - SCREW.head],
    [SCREW.diameter / 2, top], [0, top]]), [x, SCREW.y])))
  const slots = extrudeZ(union(poleX(poles).map((x) => rect([x - SCREW.diameter, SCREW.y - SCREW.slot / 2], [x + SCREW.diameter, SCREW.y + SCREW.slot / 2]))),
    top - SCREW.head / 2, top + 1)
  return heads.cut(slots)
}

const pins = (poles) => extrudeZ(union(poleX(poles).map((x) => rect([x - PIN.size / 2, SCREW.y - PIN.size / 2], [x + PIN.size / 2, SCREW.y + PIN.size / 2]))),
  -PIN.length, 0)

const main = ({ poles = 2 } = {}) => [
  body(block(poles), 'terminalGreen'),
  body(screws(poles), 'stainless'),
  body(pins(poles), 'stainless'),
]

// Datasheet: pitch, size, entry height.
const dimensions = () => {
  const poles = 2
  const [x0, x1] = extent(poles)
  return [
    dimension('pitch', [0, -DEPTH / 2, HEIGHT], [PITCH, -DEPTH / 2, HEIGHT], [0, -3, 0]),
    dimension('length', [x0, DEPTH / 2, 0], [x1, DEPTH / 2, 0], [0, 4, 0]),
    dimension('depth', [x1, -DEPTH / 2, 0], [x1, DEPTH / 2, 0], [4, 0, 0]),
    dimension('height', [x1, DEPTH / 2, 0], [x1, DEPTH / 2, HEIGHT], [4, 0, 0]),
    dimension('entry', [x0, -DEPTH / 2, 0], [x0, -DEPTH / 2, ENTRY.z], [-3, 0, 0]),
    diameter('screw', [0, SCREW.y, HEIGHT - SCREW.sink], SCREW.diameter),
  ]
}

// Where a wire goes in: pole i's entry center, the wire pushed in along +y.
const TERMINAL_BLOCK = {
  pitch: PITCH,
  size: [DEPTH, HEIGHT],
  extent,
  entry: (i) => [i * PITCH, -DEPTH / 2, ENTRY.z + ENTRY.size[1] / 2],
  into: [0, 1, 0],
}

module.exports = { main, dimensions, TERMINAL_BLOCK }
