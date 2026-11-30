// VeezBot - veezbot.com
// Raspberry Pi 3 Model B+. Positions from the official mechanical drawing.

const { boardDimensions, raspberryPi, mounting } = require('../lib/raspberry-pi')

const BOARD = {
  size: [85, 56],
  components: [
    { type: 'usbADouble', edge: 'right', at: 9, overhang: 2.1 },
    { type: 'usbADouble', edge: 'right', at: 27, overhang: 2.1 },
    { type: 'ethernet', edge: 'right', at: 45.75, overhang: 2.1 },
    { type: 'microUsb', edge: 'front', at: 10.6, overhang: 1.2 },
    { type: 'hdmi', edge: 'front', at: 32, overhang: 1.5 },
    { type: 'jack', edge: 'front', at: 53.5 },
    { type: 'ffc15', at: [45, 11.5], name: 'camera' },
    { type: 'ffc15', at: [4, 28] }, // display
    { type: 'gpio', at: [32.5, 52.5] },
    { type: 'chip', at: [29, 32] },
    { type: 'sdSlot', edge: 'left', at: 28, side: 'bottom' },
  ],
}

const RPI_3B_PLUS = mounting(BOARD)

const main = () => raspberryPi(BOARD)
const dimensions = () => boardDimensions(BOARD)

module.exports = { main, dimensions, RPI_3B_PLUS }
