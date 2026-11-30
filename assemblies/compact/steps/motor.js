// VeezBot - veezbot.com
// An assembly step of the compact robot (assemblies/compact/robot.js): an N20 motor pressed into its motor mount.
// Units: mm. Frame: parts/motor-mount.js.

const mount = require('../../../parts/motor-mount')

const main = () => [mount.main(), mount.held()]

module.exports = { main }
