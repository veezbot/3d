// VeezBot - veezbot.com
// The two SG90 horns side by side, arm(s) up: single arm, double arm. Units: mm.

const { body, diameter, dimension } = require('../lib/occ')
const { horn, SERVO_SG90 } = require('./servo-sg90')

const DOUBLE_Y = 12

const main = () => [body(horn({ sides: 1 }), 'blackPlastic'), body(horn({ sides: 2 }).translate(0, DOUBLE_Y, 0), 'blackPlastic')]

// Datasheet: arm length (hub axis to tip axis), the holes along it, the hub.
const dimensions = () => {
  const { hub, arm, holes } = SERVO_SG90.horn
  const z = arm.thickness
  const last = holes.from + (holes.count - 1) * holes.pitch
  return [
    dimension('arm', [0, 0, z], [arm.length, 0, z], [0, -5, 0]),
    dimension('holes', [holes.from, 0, z], [last, 0, z], [0, 0, 2]),
    dimension('pitch', [holes.from, 0, z], [holes.from + holes.pitch, 0, z], [0, -2.5, 0]),
    diameter('hub', [0, 0, hub.top], hub.diameter, [0, 1, 0]),
    diameter('hole', [holes.from, 0, z], holes.diameter, [0, 1, 0]),
    dimension('double arm', [-arm.length, DOUBLE_Y, z], [arm.length, DOUBLE_Y, z], [0, 5, 0]),
  ]
}

module.exports = { main, dimensions }
