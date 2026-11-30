// VeezBot - veezbot.com
// Panel of the compact robot's closed body (assemblies/compact/robot.js, its panels option), parts/body-panel-front.js's design on
// the y = max side (the GPIO's, its wires down inside), flat between the front's and the back's arcs: air slots low
// and high. Units: mm.
// Frame: lib/body.js, the panel's bottom face (on the floor's top face) at z = 0.
// Printed lying on its outer face.

const { BODY } = require('../lib/body')
const { panelPart } = require('./body-panel-front')

const { main, dimensions, placed } = panelPart(BODY, 'right')

module.exports = { main, dimensions, placed }
