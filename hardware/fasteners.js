// VeezBot - veezbot.com
// Catalog of the modeled fasteners: one row per size, columns socket / button / countersunk screw, nut, washer,
// hex standoffs: female-female 6 and 20 mm, male-female 6 and 20 mm.
// Each item stands on the floor (z = 0): the fastener convention puts the shank below z = 0.

const { place } = require('../lib/occ')
const { SIZES, screw, nut, washer, standoff } = require('../lib/fasteners')

const SPACING = 11

const main = () => Object.keys(SIZES).flatMap((size, row) => {
  const length = SIZES[size].d * 3
  const items = [
    screw({ size, length, head: 'socket' }),
    screw({ size, length, head: 'button' }),
    screw({ size, length, head: 'countersunk' }),
    nut({ size }),
    washer({ size }),
    ...[6, 20].map((length) => standoff({ size, length })),
    ...[6, 20].map((length) => standoff({ size, length, male: true })),
  ]
  return items.flatMap((item, col) =>
    place(item, (s) => s.translate(col * SPACING, -row * SPACING, -s.boundingBox.bounds[0][2])))
})

module.exports = { main }
