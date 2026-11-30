// VeezBot - veezbot.com
// An assembly step of the compact robot (assemblies/compact/robot.js): the UPS with its cells on the floor's standoffs, the
// 6 mm standoffs on it.
// Units: mm. Frame: assemblies/compact/robot.js.

const { BODY } = require('../../../lib/body')
const { compactRobot } = require('../robot')

const main = compactRobot(BODY, { tub: require('../../../parts/body-floor'), lid: require('../../../parts/body-lid'), show: ['floor', 'stack'], stackUpTo: 3 })

module.exports = { main }
