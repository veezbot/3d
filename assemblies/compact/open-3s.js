// VeezBot - veezbot.com
// The compact robot, open, on the 3-cell UPS (assemblies/compact/robot.js on hardware/ups-3s.js): the UPS on its own
// columns from the floor, a deck over its cells carrying the Pi, the lid on the Pi's columns. Joints the viewer
// turns: pan, tilt, the 4 wheels.
// Units: mm. Frame: lib/body.js lifted so that the wheels stand on z = 0, front towards -x.

const { BODY_3S } = require('../../lib/body')
const { compactRobot } = require('./robot')

const main = compactRobot(BODY_3S, {
  tub: require('../../parts/body-floor-3s'),
  lid: require('../../parts/body-lid-3s'),
  deck: require('../../parts/body-deck-3s'),
})

module.exports = { main }
