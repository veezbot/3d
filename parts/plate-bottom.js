// VeezBot - veezbot.com
// Bottom plate: battery holder on top, motor mounts and motor drivers underneath. Units: mm.
// Frame: lib/chassis.js.
// Every hole and slot is drawn in the plate's one drawing, from the exported interfaces of what it holds.

const { body } = require('../lib/occ')
const { CHASSIS, aroundCenter, plate, plateDimensions } = require('../lib/chassis')
const { clearanceHoles } = require('../lib/fasteners')
const { PRINT_CLEARANCE } = require('../lib/print')
const { rect, roundedRect } = require('../lib/shapes')
const { MOTOR_MOUNT } = require('./motor-mount')
const { BATTERY_HOLDER } = require('../hardware/battery-holder-18650')
const { L298N_MINI } = require('../hardware/l298n-mini')

const [CX] = CHASSIS.center

// Strap around the battery holder, through slots on the rows of the Pi's mounting holes.
const STRAP_SLOT = { size: [14, 4], cornerRadius: 1 }

// Motor mount ears, mount turned 180° about x when its shaft faces y = 0.
const motorHoles = () => CHASSIS.motorMounts.flatMap(({ at: [mx, my], facing }) =>
  MOTOR_MOUNT.ears.at.map(([x, y]) => [mx + x, my + facing * y]))

// Holder turned 90°: its x along the chassis' y.
const pegSlits = () => BATTERY_HOLDER.pegs.at.map(([x, y]) => {
  const [bx, by] = CHASSIS.battery.at
  const [w, d] = BATTERY_HOLDER.pegs.size.map((v) => v + 2 * PRINT_CLEARANCE)
  const [sx, sy] = [bx - y, by + x]
  return rect([sx - d / 2, sy - w / 2], [sx + d / 2, sy + w / 2])
})

// Drivers upside down (turned 180° about y): x mirrored around their origin.
const driverHoles = () => CHASSIS.driverTurns.flatMap((turn) =>
  L298N_MINI.holes.at.map(([x, y]) => aroundCenter(turn, [CHASSIS.driver.at[0] - x, CHASSIS.driver.at[1] + y])))

const strapSlots = () => {
  const ys = [...new Set(CHASSIS.board.holes.at.map(([, y]) => y))]
  const [w, h] = STRAP_SLOT.size
  return ys.map((y) => roundedRect([CX - w / 2, y - h / 2], [CX + w / 2, y + h / 2], STRAP_SLOT.cornerRadius))
}

const main = () => [body(plate([
  ...clearanceHoles(MOTOR_MOUNT.ears.size, motorHoles()),
  ...clearanceHoles(L298N_MINI.holes.size, driverHoles()),
  ...pegSlits(),
  ...strapSlots(),
]))]

module.exports = { main, dimensions: plateDimensions }
