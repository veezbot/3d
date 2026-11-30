// VeezBot - veezbot.com
// Deck of the compact robot's open version on the 3-cell UPS (assemblies/compact/open-3s.js): a plate on the UPS's
// four columns, over its cells, carrying the Pi on its own four columns (the UPS's hole pattern is not the Pi's). Its
// outline the UPS's, a window in the middle for the wires up to the Pi and a view of the cells. Units: mm.
// Frame: lib/body.js, its bottom face at z = 0.
// Sketch-first: the plate is one drawing (outline minus holes and window) extruded once; the countersinks of the
// Pi's column screws one revolved profile each.
// Screws: from the top into the UPS's standoffs; from below, countersunk, into the Pi's standoffs.

const { body, copy, diameter, dimension } = require('../lib/occ')
const { BODY_3S: BODY } = require('../lib/body')
const { SIZES, clearanceHoles, clearanceRadius, fastenerAt, screw, screwLength } = require('../lib/fasteners')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { extrudeZ, minus, polygon, revolveZ, roundedRect, union } = require('../lib/shapes')

const { deck } = BODY
const T = deck.thickness
const CORNER_RADIUS = 3
const WINDOW = { margin: 5, rim: 8, cornerRadius: 4 } // margin: around the holes across; rim: along the ends
const BITE = 3.5 // in a standoff's thread

// Between the holes across (y), the rim at the ends (x): every hole stays in the bands outside it.
const window = () => {
  const ys = [...deck.columns.at, ...deck.piColumns.at].map(([, y]) => y)
  const cy = (deck.min[1] + deck.max[1]) / 2
  const y0 = Math.max(...ys.filter((y) => y < cy)) + WINDOW.margin
  const y1 = Math.min(...ys.filter((y) => y > cy)) - WINDOW.margin
  return roundedRect([deck.min[0] + WINDOW.rim, y0], [deck.max[0] - WINDOW.rim, y1], WINDOW.cornerRadius)
}

// The Pi's column screws countersunk (90°) in the underside: flush over the cells.
const countersinks = () => {
  const { size, at } = deck.piColumns
  const [r0, r1] = [clearanceRadius(size), SIZES[size].countersunk.dk / 2 + C]
  return union(at.map((p) => revolveZ(polygon([[0, -1], [r1, -1], [r1, 0], [r0, r1 - r0], [0, r1 - r0]]), p)))
}

const main = () => {
  const plate = extrudeZ(minus(roundedRect(deck.min, deck.max, CORNER_RADIUS), [
    ...clearanceHoles(deck.columns.size, deck.columns.at),
    ...clearanceHoles(deck.piColumns.size, deck.piColumns.at),
    window(),
  ]), 0, T)
  return [body(plate.cut(countersinks()))]
}

// The hardware it holds, in place (the viewer's ghosts, the assemblies): its screws.
const held = () => {
  const upsScrew = screw({ size: deck.columns.size, length: screwLength(T + BITE) })
  const piScrew = screw({ size: deck.piColumns.size, length: screwLength(T + BITE), head: 'countersunk' })
  return [
    deck.columns.at.map((p) => fastenerAt(copy(upsScrew), [...p, T], '+z')),
    deck.piColumns.at.map((p) => fastenerAt(copy(piScrew), [...p, 0], '-z')),
  ]
}

// Datasheet: outline, the UPS's columns, the Pi's, thickness.
const dimensions = () => {
  const [[x0, y0], [x1], [, y1]] = deck.columns.at
  const [[px0, py0], [px1], [, py1]] = deck.piColumns.at
  const [[mx, my], [Mx, My]] = [deck.min, deck.max]
  return [
    dimension('length', [mx, my, 0], [Mx, my, 0], [0, -5, 0]),
    dimension('width', [Mx, my, 0], [Mx, My, 0], [5, 0, 0]),
    dimension('UPS columns', [x0, y1, T], [x1, y1, T], [0, 0, 3]),
    dimension('UPS columns', [x1, y0, T], [x1, y1, T], [0, 0, 3]),
    dimension('Pi columns', [px0, py0, T], [px1, py0, T], [0, 0, 6]),
    dimension('Pi columns', [px0, py0, T], [px0, py1, T], [0, 0, 6]),
    dimension('thickness', [mx, my + 10, 0], [mx, my + 10, T], [-4, 0, 0]),
    diameter('column hole', [x0, y0, T], 2 * clearanceRadius(deck.columns.size)),
  ]
}

module.exports = { main, held, dimensions }
