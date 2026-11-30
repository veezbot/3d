// VeezBot - veezbot.com
// Panel of the compact robot's closed body (assemblies/compact/robot.js, its panels option), parts/body-panel-front.js's design on
// the back, both its corners' arcs: the Pi's USB and Ethernet in one rectangle centered on it; air slots low. Units: mm.
// Frame: lib/body.js, the panel's bottom face (on the floor's top face) at z = 0.
// Printed lying on its outer face.

const { BODY } = require('../lib/body')
const { panelPart } = require('./body-panel-front')

const { main, dimensions, placed } = panelPart(BODY, 'back')

module.exports = { main, dimensions, placed }
