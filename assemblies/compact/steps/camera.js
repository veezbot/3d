// VeezBot - veezbot.com
// An assembly step of the compact robot (assemblies/compact/robot.js): the camera and its IR LED boards screwed on
// the camera mount, a spacer nut under the camera and a nut behind, before the tilt servo.
// Units: mm. Frame: parts/camera-mount.js.

const part = require('../../../parts/camera-mount')

const main = () => {
  const [, camera, [, cameraFasteners]] = part.held()
  return [part.main(), camera, cameraFasteners]
}

// Shown upside down: the camera and its LEDs in front.
const VIEW = { upsideDown: true }

module.exports = { main, VIEW }
