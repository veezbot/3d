// VeezBot - veezbot.com
// Top plate: carries the Raspberry Pi 3 B+, the camera extension on its front end. Units: mm.
// Frame: lib/chassis.js.

const { body } = require('../lib/occ')
const { CHASSIS, plate } = require('../lib/chassis')
const { roundedRect } = require('../lib/shapes')

// Passage for the camera's flat cable, 22 mm in from the front end.
const SLOT = { center: [CHASSIS.center[0] - 22, CHASSIS.center[1]], size: [4, 18], cornerRadius: 1 }

const slot = () => {
  const [[cx, cy], [w, h]] = [SLOT.center, SLOT.size]
  return roundedRect([cx - w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], SLOT.cornerRadius)
}

const main = () => [body(plate([slot()]))]

module.exports = { main }
