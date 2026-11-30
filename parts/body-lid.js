// VeezBot - veezbot.com
// Lid of the compact robot, a flat plate screwed on the Pi's four columns of the stack. The pan servo drops in from the
// top through its opening, its ears resting on the top face; a cap (parts/body-lid-cap.js) covers them, the ear screws
// through cap, ears and plate into nuts against the plate's underside. The camera's flat cable and the tilt servo's lead
// go down through a slot behind it. The panels' pins, when they are put on (parts/body-panel-front.js), in blind holes of
// its underside. Under it, ahead of the pan servo, a sleeve the bare buzzer (hardware/buzzer.js) slides into, its sound
// port first against the sleeve's closed end on the y = 0 side, its leads out the open end for their Dupont jumpers.
// Print it upside down, its top on the bed: the sleeve then stands up. Units: mm.
// Frame: lib/body.js, its bottom face at z = 0.
// Built on the servo model, nothing retyped: the opening is the outline of the placed servo below its ears seen from
// above, offset (its wires go through first, folded along it, as in any servo cutout); the ear screws at the 2.5 mm
// circles found on it.
// Sketch-first: the plate is an outline extruded once, every hole and pocket a top view extruded once; the sleeve two
// side views (tube, closed end) extruded along y.

const { body, circles, copy, diameter, dimension, frame, log, onto, option, place, silhouette } = require('../lib/occ')
const { pointThrough } = require('../lib/cables')
const { BODY } = require('../lib/body')
const { clearanceHoles, clearanceRadius, fastenerAt, nut, screw, screwLength } = require('../lib/fasteners')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { circle, extrudeY, extrudeZ, minus, rect, roundedRect, union } = require('../lib/shapes')
const servo = require('../hardware/servo-sg90')
const buzzer = require('../hardware/buzzer')
const { panelHoles } = require('./body-panel-front')

const { SERVO_SG90 } = servo
const { BUZZER } = buzzer

// The buzzer's sleeve, its axis along y: over the Pi's corner by its power and HDMI plugs (clear above them), clear of
// the display connector and the columns at x < 7, of the pan servo at x > 24, of the y = 0 panel's ribs at y < 1.5.
// Bored to the buzzer's own diameter, slit along its bottom so it springs open and grips it; its end closed but for the
// port.
const SLEEVE = { x: 15, y: 2, wall: 1.2, slit: 4, port: 3 }

// The part for one version of the body (lib/body.js layout()).
const lidPart = (BODY) => {
  const { outline } = BODY
  const T = BODY.lid.thickness
  const [PX, PY] = BODY.panAxis

  // Puts a servo shape (hardware/servo-sg90.js frame) in place: shaft up on the pan axis, its case behind it (+x), the
  // ears' underside on the lid's top face.
  const placeServo = onto(SERVO_SG90.seat, frame([PX, PY, T], [0, 0, 1], [1, 0, 0])).place

  // The pan servo's horn: double arm, under the head's neck, along y.
  const HORN = { hornSides: 2, hornAngle: 90 }

  // The placed servo's body between two heights.
  const BAND = 100
  const between = (placedBody, z0, z1) =>
    placedBody.clone().intersect(extrudeZ(roundedRect([PX - BAND, PY - BAND], [PX + BAND, PY + BAND], 1), z0, z1))

  const earPoints = (placedBody) => {
    const found = circles(placedBody, (c) => Math.abs(c.radius - SERVO_SG90.ears.holeDiameter / 2) < 1e-6 && Math.abs(c.center[2] - T) < 1e-6)
    log(`body-lid: ear holes found on the servo at ${found.map((c) => c.center.slice(0, 2).map((v) => v.toFixed(2)).join(' ')).join(' | ')}`)
    return found.map((c) => c.center.slice(0, 2))
  }

  const slot = ([cx, cy], [w, h]) => roundedRect([cx - w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], Math.min(w, h) / 2 - 0.01)
  const cableSlot = () => slot(BODY.lid.cableSlot.center, BODY.lid.cableSlot.size)

  // Side view (x, z) of the sleeve under the lid's bottom face: the tube's top joined to the plate.
  const SLEEVE_OUT = BUZZER.radius + SLEEVE.wall
  const SLEEVE_Z = -SLEEVE_OUT // its axis
  const SLEEVE_END = SLEEVE.y + SLEEVE.wall // the closed end's inside face: the buzzer's top
  const sleeveSide = () => union([circle([SLEEVE.x, SLEEVE_Z], SLEEVE_OUT), rect([SLEEVE.x - SLEEVE_OUT, SLEEVE_Z], [SLEEVE.x + SLEEVE_OUT, 0.5])])
  const sleeve = () => {
    const tube = extrudeY(minus(sleeveSide(), [circle([SLEEVE.x, SLEEVE_Z], BUZZER.radius),
      rect([SLEEVE.x - SLEEVE.slit / 2, SLEEVE_Z - SLEEVE_OUT - 1], [SLEEVE.x + SLEEVE.slit / 2, SLEEVE_Z])]), SLEEVE_END, SLEEVE_END + BUZZER.height)
    const end = extrudeY(minus(sleeveSide(), [circle([SLEEVE.x, SLEEVE_Z], SLEEVE.port / 2)]), SLEEVE.y, SLEEVE_END)
    return tube.fuse(end)
  }
  // The buzzer in it: its port against the end, facing -y, its + lead towards +x.
  const placeBuzzer = onto(BUZZER.front, frame([SLEEVE.x, SLEEVE_END, SLEEVE_Z], [0, -1, 0], [1, 0, 0])).place

  const main = () => {
    const { body: servoBody } = servo.model()
    const placedBody = placeServo(servoBody)
    const ears = earPoints(placedBody)
    const below = silhouette(between(placedBody, T - BAND, T - 0.1), 'XY', 0) // the servo below its ears
    const plate = extrudeZ(outline(), 0, T).fuse(sleeve())
    const tools = extrudeZ(union([...clearanceHoles(BODY.lid.columns.size, BODY.lid.columns.at), cableSlot(),
      ...clearanceHoles(SERVO_SG90.ears.size, ears), below.offset(C, { lineJoinType: 'miter' })]), -1, T + 1)
    // The panels' pins (parts/body-panel-front.js), in blind holes from the underside.
    const { at, radius, depth } = panelHoles(BODY)
    const pinHoles = extrudeZ(union(at.map((p) => circle(p, radius))), -1, depth)
    return [body(plate.cut(tools.fuse(pinHoles)))]
  }

  // Its screws: into the columns' standoffs from the top; the nuts of the pan servo's ears under it (their screws come
  // with the cap).
  const COLUMN_BITE = 3.5 // in the standoff's thread
  const fasteners = () => {
    const { size, at } = BODY.lid.columns
    const column = screw({ size, length: screwLength(T + COLUMN_BITE) })
    const earNut = nut({ size: SERVO_SG90.ears.size })
    const ears = earPoints(placeServo(servo.model().body))
    return [
      at.map((p) => fastenerAt(copy(column), [...p, T], '+z')),
      ears.map((p) => fastenerAt(copy(earNut), [...p, 0], '-z')),
    ]
  }

  // The hardware it holds, in place (the viewer's ghosts, the assemblies).
  // The pan servo first, as hardware/servo-sg90.js main() gives it: body, shaft, horn, horn screw.
  const held = () => [place(servo.withHorn(HORN), placeServo), fasteners(), option('buzzer', place(buzzer.main(), placeBuzzer))]

  // Datasheet: the column holes (the Pi's pattern), the pan axis from the front edge and the side, the ear holes, the
  // cable slots.
  const dimensions = () => {
    const [[x0, y0], [x1], [, y1]] = BODY.lid.columns.at
    const [ox, oy] = BODY.outer.min
    const slotLength = (name, { center: [cx, cy], size: [w, h] }) => {
      const [along, half] = w > h ? [[1, 0], w / 2] : [[0, 1], h / 2]
      return dimension(name, [cx - along[0] * half, cy - along[1] * half, T], [cx + along[0] * half, cy + along[1] * half, T], [0, 0, 3])
    }
    const [[ex0, ey0], [ex1, ey1]] = earPoints(placeServo(servo.model().body))
    return [
      dimension('columns', [x0, y1, T], [x1, y1, T], [0, 0, 3]),
      dimension('columns', [x1, y0, T], [x1, y1, T], [0, 0, 3]),
      dimension('pan axis', [ox, PY, T], [PX, PY, T], [0, 0, 6]),
      dimension('pan axis', [PX, oy, T], [PX, PY, T], [0, 0, 6]),
      dimension('ear holes', [ex0, ey0, T], [ex1, ey1, T], [0, 0, 3]),
      slotLength('cable slot', BODY.lid.cableSlot),
      dimension('buzzer sleeve', [SLEEVE.x, SLEEVE.y, SLEEVE_Z], [SLEEVE.x, SLEEVE_END + BUZZER.height, SLEEVE_Z], [-SLEEVE_OUT - 3, 0, 0]),
      diameter('buzzer bore', [SLEEVE.x, SLEEVE_END + BUZZER.height, SLEEVE_Z], 2 * BUZZER.radius),
      dimension('thickness', [ox, oy + 10, 0], [ox, oy + 10, T], [-4, 0, 0]),
      diameter('column hole', [x0, y0, T], 2 * clearanceRadius(BODY.lid.columns.size)),
    ]
  }

  // Where the cap and the head go: the pan servo, its placement, the lid's top face.
  // The buzzer's leads, + first: their tips, pointing +y out of the sleeve.
  const buzzerLeads = () => BUZZER.leads.at.map(([x, y]) => pointThrough([x, y, -BUZZER.leads.length], placeBuzzer))
  const BODY_LID = { placeServo, horn: HORN, top: T, buzzerLeads }

  return { main, held, dimensions, BODY_LID }
}

module.exports = { ...lidPart(BODY), lidPart }
