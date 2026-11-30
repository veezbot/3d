// VeezBot - veezbot.com
// Panels closing the compact robot's body (assemblies/compact/robot.js, its panels option), put on once it is built: the lid off,
// four panels stood on the floor's edge, the lid back on. Each holds by its pins: two under it in blind holes of the
// floor's top face, two over it in blind holes of the lid's underside (parts/body-floor.js, parts/body-lid.js), the
// pins on tabs inside the wall, clear of the boards. Four parts, one per face: this one, the front, and the back
// (parts/body-panel-back.js) carry the corners, both arcs of their end; the sides (parts/body-panel-left.js, -right.js)
// flat between them.
// The air slots, low and high, are symmetric about each face's middle; the openings are where the connectors are:
// the microSD card at the front, the Pi's USB ports in one rectangle at the back, the Pi's audio jack on the left
// (y = min) side, the UPS's charge jack and switch under it. The Pi's micro-USB, HDMI and Ethernet and the UPS's USB
// out stay closed (CLOSED).
// panelPart() builds them on any version of the body (lib/body.js layout()). Units: mm.
// Frame: lib/body.js, the panel's bottom face (on the floor's top face) at z = 0.
// Printed lying on its outer face: the pins come out flat, along the layers.
// Sketch-first: the wall a top view extruded once, the tabs one top view at each end, the pins circles; the openings
// one view of the wall face extruded through it, the connectors' rectangles then filleted at their corners.

const { body, diameter, dimension, place, replicad } = require('../lib/occ')
const { BODY } = require('../lib/body')
const { PRINT_CLEARANCE: C } = require('../lib/print')
const { circle, extrudeX, extrudeY, extrudeZ, rect, roundedRect, stadium, union } = require('../lib/shapes')
const { RPI_3B_PLUS } = require('../hardware/rpi-3b-plus')
const { PCB_THICKNESS } = require('../lib/raspberry-pi')
const { WIRE_DIAMETER } = require('../lib/cables')
const { GRAB_NECK } = require('./grab-neck')

const { makeVertex, measureDistanceBetween } = replicad

const BODY_2S = BODY

// Pins: their axis this far in from the outline (the hole keeps 1.5 mm of plate around it to the edge), on a tab past
// the wall's inner face.
const PIN = { diameter: 2.5, length: 1.6, inset: 3 }
const HOLE = { radius: PIN.diameter / 2 + C, depth: PIN.length + 0.3 } // in the floor and the lid
const TAB = { width: PIN.diameter + 1.6, around: 0.8, height: 3 } // around: plastic past the pin, inwards
const TOP_GAP = C // under the lid
const JOINT_GAP = 0.1 // each side of a joint between two panels
const MARGIN = 0.75 // around a connector
// Fillet on a connector opening's corners, across the wall: under half the narrowest step between two openings (the
// left side's audio jack over the UPS's charge jack, 1.25 mm).
const CORNER = 0.5
const SD_ACCESS = { width: 4, below: 2.5 } // the microSD card's opening, wider and lower than the slot: a fingernail
// A plug's body (width, height) where the connector stands deeper behind the wall than its plug reaches: the opening
// lets it in: the UPS's charge jack and USB out, set back from the panel's outer face.
const PLUG_BODY = { usbC: [12.5, 7], usbA: [16, 8.5], dcJack: [10, 10] } // [width, height]
const VENT = { width: 2, pitch: 5, end: 4 } // slots: width, spacing, margin to an end of the straight wall
// Connectors left behind the wall, no opening: the Pi's micro-USB, HDMI and Ethernet, the UPS's USB out.
const CLOSED = { pi: ['microUsb', 'hdmi', 'ethernet'], ups: ['usbA'] }

// Where the pins stand along each wall (from its middle, both ways), their tabs clear of the boards' columns; on the
// sides, of the wires down the GPIO side too (assemblies/compact/robot.js): under the lid between the servos' supply
// and the first driver's inputs at the front, past the column at the back; on the floor clear of its wire slot.
const END_PINS = 19
const SIDE_PINS = 24.6

// Each face: the Pi's edge it faces (lib/raspberry-pi.js), whether it runs along x (a side), its outline's side
// (-1: min, 1: max), its air slots' bands (high: over the Pi).
const FACES = {
  front: { edge: 'left', alongX: false, side: -1, high: true },
  back: { edge: 'right', alongX: false, side: 1, high: false },
  left: { edge: 'front', alongX: true, side: -1, high: true },
  right: { edge: 'back', alongX: true, side: 1, high: true },
}

const panelPart = (BODY, face) => {
  const { outer, inner, center: [CX, CY], cornerRadius: R, wall: WALL, levels: L } = BODY
  const [X0, Y0] = outer.min
  const [X1, Y1] = outer.max
  const F = FACES[face]
  const H = L.lidBottom - L.floorTop - TOP_GAP
  const rel = (z) => z - L.floorTop // a body height in the panel's frame
  const mid = F.alongX ? CX : CY // the face's middle, along it
  const outside = F.alongX ? (F.side < 0 ? Y0 : Y1) : (F.side < 0 ? X0 : X1) // its outer face
  const inwards = -F.side

  // Its pins, seen from above (lib/body.js frame).
  const pins = () => [-1, 1].map((s) => (F.alongX
    ? [CX + s * SIDE_PINS, outside + inwards * PIN.inset]
    : [outside + inwards * PIN.inset, CY + s * END_PINS]))

  // Its wall seen from above: the front and the back with both their corners' arcs; a side flat between them.
  const ring = () => BODY.outline().cut(roundedRect(inner.min, inner.max, R - WALL))
  const wallOutline = () => ({
    front: () => ring().intersect(rect([X0 - 1, Y0 - 1], [X0 + R - JOINT_GAP, Y1 + 1])),
    back: () => ring().intersect(rect([X1 - R + JOINT_GAP, Y0 - 1], [X1 + 1, Y1 + 1])),
    left: () => rect([X0 + R + JOINT_GAP, Y0], [X1 - R - JOINT_GAP, Y0 + WALL]),
    right: () => rect([X0 + R + JOINT_GAP, Y1 - WALL], [X1 - R - JOINT_GAP, Y1]),
  })[face]()
  // A tab around a pin: from inside the wall to past the pin, inwards.
  const tab = ([x, y]) => {
    const [w, a, b] = [TAB.width / 2, outside + inwards * WALL / 2, outside + inwards * (PIN.inset + PIN.diameter / 2 + TAB.around)]
    const [u0, u1] = [Math.min(a, b), Math.max(a, b)]
    return F.alongX ? rect([x - w, u0], [x + w, u1]) : rect([u0, y - w], [u1, y + w])
  }

  // The openings, as (along the wall, z in the panel) rectangles. The Pi's connectors on the edge this face faces (the
  // back's in one rectangle), the UPS's on it too; none for the CLOSED ones.
  const ports = () => {
    const pi = RPI_3B_PLUS.ports.filter((p) => p.edge === F.edge && !CLOSED.pi.includes(p.type)).map(({ type, at, side, size: [, w, h] }) => {
      const z = side === 'bottom' ? [L.piBottom - h, L.piBottom] : [L.piBottom + PCB_THICKNESS, L.piBottom + PCB_THICKNESS + h]
      const [gw, gz] = type === 'sdSlot' ? [SD_ACCESS.width, SD_ACCESS.below] : [0, 0]
      return { t: [at - w / 2 - MARGIN - gw / 2, at + w / 2 + MARGIN + gw / 2], z: [rel(z[0]) - MARGIN - gz, rel(z[1]) + MARGIN] }
    })
    const block = face === 'back' && pi.length
      ? [{ t: [Math.min(...pi.map((p) => p.t[0])), Math.max(...pi.map((p) => p.t[1]))], z: [Math.min(...pi.map((p) => p.z[0])), Math.max(...pi.map((p) => p.z[1]))] }] : pi
    const ups = (BODY.ups.ports ?? []).filter((p) => p.edge === F.edge && !CLOSED.ups.includes(p.type)).map(({ type, at, width, height }) => {
      const plug = PLUG_BODY[type] // its body, centered on the connector, is the opening
      const [w, h, m] = plug ? [...plug, 0] : [width, height, MARGIN]
      const [ct, cz] = [BODY.ups.at[F.alongX ? 0 : 1] + at, rel(L.upsTop + height / 2)]
      return { t: [ct - w / 2 - m, ct + w / 2 + m], z: [cz - h / 2 - m, cz + h / 2 + m] }
    })
    return [...block, ...ups]
  }

  // Air slots: low under the UPS, high over the Pi's side connectors (not at the back: its ports' opening); along the
  // straight part of the wall, symmetric about its middle.
  const vents = () => {
    const half = (F.alongX ? X1 - X0 : Y1 - Y0) / 2 - R - VENT.end - VENT.width / 2
    const n = Math.floor(half / VENT.pitch)
    const bands = [[TAB.height + 2, rel(L.upsBottom) - 2], ...(F.high ? [[rel(L.piTop) + 8, H - TAB.height - 2]] : [])]
    const r = VENT.width / 2
    return bands.flatMap(([z0, z1]) => Array.from({ length: 2 * n + 1 }, (_, i) => mid + (i - n) * VENT.pitch)
      .map((t) => stadium([t, z0 + r], [t, z1 - r], r)))
  }

  // The front's notch at the bottom, over the gripper (parts/grab-neck.js): its servos' leads in along the floor.
  const notch = () => {
    if (face !== 'front' || BODY !== BODY_2S) return []
    const [t0, t1] = GRAB_NECK.leadBand()
    return [roundedRect([t0 - C, -1], [t1 + C, WIRE_DIAMETER + 2 * C], 0.5)]
  }

  const portRects = () => ports().map(({ t, z }) => rect([t[0], z[0]], [t[1], z[1]]))
  const openings = () => union([...portRects(), ...vents(), ...notch()])
  const across = (drawing) => {
    const [a, b] = [outside + F.side, outside + inwards * (WALL + 1)].sort((u, v) => u - v)
    return F.alongX ? extrudeY(drawing, a, b) : extrudeX(drawing, a, b)
  }
  const through = () => across(openings())

  const main = () => {
    const tabs = () => union(pins().map(tab))
    const pinCircles = () => union(pins().map((p) => circle(p, PIN.diameter / 2)))
    const solid = extrudeZ(wallOutline(), 0, H)
      .fuse(extrudeZ(tabs(), 0, TAB.height))
      .fuse(extrudeZ(tabs(), H - TAB.height, H))
      .fuse(extrudeZ(pinCircles(), -PIN.length, 0))
      .fuse(extrudeZ(pinCircles(), H, H + PIN.length))
    // The openings cut, then the connectors' ones filleted at their corners, across the wall (the edges along it, on
    // the outer and inner faces, stay sharp).
    const cut = solid.cut(through())
    if (!ports().length) return [body(cut)]
    const ports3d = across(union(portRects()))
    const corners = (e) => e.inDirection(F.alongX ? 'Y' : 'X')
      .when(({ element }) => measureDistanceBetween(makeVertex(element.pointAt(0.5)), ports3d) < 1e-4)
    return [body(cut.fillet(CORNER, corners))]
  }

  // Datasheet: length, height, thickness, the pins (spacing, length, diameter).
  const dimensions = () => {
    const [[px0, py0], [px1, py1]] = pins()
    const ends = {
      front: [[X0, Y0], [X0, Y1]],
      back: [[X1, Y0], [X1, Y1]],
      left: [[X0 + R + JOINT_GAP, Y0], [X1 - R - JOINT_GAP, Y0]],
      right: [[X0 + R + JOINT_GAP, Y1], [X1 - R - JOINT_GAP, Y1]],
    }[face]
    const out = F.alongX ? [0, -4 * inwards, 0] : [-4 * inwards, 0, 0]
    const across = F.alongX ? [ends[0][0] + R + 5, outside] : [outside, ends[0][1] + R + 5]
    const thick = F.alongX ? [across[0], outside + inwards * WALL] : [outside + inwards * WALL, across[1]]
    return [
      dimension('length', [...ends[0], 0], [...ends[1], 0], out),
      dimension('height', [...ends[1], 0], [...ends[1], H], out),
      dimension('thickness', [...across, H], [...thick, H], [0, 0, 3]),
      dimension('pins', [px0, py0, -PIN.length], [px1, py1, -PIN.length], [0, 0, -3]),
      dimension('pin length', [px0, py0, H], [px0, py0, H + PIN.length], out),
      diameter('pin', [px0, py0, H + PIN.length], PIN.diameter),
    ]
  }

  // In place once the robot is built (lib/body.js frame, z the floor's top).
  const placed = (list) => place(list, (s) => s.clone().translateZ(L.floorTop))

  return { main, dimensions, placed, pins }
}

// The pins' holes of the floor and the lid, for one version of the body: their centers seen from above, radius, depth.
const panelHoles = (BODY) => ({ at: Object.keys(FACES).flatMap((f) => panelPart(BODY, f).pins()), radius: HOLE.radius, depth: HOLE.depth })

const { main, dimensions, placed } = panelPart(BODY, 'front')

module.exports = { main, dimensions, placed, panelPart, panelHoles }
