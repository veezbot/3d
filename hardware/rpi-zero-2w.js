// VeezBot - veezbot.com
// Raspberry Pi Zero 2 W, GPIO header soldered (Zero 2 WH). Positions from the official mechanical drawing.

const { boardDimensions, raspberryPi, mounting } = require('../lib/raspberry-pi')

const BOARD = {
  size: [65, 30],
  components: [
    { type: 'miniHdmi', edge: 'front', at: 12.4, overhang: 0.5 },
    { type: 'microUsb', edge: 'front', at: 41.4, overhang: 1 }, // USB OTG
    { type: 'microUsb', edge: 'front', at: 54, overhang: 1 }, // power
    { type: 'ffc22', edge: 'right', at: 15 }, // camera
    { type: 'gpio', at: [32.5, 26.5] },
    { type: 'chip', at: [31, 13], material: 'blackPlastic' }, // RP3A0 SiP, no metal lid
    { type: 'sdSlot', edge: 'left', at: 16.9 },
  ],
}

const RPI_ZERO_2W = mounting(BOARD)

const main = () => raspberryPi(BOARD)
const dimensions = () => boardDimensions(BOARD)

module.exports = { main, dimensions, RPI_ZERO_2W }
