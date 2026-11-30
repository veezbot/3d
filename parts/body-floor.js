// VeezBot - veezbot.com
// Floor of the compact robot (assemblies/compact/robot.js): the motor mounts and the motor drivers underneath, the four
// standoffs of the stack on top (UPS board, Pi, lid), screwed from below; no walls, the UPS and the Pi in view between
// it and the lid (parts/body-lid.js), unless the panels are put on (parts/body-panel-front.js: their pins in its top
// face's blind holes). floorPart() builds it on any version of the body (parts/body-floor-3s.js).
// Units: mm.
// Frame: lib/body.js (Raspberry Pi axes, floor bottom face at z = 0).
// Sketch-first: the outline extruded once, minus the floor's holes and slots (one top view).
// Screws from below: tapped in the floor for the motor mounts (their inner ears a standoff's stud, the guard's:
// parts/body-floor-guard.js) and drivers, the columns' (socket heads) into the stack's standoffs.

const { body, copy, diameter, dimension, place } = require('../lib/occ')
const { BODY } = require('../lib/body')

const BODY_2S = BODY
const { clearanceHoles, clearanceRadius, fastenerAt, screw, screwLength, standoff, tapRadius } = require('../lib/fasteners')
const { circle, extrudeZ, roundedRect, union } = require('../lib/shapes')
const { MOTOR_MOUNT } = require('./motor-mount')
const { BODY_FLOOR_GUARD } = require('./body-floor-guard')
const { L298N_MINI } = require('../hardware/l298n-mini')
const { panelHoles } = require('./body-panel-front')
const { GRAB_NECK } = require('./grab-neck')

// The part for one version of the body (lib/body.js layout()).
const floorPart = (BODY) => {
  const { outer, floor, aroundCenter, outline } = BODY

  // Motor mount ears, mount turned 180° about x when its shaft faces y = 0: screws from below, tapped in the floor.
  const motorPoints = () => BODY.motorMounts.flatMap((m) => MOTOR_MOUNT.ears.at.map((p) => BODY.onMount(m, p)))
  const motorHoles = () => motorPoints().map((p) => circle(p, tapRadius(MOTOR_MOUNT.ears.size)))

  // Drivers upside down (turned 180° about y): x mirrored around their origin.
  const driverPoints = (turns = BODY.driverTurns) => turns.flatMap((turn) => L298N_MINI.holes.at.map(([x, y]) =>
    aroundCenter(turn, [BODY.driver.at[0] - x, BODY.driver.at[1] + y])))
  const driverHoles = () => driverPoints().map((p) => circle(p, tapRadius(L298N_MINI.holes.size)))

  // The hardware it holds (the viewer's ghosts, the assemblies): the screws tapped in the floor from below, through the
  // motor mounts' outer ears and the drivers' boards (`drivers`: how many the robot has, the first ones' holes
  // screwed); the guard's standoffs, their stud through the inner ears; the column screws into the standoffs.
  const BITE = 2 // least thread in the floor
  const COLUMN_BITE = 3.5 // in the standoff's thread
  const held = ({ drivers = BODY.driverTurns.length } = {}) => {
    const { size, seat } = MOTOR_MOUNT.ears
    const motorScrew = screw({ size, length: screwLength(seat + BITE, seat + floor) })
    const columnScrew = screw({ size: BODY.columns.size, length: screwLength(floor + COLUMN_BITE) })
    const driverScrew = screw({ size: L298N_MINI.holes.size, length: screwLength(L298N_MINI.thickness + BITE, L298N_MINI.thickness + floor) })
    const { standoffPoints, standoff: spec, top } = BODY_FLOOR_GUARD
    const inner = standoffPoints(BODY)
    const isInner = ([x, y]) => inner.some(([ix, iy]) => Math.hypot(x - ix, y - iy) < 1e-6)
    const guardStandoff = standoff({ ...spec, male: true })
    return [
      motorPoints().filter((p) => !isInner(p)).map((p) => fastenerAt(copy(motorScrew), [...p, -seat], '-z')),
      inner.map((p) => place(guardStandoff, (s) => s.clone().translate(...p, top))),
      driverPoints(BODY.driverTurns.slice(0, drivers)).map((p) => fastenerAt(copy(driverScrew), [...p, -L298N_MINI.thickness], '-z')),
      BODY.columns.at.map((p) => fastenerAt(copy(columnScrew), [...p, 0], '-z')),
    ]
  }

  // The gripper's neck (parts/grab-neck.js), on the floor's front: its tab's middle screw from below, tapped in the
  // floor, the front column screws through the tab (its screws are the neck's, longer than the floor's own). On the 2-cell body only: the gripper is placed on it.
  const grabHoles = () => (BODY === BODY_2S ? GRAB_NECK.floorScrews.at.map((p) => circle(p, tapRadius(GRAB_NECK.floorScrews.size))) : [])

  // Wire passages (lib/body.js wireSlots).
  const wireSlots = () => BODY.wireSlots.map(({ center: [cx, cy], size: [w, h] }) =>
    roundedRect([cx - w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], h / 2 - 0.01))

  // The panels' pins (parts/body-panel-front.js), in blind holes from the top face.
  const panelPinHoles = () => {
    const { at, radius, depth } = panelHoles(BODY)
    return extrudeZ(union(at.map((p) => circle(p, radius))), floor - depth, floor + 1)
  }

  const main = () => {
    const plate = extrudeZ(outline(), 0, floor)
    const tools = extrudeZ(union([...motorHoles(), ...driverHoles(), ...grabHoles(), ...wireSlots(), ...clearanceHoles(BODY.columns.size, BODY.columns.at)]), -1, floor + 1)
      .fuse(panelPinHoles())
    return [body(plate.cut(tools))]
  }

  // Datasheet: outside size, the columns' pattern, floor thickness, a wire slot from the floor's end (centered).
  const dimensions = () => {
    const [x0, y0] = outer.min
    const [x1, y1] = outer.max
    const [[px0, py0], [px1], [, py1]] = BODY.columns.at
    const { center: [sx, sy], size: [sw] } = BODY.wireSlots[0]
    return [
      dimension('length', [x0, y0, 0], [x1, y0, 0], [0, -5, 0]),
      dimension('width', [x1, y0, 0], [x1, y1, 0], [5, 0, 0]),
      dimension('floor', [x1, y1, 0], [x1, y1, floor], [4, 4, 0]),
      dimension('columns', [px0, py1, floor], [px1, py1, floor], [0, 0, 3]),
      dimension('columns', [px1, py0, floor], [px1, py1, floor], [0, 0, 3]),
      diameter('column hole', [px1, py0, floor], 2 * clearanceRadius(BODY.columns.size)),
      dimension('wire slot', [sx - sw / 2, sy, floor], [sx + sw / 2, sy, floor], [0, 0, 3]),
      dimension('wire slot', [x0, sy, floor], [sx - sw / 2, sy, floor], [0, 0, 3]),
    ]
  }

  return { main, held, dimensions }
}

module.exports = { ...floorPart(BODY), floorPart }
