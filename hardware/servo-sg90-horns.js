// VeezBot - veezbot.com
// The two SG90 horns side by side, arm(s) up: single arm, double arm. Units: mm.

const { body } = require('../lib/occ')
const { horn } = require('./servo-sg90')

const main = () => [body(horn({ sides: 1 }), 'blackPlastic'), body(horn({ sides: 2 }).translate(0, 12, 0), 'blackPlastic')]

module.exports = { main }
