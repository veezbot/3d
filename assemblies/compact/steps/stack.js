// VeezBot - veezbot.com
// An assembly step of the compact robot (assemblies/compact/robot.js): the stack on the floor, the floor alone
// under it: the 20 mm standoffs, the UPS with its cells, the 6 mm standoffs, the Pi, the 20 mm standoffs to the lid.
// Units: mm. Frame: assemblies/compact/robot.js.

const { BODY } = require('../../../lib/body')
const { compactRobot } = require('../robot')

const main = compactRobot(BODY, { tub: require('../../../parts/body-floor'), lid: require('../../../parts/body-lid'), show: ['floor', 'stack'] })

module.exports = { main }
