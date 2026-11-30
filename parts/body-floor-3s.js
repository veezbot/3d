// VeezBot - veezbot.com
// Floor of the compact robot's open version on the 3-cell UPS (assemblies/compact/open-3s.js): parts/body-floor.js
// on the 3S layout, a little wider and longer, the four standoffs of the UPS's own columns on top. Units: mm.
// Frame: lib/body.js (Raspberry Pi axes, floor bottom face at z = 0).

const { BODY_3S } = require('../lib/body')
const { floorPart } = require('./body-floor')

module.exports = floorPart(BODY_3S)
