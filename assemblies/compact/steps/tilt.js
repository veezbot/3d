// VeezBot - veezbot.com
// An assembly step of the compact robot (assemblies/compact/robot.js): the camera mount with its camera, the tilt
// servo screwed inside it.
// Units: mm. Frame: parts/camera-mount.js.

const part = require('../../../parts/camera-mount')

const main = () => [part.main(), part.held()]

module.exports = { main }
