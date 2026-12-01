// VeezBot - veezbot.com
// Top plate: carries the Raspberry Pi 3 B+, the camera extension on its front end. Units: mm.
// Frame: lib/chassis.js.

const { body, dimension } = require('../lib/occ')
const { CHASSIS, plate, plateDimensions } = require('../lib/chassis')
const { roundedRect } = require('../lib/shapes')

// Passage for the camera's flat cable, 22 mm in from the front end.
const SLOT = { center: [CHASSIS.center[0] - 22, CHASSIS.center[1]], size: [4, 18], cornerRadius: 1 }

const slot = () => {
  const [[cx, cy], [w, h]] = [SLOT.center, SLOT.size]
  return roundedRect([cx - w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], SLOT.cornerRadius)
}

const main = () => [body(plate([slot()]))]

// The plate's, plus where the cable slot is from the front edge and its length.
const dimensions = () => {
  const [[cx, cy], [w, h]] = [SLOT.center, SLOT.size]
  const T = CHASSIS.plate.thickness
  return [
    ...plateDimensions(),
    dimension('slot', [CHASSIS.plate.min[0], cy + h / 2, T], [cx - w / 2, cy + h / 2, T], [0, 3, 0]),
    dimension('slot', [cx, cy - h / 2, T], [cx, cy + h / 2, T], [0, 0, 3]),
  ]
}

module.exports = { main, dimensions }
