// VeezBot - veezbot.com
// Lid of the compact robot's open version on the 3-cell UPS (assemblies/compact/open-3s.js): parts/body-lid.js on
// the 3S layout, the outline of its floor, on the Pi's columns. Units: mm.
// Frame: lib/body.js, its bottom face at z = 0.

const { BODY_3S } = require('../lib/body')
const { lidPart } = require('./body-lid')

module.exports = lidPart(BODY_3S)
