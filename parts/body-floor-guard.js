// VeezBot - veezbot.com
// Guard of the compact robot's underside: a thin plate between the four motor mounts, under the motor drivers and
// their wires, screwed from below on four male-female standoffs, one in each mount's inner ear (parts/motor-mount.js,
// the floor holds them: parts/body-floor.js): as close under the wires as two drivers' allow. It reaches between each
// side's two motors too, and walls rise to the floor where no mount closes it: the underside is shut. Print it open
// side up. Units: mm.
// Frame: the floor's (lib/body.js) seen from above, its underside at z = 0, the plate's top face (against the
// standoffs) at z = THICKNESS, the walls' top (against the floor) at z = HEIGHT.
// Sketch-first: the plate is one outline, the walls another, each extruded once, the holes cut from the plate, the
// walls' bevels (the motor mounts' chamfer) a profile along each.

const { body, copy, diameter, dimension } = require('../lib/occ')
const { BODY } = require('../lib/body')
const { SIZES, clearanceHoles, clearanceRadius, fastenerAt, screw, screwLength, standoffStud } = require('../lib/fasteners')
const { circle, extrudeX, extrudeY, extrudeZ, polygon, rect, union } = require('../lib/shapes')
const { MOTOR_MOUNT } = require('./motor-mount')
const { L298N_MINI } = require('../hardware/l298n-mini')

const THICKNESS = 1 // too thin for a countersink: the button heads stand under it
const WALL = 1
const CLEAR = 0.3 // between the walls and what they shut in
const BITE = 3 // least thread in a standoff
// Standoffs from the ears' seat down to the guard: two drivers' wires reach 9.35 under the floor, one's 7.
const STANDOFF = { size: MOTOR_MOUNT.ears.size, length: 8 }
const HEIGHT = THICKNESS + MOTOR_MOUNT.ears.seat + STANDOFF.length // up to the floor's underside

// Each mount's ear facing the robot's middle, where a standoff carries the guard, in the floor's frame.
const standoffPoints = (BODY) => BODY.motorMounts.map((m) => MOTOR_MOUNT.ears.at.map((p) => BODY.onMount(m, p))
  .reduce((a, b) => (Math.abs(b[0] - BODY.center[0]) < Math.abs(a[0] - BODY.center[0]) ? b : a)))

// The part for one version of the body (lib/body.js layout()).
const guardPart = (BODY) => {
  const { size } = STANDOFF
  const [CX] = BODY.center
  const standoffs = () => standoffPoints(BODY)

  // Each side's two mounts, seen from below: their faces (outer, inner: x), the gap between their rear ends (y).
  const sides = () => [-1, 1].map((side) => {
    const boxes = BODY.motorMounts.filter(({ at: [x] }) => Math.sign(x - CX) === side).map((m) => {
      const [p, q] = [MOTOR_MOUNT.footprint.min, MOTOR_MOUNT.footprint.max].map((c) => BODY.onMount(m, c))
      return { x: [Math.min(p[0], q[0]), Math.max(p[0], q[0])], y: [Math.min(p[1], q[1]), Math.max(p[1], q[1])] }
    }).sort((u, v) => u.y[0] - v.y[0])
    const [outer, inner] = side < 0 ? [boxes[0].x[0], boxes[0].x[1]] : [boxes[0].x[1], boxes[0].x[0]]
    return { side, outer, inner, gap: [boxes[0].y[1], boxes[1].y[0]], ends: [boxes[0].y[0], boxes[1].y[1]] }
  })

  // What it shuts in across the wheels' sides, symmetric about the middle: the drivers' boards and the floor's slot
  // their wires go up through (the other slot, its mirror, then in too).
  const covered = () => {
    const boards = BODY.driverTurns.flatMap((turn) => [0, L298N_MINI.size[0]].flatMap((x) => [0, L298N_MINI.size[1]].map((y) =>
      BODY.aroundCenter(turn, [BODY.driver.at[0] - x, BODY.driver.at[1] + y])[1])))
    const { center: [, cy], size: [, h] } = BODY.wireSlots.reduce((a, b) => (b.center[1] > a.center[1] ? b : a))
    const ys = [...boards, cy - h / 2, cy + h / 2]
    const half = Math.max(...ys.map((y) => Math.abs(y - BODY.center[1]))) + CLEAR
    return [BODY.center[1] - half, BODY.center[1] + half]
  }

  // The plate: between the mounts' inner faces from wall to wall across what it covers, as near the middle as it
  // allows, and between each side's two mounts, in from their outer faces by their chamfer (the walls in line with it).
  const plate = () => {
    const [l, r] = sides()
    const c = MOTOR_MOUNT.chamfer
    const [c0, c1] = covered()
    const [y0, y1] = [c0 - WALL, c1 + WALL]
    const middle = rect([l.inner, y0], [r.inner, y1])
    const gaps = [l, r].map(({ side, outer, inner, gap }) => rect([Math.min(outer - side * c, inner), gap[0]], [Math.max(outer - side * c, inner), gap[1]]))
    return { outline: union([middle, ...gaps]), l, r, y0, y1 }
  }

  // Walls up to the floor wherever no mount closes the box: across, past what it covers, between the mounts' inner
  // faces; across each side's gap.
  const walls = () => {
    const { l, r, y0, y1 } = plate()
    return union([
      rect([l.inner, y0], [r.inner, y0 + WALL]),
      rect([l.inner, y1 - WALL], [r.inner, y1]),
      ...[l, r].map(({ side, outer, gap }) => rect([outer - side * MOTOR_MOUNT.chamfer, gap[0]], [outer - side * (MOTOR_MOUNT.chamfer + WALL), gap[1]])),
    ])
  }

  // The walls' outer bottom edges cut at 45°, the motor mounts' chamfer: a triangle (across the wall, z) along each,
  // its hypotenuse through the edge's two ends of the cut.
  const bevels = () => {
    const { l, r, y0, y1 } = plate()
    const c = MOTOR_MOUNT.chamfer
    const cut = (u, dir) => polygon([[u - dir, -1], [u + dir * (c + 1), -1], [u - dir, c + 1]]) // outer face u, inward dir
    return [
      extrudeX(cut(y0, 1), l.inner, r.inner),
      extrudeX(cut(y1, -1), l.inner, r.inner),
      ...[l, r].map(({ side, outer, gap }) => extrudeY(cut(outer - side * c, -side), gap[0], gap[1])),
    ].reduce((a, b) => a.fuse(b))
  }

  // Inside each wall's foot, the material the bevel takes outside given back: a 45° triangle (across the wall, z) on
  // the plate along it, the wall as thick at its foot as above.
  const gussets = () => {
    const { l, r, y0, y1 } = plate()
    const c = MOTOR_MOUNT.chamfer
    const T = THICKNESS
    // inner face u, inward dir
    const fill = (u, dir) => polygon([[u - dir, T - 1], [u + dir * c, T], [u, T + c], [u - dir, T + c]])
    return [
      extrudeX(fill(y0 + WALL, 1), l.inner, r.inner),
      extrudeX(fill(y1 - WALL, -1), l.inner, r.inner),
      ...[l, r].map(({ side, outer, gap }) => extrudeY(fill(outer - side * (c + WALL), -side), gap[0], gap[1])),
    ].reduce((a, b) => a.fuse(b))
  }

  // The floor's column screw heads (parts/body-floor.js) where a wall's top meets the floor: a pocket round each.
  const headPockets = () => {
    const { dk, k } = SIZES[BODY.columns.size].socket
    return extrudeZ(union(BODY.columns.at.map((p) => circle(p, dk / 2 + CLEAR))), HEIGHT - k - CLEAR, HEIGHT + 1)
  }

  const main = () => {
    const { outline } = plate()
    const box = extrudeZ(outline, 0, THICKNESS).fuse(extrudeZ(walls(), THICKNESS, HEIGHT)).fuse(gussets())
    return [body(box.cut(extrudeZ(union(clearanceHoles(size, standoffs())), -1, THICKNESS + 1).fuse(bevels()).fuse(headPockets())))]
  }

  // Its screws, from below into the standoffs' bores (as deep as their stud is long).
  const held = () => {
    const guardScrew = screw({ size, length: screwLength(THICKNESS + BITE, THICKNESS + standoffStud(size)), head: 'button' })
    return standoffs().map((p) => fastenerAt(copy(guardScrew), [...p, 0], '-z'))
  }

  // Datasheet: the screw pattern (two rows), the thickness, the height.
  const dimensions = () => {
    const at = standoffs()
    const rows = [0, 1].map((r) => at.filter(([, y]) => (y < BODY.center[1]) === (r === 0)).sort((p, q) => p[0] - q[0]))
    const z = THICKNESS
    return [
      ...rows.map(([p, q], r) => dimension('standoffs', [p[0], p[1], z], [q[0], q[1], z], [0, r ? 4 : -4, 0])),
      dimension('rows', [rows[0][0][0], rows[0][0][1], z], [rows[0][0][0], rows[1][0][1], z], [-4, 0, 0]),
      dimension('thickness', [...rows[0][1], 0], [...rows[0][1], z], [4, 0, 0]),
      dimension('height', [rows[0][1][0], plate().y0, 0], [rows[0][1][0], plate().y0, HEIGHT], [0, -4, 0]),
      diameter('hole', [...rows[0][0], z], 2 * clearanceRadius(size)),
    ]
  }

  return { main, held, dimensions }
}

// Its top face under the floor's underside (lib/body.js frame).
const BODY_FLOOR_GUARD = { thickness: THICKNESS, standoff: STANDOFF, standoffPoints, top: -(MOTOR_MOUNT.ears.seat + STANDOFF.length) }

module.exports = { ...guardPart(BODY), guardPart, BODY_FLOOR_GUARD }
