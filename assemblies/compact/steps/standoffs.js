// VeezBot - veezbot.com
// An assembly step of the compact robot (assemblies/compact/robot.js): the floor alone and its four 20 mm standoffs.
// Units: mm. Frame: assemblies/compact/robot.js.

const { BODY } = require('../../../lib/body')
const { compactRobot } = require('../robot')

const main = compactRobot(BODY, { tub: require('../../../parts/body-floor'), lid: require('../../../parts/body-lid'), show: ['floor', 'stack'], stackUpTo: 1 })

module.exports = { main }
