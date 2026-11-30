// VeezBot - veezbot.com
// The compact robot, open: the floor and the lid on the four columns, the 2-cell UPS (hardware/ups-2s.js) with its
// cells and the Pi in view between them, on the floor with its motors, wheels and drivers under it
// (assemblies/compact/floor.js), a guard under them on the motor mounts; on the lid, the head (the pan servo dropped in the lid under its cap, the
// camera mount held out in front by the neck's two cheeks: its tilt servo's horn and a pivot screw) over the Pi's
// middle. Shown with the Pi 3 B+ (the Zero goes on parts/body-zero-adapter.js). compactRobot() builds it on any
// version of the body, wheels and drivers (assemblies/compact/open-3s.js, the assembly steps).
// Its propulsion, a choice (assemblies/compact/floor.js PROPULSION): on mecanum wheels the body stands higher.
// Its cables: the camera's ribbon up between the camera and its mount, over the head's back, down through the lid's
// slot behind the pan servo and along under the lid to the Pi's connector; the tilt servo's lead through the same
// slot; a 5 V and a GND line from the Pi's header, the servos' supply spliced on it over the Pi, the drivers' under
// the floor; the servos' signals and the drivers' inputs to the header, one plug per pin. The ribbon and the tilt servo's lead, from the
// head to the lid, are stretches the viewer bends as the head turns (lib/cables.js span()). With the gripper, its two
// servos' leads from its head (assemblies/compact/grab.js grabLeads()) over the floor, in through the front panel's
// notch, up the boards' front edge and over the Pi to the header (PINS.gripper).
// Options (lib/occ.js option(), off unless asked): the gripper on the floor's front (assemblies/compact/grab.js, its
// neck's back plate against the floor's front face, its tab screwed under the floor, the head hanging in front); the
// four panels closing the body (parts/body-panel-front.js, -back.js, -left.js, -right.js: between the floor and the
// lid, their pins in the plates' holes, the Pi's and the UPS's connectors and the microSD card through their
// openings); the buzzer in its sleeve under the lid, its wires to the header; a USB microphone in one of the Pi's
// ports, out the back.
// Exploded (the viewer's, lib/occ.js level()): the floor with what hangs under it (its guard a gap below), then each
// level of the stack (standoffs, UPS, standoffs, Pi, standoffs, the lid) and the head, each a gap above the one under
// it, every screw with the part that holds it; no cables.
// Joints the viewer turns: pan, tilt, the 4 wheels; with the gripper, lift and grip.
// Units: mm. Frame: lib/body.js (the floor's underside at z = 0), front towards -x.
// A body built once is copied for each place it goes (a transform consumes its shape).

const { bodies, copy, joint, level: atLevel, onto, option, place } = require('../../lib/occ')
const { BODY } = require('../../lib/body')
const { standoff } = require('../../lib/fasteners')
const { PLUG, SLEEVE, STIFFENER, WIRE_CLEAR: CLEAR, WIRE_DIAMETER, WIRE_STEP: STEP, lead, plug, pointThrough, ribbon, sleeve, span, stiffener, vector: { add, sub, scale, cross, dot }, wire } = require('../../lib/cables')
const parts = (name) => require(`../../parts/${name}`)
const hardware = (name) => require(`../../hardware/${name}`)

const { compactFloor, PROPULSION, WHEELS, PINS, LINE_COLORS, WIRE_COLORS } = require('./floor')
const { grabAssembly, grabLeads, onPlate, LEAD_KEYS, LEAD_COLORS } = require('./grab')
const { GRAB_NECK } = require('../../parts/grab-neck')

// What the servos may turn, degrees from rest: the pan servo's half turn; the tilt down until the lens nears the lid
// (parts/head-neck.js), up until the camera nuts on the mount's back near the neck's bar.
const PAN_RANGE = [-90, 90]
const TILT_RANGE = [-30, 55]

const BUZZER_COLORS = { signal: 'wireRed', gnd: 'wireBlack' }
const RIBBON_THICKNESS = 0.15
// The head's cables are as long as the farthest their ends get apart over the pan and tilt ranges, and this much
// more: the slack a turned head still leaves them.
const SLACK_MARGIN = 1.1
// The microphone in the B+'s middle USB pair, upper socket: its head, wider than the socket, stays inside the back
// panel's opening (parts/body-panel-back.js) and clear of the Ethernet port, over the UPS.
const MIC_SOCKET = { at: 27, socket: 1 }
const REACH_UNDER_LID = 6 // mm the ribbon runs straight out of the lid's slot and into the connector
const RIBBON_IN = 2 // how deep a ribbon's end goes in its connector
const UNDER_LID_SLACK = 5 // mm of ribbon past the straight run from the lid's slot to the Pi's camera connector

// Transforms as functions of a shape, applied in order (degrees, about axes through the origin or `at`).
const mv = (x, y, z) => (s) => s.translate(x, y, z)
const moved = (list, ...fns) => place(list, (s) => fns.reduce((acc, fn) => fn(acc), s))

// The servo bodies as hardware/servo-sg90.js main() gives them: what stays with the case, what turns with the horn
// (shaft, horn, horn screw).
const servoSplit = (list) => {
  const [caseBody, ...turning] = bodies(list)
  return { fixed: [caseBody], turning }
}

// A whole robot on one version of the body (lib/body.js layout()), each level of its stack tagged for the exploded view
// (floor, standoffs, UPS, ...). onGround: lifted so that the wheels stand on z = 0. show: what of it
// to draw (an assembly step: assemblies/compact/steps/**.js): 'under' (the floor, what hangs under it, its guard),
// 'floor' (the floor alone), 'stack' (on the floor), 'top' (the lid and the head), 'lid' (the lid and its pan servo,
// no head), 'cables', and the options 'gripper' and 'panels' (the closed body). stackUpTo: the stack's levels drawn,
// from the floor up (1 the first standoffs, 2 the UPS...).
const compactRobot = (BODY, { tub, lid, deck = null, wheel = WHEELS.round, drivers = 2, onGround = true, show = ['under', 'stack', 'top', 'cables'], stackUpTo = Infinity }) => {
  const F = compactFloor(BODY, { tub, wheel, drivers }) // the floor, what hangs under it, its wires to the slot
  const { driverPins, slotY } = F
  const neck = parts('head-neck')
  const part = parts('camera-mount')
  const L = BODY.levels
  const LID_LEVEL = deck ? 8 : 6 // the levels under it: see stack()

  // The stack on the four columns: standoffs, UPS, standoffs, Pi, standoffs up to the lid. With a deck (the 3-cell UPS,
  // its own columns): standoffs, UPS, standoffs, deck; on the deck the Pi's columns: standoffs, Pi, standoffs up to
  // the lid. A level of columns: [z, length, male, stack level] (lib/body.js: male-female under a board).
  const stack = () => {
    const drawn = (level) => level <= stackUpTo
    const columns = ({ size, at }, all) => {
      const levels = all.filter(([, , , level]) => drawn(level))
      const built = levels.map(([, length, male = false]) => [standoff({ size, length, male })])
      return at.map(([x, y]) => levels.map(([z, , , level], i) => atLevel(level, moved(copy(built[i]), mv(x, y, z)))))
    }
    const board = (level, shape) => (drawn(level) ? [atLevel(level, shape())] : [])
    const pi = () => moved([hardware('rpi-3b-plus').main(), microphone()], mv(0, 0, L.piBottom))
    const ups = board(2, () => moved(hardware(BODY.ups.model).main(), mv(...BODY.ups.at, L.upsBottom)))
    const S = BODY.spacers
    if (!deck) {
      return [ups, columns(BODY.columns, [[L.floorTop, S.ups, true, 1], [L.upsTop, S.pi, true, 3], [L.piTop, S.lid, false, 5]]), board(4, pi)]
    }
    return [
      ups,
      columns(BODY.columns, [[L.floorTop, S.ups, true, 1], [L.upsTop, S.deck, false, 3]]),
      board(4, () => moved([deck.main(), deck.held()], mv(0, 0, L.deckBottom))),
      columns(BODY.lid.columns, [[L.deckTop, S.pi, true, 5], [L.piTop, S.lid, false, 7]]),
      board(6, pi),
    ]
  }

  // The USB microphone plugged into the Pi, in the Pi's frame.
  const microphone = () => {
    const { RPI_3B_PLUS: PI } = hardware('rpi-3b-plus')
    const { main: mic, USB_MICROPHONE } = hardware('usb-microphone')
    const port = PI.ports.find((p) => p.sockets && p.at === MIC_SOCKET.at)
    return option('microphone', place(mic(), onto(USB_MICROPHONE.socket, port.sockets[MIC_SOCKET.socket]).place))
  }

  // Head in the neck's frame (pan axis, lid top): the neck, the tilt servo's shaft and horn set in it, the head turning
  // on the tilt axis with its servo's case, the camera, their screws and the pivot screw.
  const head = () => {
    const { tiltAxis, head: H } = neck.HEAD_NECK
    const onAxis = (list) => moved(list, H.place, mv(...tiltAxis))
    const [servo, ...rest] = part.held(neck.HEAD_NECK.tiltHorn)
    const tiltServo = servoSplit(servo)
    return [
      neck.main(),
      onAxis(tiltServo.turning),
      // The pivot screw is tapped in the head: it turns with it, in the neck's clearance hole.
      joint('tilt', { origin: tiltAxis, axis: [0, 1, 0], range: TILT_RANGE }, [onAxis([part.main(), tiltServo.fixed, rest]), neck.fasteners()]),
    ]
  }

  // The lid and what it holds: the pan servo's case, the cap over the servo's ears and its screws;
  // the pan servo's shaft and horn turn the head.
  const top = ({ withHead = true } = {}) => {
    const [servo, ...rest] = lid.held()
    const panServo = servoSplit(servo)
    const panAxis = [...BODY.panAxis, L.lidTop]
    const cap = parts('body-lid-cap')
    const [, capScrews] = cap.held() // the servo is the lid's
    return [
      moved([lid.main(), panServo.fixed, rest], mv(0, 0, L.lidBottom)),
      moved([cap.main(), capScrews], mv(...panAxis)),
      joint('pan', { origin: panAxis, axis: [0, 0, 1], range: PAN_RANGE }, [
        moved(panServo.turning, mv(0, 0, L.lidBottom)),
        ...(withHead ? [atLevel(1, moved(head(), mv(...panAxis)))] : []),
      ]),
    ]
  }

  // The cables, at rest, each a wire lying along a smooth curve through where it is held, close to the parts it runs
  // along. Out of its plug a jumper wire bends over the header and down past the boards' y = max edge, close along it
  // (the drivers' wires up from under the floor through its wire slot, the supply line down to it); the servos' leads
  // come over the header from the middle (-y), low over the plugs, their 5 V and GND wires on down outside the edge to
  // their splices on the line.
  const cables = () => {
    const { RPI_3B_PLUS: PI } = hardware('rpi-3b-plus')
    const { CAMERA_IR_175 } = hardware('camera-ir-175')
    const { SERVO_SG90 } = hardware('servo-sg90')
    const { CAMERA_MOUNT } = part
    const { tiltAxis, head: H } = neck.HEAD_NECK
    const panAxis = [...BODY.panAxis, L.lidTop]
    const plugBottom = L.piTop + PI.gpio.base
    const plugTop = plugBottom + PLUG.length
    const laneZ = plugTop + 1.6 // the leads, just over the plugs
    const pinAt = (n) => PI.gpio.pin(n)
    const Y1 = pinAt(1)[1] // the header's inner row
    const out = (fn, { at, out: dir }) => [pointThrough(at, fn), sub(pointThrough(add(at, dir), fn), pointThrough(at, fn))]
    const onHeadJoints = ['pan', 'tilt'] // what the head's points move with
    // A point on the head turned by `tilt` then `pan` degrees (Rodrigues about each axis).
    const turnAbout = (p, origin, [ax, ay, az], degrees) => {
      const a = (degrees * Math.PI) / 180
      const v = sub(p, origin)
      const k = [ax, ay, az]
      const kv = cross(k, v)
      const kdv = dot(k, v)
      return add(origin, v.map((c, i) => c * Math.cos(a) + kv[i] * Math.sin(a) + k[i] * kdv * (1 - Math.cos(a))))
    }
    const posed = (p, panDeg, tiltDeg) => turnAbout(turnAbout(p, add(tiltAxis, panAxis), [0, 1, 0], tiltDeg), panAxis, [0, 0, 1], panDeg)
    const steps = ([a, b]) => Array.from({ length: 13 }, (_, i) => a + ((b - a) * i) / 12)
    // The slack of a cable from `at` on the head to `to`, fixed: see SLACK_MARGIN.
    const headSlack = (at, to) => {
      const far = Math.max(...steps(PAN_RANGE).flatMap((p) => steps(TILT_RANGE).map((t) => Math.hypot(...sub(posed(at, p, t), to)))))
      return far * SLACK_MARGIN - Math.hypot(...sub(at, to))
    }
    // A cable's end on the head (a part's { at, out, across } through its placement), a stretch's first end.
    const headEnd = (fn, { at, out: dir, across }) => {
      const [p, o] = out(fn, { at, out: dir })
      return { at: p, out: o, across: out(fn, { at, out: across })[1], joints: onHeadJoints }
    }
    const onHead = (fn) => (s) => H.place(fn(s)).translate(...tiltAxis).translate(...panAxis)

    // Past the boards' edge, every wire close along it, side by side: the body's wire lane (lib/body.js), inside the
    // panels.
    const { edgeY } = BODY.wires
    // Out of the plug on pin n, over the header and down to `z` past the edge (path from the plug).
    const overEdge = (n, z) => {
      const [x, y] = pinAt(n)
      return [[x, y, plugTop], [x, y, plugTop + 1.2], [x, (y + edgeY) / 2, plugTop + 2.3], [x, edgeY - 0.3, plugTop + 0.6], [x, edgeY, plugTop - 3], [x, edgeY, z]]
    }
    // The other way: into the plug, from a wire arriving low over the header.
    const intoPlug = (n) => {
      const [x, y] = pinAt(n)
      return [[x, y, plugTop + 1.1], [x, y, plugTop]]
    }
    // A lead lying flat: across each point, level and square to its way (or `first` where it runs up or down).
    const flatAcross = (points, first) => points.reduce((acc, p, k) => {
      const way = sub(points[Math.min(k + 1, points.length - 1)], points[Math.max(k - 1, 0)])
      const level = cross([0, 0, 1], way)
      const prev = acc.at(-1) ?? first
      const a = Math.hypot(...level) < 0.3 * Math.hypot(...way) ? prev : level.map((v) => v / Math.hypot(...level))
      return [...acc, dot(a, prev) < 0 ? a.map((v) => -v) : a]
    }, [])

    // The lid's cable slot: the ribbon in its y = min part, the lead at its other end.
    const { center: [slotX, slotMid], size: [, slotL] } = BODY.lid.cableSlot
    const ribbonY = slotMid - slotL / 2 + 0.5 + CAMERA_IR_175.ribbon.width / 2
    const leadY = slotMid + slotL / 2 - 2.5
    const underLid = L.lidBottom - CLEAR // a lead against the lid's underside

    // Camera ribbon: along the camera mount (parts/camera-mount.js ribbonPath(): between the camera and the mount, up
    // and over the head's back), moving with the head; from there to the lid's slot, a stretch the head's turns bend;
    // through the slot; under the lid, in a smooth curve down into the Pi's camera connector (drawn by the viewer like
    // the stretches, its ends fixed, leaning sideways in its plane: flat runs swept between folds showed their seams).
    const ribbonRuns = () => {
      const { at: [cx, cy], size: [, , ch] } = PI.connectors.camera
      const [rx, ry] = [slotX, ribbonY]
      const w = CAMERA_IR_175.ribbon.width
      const onMount = onHead((s) => s)
      const { path, across, end } = CAMERA_MOUNT.ribbonPath()
      const inSlot = [rx, ry, L.lidTop]
      const headEndAt = headEnd(onMount, end)
      const stretch = span('camera ribbon', [{ ...headEndAt, bow: [0, 0, 1] }, { at: inSlot, out: [0, 0, 1], across: [0, 1, 0], bow: [1, 0, 0] }],
        { kind: 'ribbon', width: w, thickness: RIBBON_THICKNESS, material: 'ribbon', slack: headSlack(headEndAt.at, inSlot) })
      const below = [rx, ry, L.lidBottom - 0.5]
      const top = L.piTop + ch // the connector's
      const plug = [cx, cy, top + STIFFENER.length]
      // Its slack bulges back, away from the connector, in the upright plane through both ends: every bend is then
      // across its flat, the ribbon only twisting to the slant between them (a bulge off that plane, as +x, bent it
      // within its own plane: a fan). reach: the ends face each other over only 14 mm; a ribbon's default (half its
      // width) made both straight runs overlap in height, the curve looped back on itself.
      const back = scale(sub(below, plug).map((v, i) => (i < 2 ? v : 0)), 1 / Math.hypot(below[0] - plug[0], below[1] - plug[1]))
      const toPi = span('camera ribbon, under the lid', [{ at: below, out: [0, 0, -1], across: [0, 1, 0], bow: back },
        { at: plug, out: [0, 0, 1], across: [0, 1, 0], bow: back }],
      { kind: 'ribbon', width: w, thickness: RIBBON_THICKNESS, material: 'ribbon', reach: REACH_UNDER_LID, slack: UNDER_LID_SLACK })
      return [
        { ...ribbon(path.map((p) => pointThrough(p, onMount)), { across: out(onMount, { at: path[0], out: across })[1] }), joints: onHeadJoints },
        ...stretch,
        ribbon([inSlot, below], { width: w, across: [0, 1, 0] }),
        ...toPi,
        ribbon([[cx, cy, top - RIBBON_IN], plug], { width: w, across: [0, 1, 0] }),
        { shape: stiffener([cx, cy, top], [0, 0, 1], [0, 1, 0], w), material: 'stiffener' },
        { shape: onMount(stiffener(path[0], sub(path[1], path[0]), across, w)), material: 'stiffener', joints: onHeadJoints },
      ]
    }

    // The supply line: 5 V and GND from under the floor (compactFloor()) up through its wire slot, the GND wire further
    // along x, up beside the boards' edge, over the header and on over the Pi in front of it into its splice. A splice:
    // an upright heat-shrink sleeve closed at its bottom, every wire into its top: the line's, a jumper on into the
    // line's pin, both camera servos' wire of that supply. Where there is room over the Pi: in front of the header,
    // under the servos' lead ends, over the gripper's leads; the 5 V one nearer its pin (along -x), its wires in a lane
    // in front of the GND one's (they never cross).
    const below = F.throughSlot()
    const spliceZ = plugTop - 3 // the sleeves' middle
    const spliceAt = (k) => [pinAt(PINS.tilt)[0] + (k === 'vcc' ? 2.5 : 5), Y1 - 6.5, spliceZ]
    const spliceLane = { vcc: Y1 - 3.4, gnd: Y1 - 2.2 } // y of the wires from a splice to its pin
    // Where each wire goes into a splice's top (one per quarter): its end inside.
    const IN_SPLICE = { line: [-0.45, 0.45], jumper: [-0.45, -0.45], 0: [0.45, -0.45], 1: [0.45, 0.45] }
    const inSplice = (k, w) => add(spliceAt(k), [...IN_SPLICE[w], SLEEVE.length / 2 - 0.8])
    // Out of a splice's top (wire w) into its lane at z, along it to over the line's pin (the path from the splice).
    const toPin = (k, w, z) => {
      const p = inSplice(k, w)
      const px = pinAt(PINS.line[k])[0]
      const y = spliceLane[k]
      return [p, add(p, [0, 0, 1.6]), [p[0] - 0.8, y - 1, z], [p[0] - 2, y, z], [px + 1.2, y, z], [px, y + 0.8, z + 0.3]]
    }
    // Up from the floor's slot past the edge: through the slot at x, out over the floor to the edge, up it.
    const fromSlot = (x) => [[x, slotY, -1], [x, slotY, L.floorTop + 1], [x, (slotY + edgeY) / 2, L.floorTop + 2.5], [x, edgeY, L.floorTop + 6]]
    const supplyLine = () => ['vcc', 'gnd'].flatMap((k) => {
      const n = PINS.line[k]
      const [px, py] = pinAt(n)
      const { x, path: under, edit } = below.line[k]
      // The line's wire over its jumper's plug, the jumper under it.
      const top = spliceZ + SLEEVE.length / 2
      const path = [...toPin(k, 'line', top + 1.8), [px, py - 1.5, plugTop + 2.6], [px, py, plugTop + 2.6], ...overEdge(n, L.piBottom - 6).slice(2),
        ...[...fromSlot(x)].reverse(), ...[...under].reverse()]
      const jumper = [...toPin(k, 'jumper', top + 0.6), [px, py - 1.5, plugTop + 1.6], ...intoPlug(n)]
      return [[wire(path, { smooth: true, edit }), LINE_COLORS[k]], [wire(jumper, { smooth: true }), LINE_COLORS[k]],
        [sleeve(spliceAt(k), 'z'), 'blackPlastic']]
    })

    // A servo's lead from its case through `path` (across: one per point), its wires parting at its end: the signal
    // into its plug, the 5 V and GND back down into their splices' tops (its own quarter: layer 0 or 1).
    const servoLead = (path, across, signalPin, layer) => {
      const { count, pitch } = SERVO_SG90.lead
      const end = path.at(-1)
      const tail = (k) => {
        const i = LEAD_KEYS.indexOf(k)
        const x = end[0] + across.at(-1)[0] * (i - 1) * pitch
        const p = inSplice(k, layer)
        return [[x, end[1] + 0.5, end[2]], [x, end[1] + 0.9, end[2] - 0.8], [p[0], p[1] + 1.2, p[2] + 2.6], add(p, [0, 0, 1.6]), p]
      }
      const [px, py] = pinAt(signalPin)
      const signal = [[px, py - 2.2, laneZ], ...intoPlug(signalPin)]
      return lead(path, { count, pitch, across, smooth: true, tails: [tail('gnd'), tail('vcc'), signal] })
        .map((shape, i) => [shape, LEAD_COLORS[LEAD_KEYS[i]]])
    }

    // The tilt servo's lead: from its case down to the lid's slot, a stretch the head's turns bend, then through the
    // slot beside the ribbon, flat against the lid's underside past the pan servo, and down over the header.
    const tiltLead = () => {
      const inSlot = [slotX, leadY, L.lidTop]
      const { count, pitch } = SERVO_SG90.lead
      const back = [1, 0, 0] // its slack bulges out behind the ribbon's
      // Along the camera mount (parts/camera-mount.js leadExit(): out of its back, up beside the ribbon): on the head.
      const exit = CAMERA_MOUNT.leadExit()
      const onMount = onHead((s) => s)
      const inside = lead(exit.inside.map((p) => pointThrough(p, onMount)), { count, pitch, across: out(onMount, { at: exit.at, out: exit.across })[1], bend: 2.5 })
        .map((b, i) => ({ ...b, material: LEAD_COLORS[LEAD_KEYS[i]], joints: onHeadJoints }))
      const leadEnd = headEnd(onMount, exit)
      const leadStart = leadEnd.at
      const stretch = span('tilt servo lead', [{ ...leadEnd, bow: [0, 0, 1] },
        { at: inSlot, out: [0, 0, 1], across: [0, -1, 0], bow: back }], // across as the lead under the lid (flatAcross)
      { kind: 'wires', count, pitch, diameter: WIRE_DIAMETER, materials: LEAD_KEYS.map((k) => LEAD_COLORS[k]), slack: headSlack(leadStart, inSlot) })
      const [px] = pinAt(PINS.tilt)
      const path = [inSlot, [slotX, leadY, underLid + 1.2], [slotX - 2, leadY, underLid], [slotX - 12, leadY + 0.5, underLid],
        [px + 8, leadY + 2, underLid], [px + 1, leadY + 6, underLid], [px + 1, edgeY - 10.2, laneZ]]
      const across = flatAcross(path, [0, -1, 0])
      return [...inside, ...stretch, ...servoLead(path, across, PINS.tilt, 0)]
    }

    // The pan servo's lead: out of its case under the lid, along -x, then rising over the Pi to the header.
    const panLead = () => {
      const [start, dir] = out((s) => lid.BODY_LID.placeServo(s).translate(0, 0, L.lidBottom), SERVO_SG90.lead)
      const [px] = pinAt(PINS.pan)
      const path = [start, add(start, scale(dir, 2)), [start[0] - 5, start[1] + 3, start[2] + 1.5],
        [px, start[1] + 10, laneZ - 2], [px - 1, edgeY - 12.7, laneZ - 0.3], [px - 1, edgeY - 10.2, laneZ]]
      const across = flatAcross(path, [0, 1, 0])
      return servoLead(path, across, PINS.pan, 1)
    }

    // Each driver input from under the floor up through its slot, past the edge and up it, drifting to its column,
    // over into its plug, side by side: in the slot in their pins' order (PINS), none crossing.
    const driverWires = () => {
      const { inputs } = below
      if (inputs.some((a) => inputs.some((b) => (a.x - b.x) * (pinAt(a.n)[0] - pinAt(b.n)[0]) < 0))) throw new Error("robot: driver inputs out of their pins' order in the floor's slot (PINS)")
      return inputs.map((e) => {
        const { n, x, path: under, edit } = e
        const y = edgeY
        const path = [...under, ...fromSlot(x), [x, y, L.floorTop + 8], [x, y, L.floorTop + 10], [pinAt(n)[0], y, L.upsTop - 2.5],
          ...overEdge(n, L.upsTop).reverse()]
        return [wire(path.filter((q, k) => !k || Math.hypot(...sub(q, path[k - 1])) > 0.1), { smooth: true, edit }), WIRE_COLORS.input]
      })
    }

    // The buzzer's leads (in the lid's sleeve, parts/body-lid.js): a jumper's plug pushed on each, its wire on along y
    // under the lid, then over the header into its plug (side by side: they never cross).
    const BUZZER_PUSH = 6 // how far a lead goes into its plug
    const buzzerWires = () => lid.BODY_LID.buzzerLeads().map((tip, i) => {
      const [x, y, z] = add(tip, [0, 0, L.lidBottom])
      const open = y - BUZZER_PUSH
      const k = i ? 'gnd' : 'signal'
      const n = PINS.buzzer[k]
      const [px, py] = pinAt(n)
      const from = [x, open + PLUG.length, z]
      const path = [from, [x, from[1] + 3, z], [px, py - 5, plugTop + 2.2], [px, py - 1.5, plugTop + 1.6], ...intoPlug(n)]
      return [[plug([x, open, z], 'y'), 'blackPlastic'], [wire(path, { smooth: true }), BUZZER_COLORS[k]]]
    }).flat()
    const buzzerPins = Object.values(PINS.buzzer)

    // The gripper's servo leads (assemblies/compact/grab.js grabLeads(): out of its head, a stretch the lift bends, to
    // the back plate's top), on in the robot: back over the plate and the floor, in through the front panel's notch,
    // up the boards' front edge (lib/body.js frontX) side by side, then over the Pi, above its parts and under the
    // camera servos' leads, along x towards the header, the grip's nearer it: the lift's turns off first, over the
    // grip's. Each lead parts near its signal pin: the signal up into its plug from the Pi's middle; both 5 V wires
    // into one upright sleeve, both GND ones into another (a lane over the grip's lead, the grip's 5 V lower and a
    // step out), a wire on from each into its pin (PINS.gripper); the 5 V one over the camera servos' supply, against
    // the lid.
    const gripperWires = () => {
      const G = PINS.gripper
      const { frontX } = BODY.wires
      const { count, pitch } = SERVO_SG90.lead
      const colPitch = pinAt(3)[0] - pinAt(1)[0]
      const floorZ = L.floorTop + CLEAR
      const RUN = L.piTop + 8 // over the Pi
      const lane = { lift: Y1 - 9.5, grip: Y1 - 6.2 } // each turns onto its end (along +y) over the lead's width
      const ySup = Y1 - 5 // the supply wires' lane, the sleeves'
      const sleeveZ = RUN + 5.5 // the sleeves' middle
      const [sBottom, sTop] = [sleeveZ - SLEEVE.length / 2, sleeveZ + SLEEVE.length / 2]
      const vx = pinAt(G.vcc)[0]
      const gx = pinAt(G.gnd)[0]
      // Each lead's end (its wires parting, along +y), its wires along across there: the signal's side towards its plug.
      const ends = { lift: { at: [pinAt(G.lift)[0], Y1 - 5.7, RUN + 3], across: [-1, 0, 0] },
        grip: { at: [pinAt(G.grip)[0], Y1 - 3.7, RUN + 1.5], across: [1, 0, 0] } }
      const plate = onPlate()
      const placed = (p) => pointThrough(p, GRAB_NECK.place)
      const leads = Object.entries(plate).flatMap(([name, { at, across }]) => {
        const start = placed(at)
        const a = sub(placed(add(at, across)), start)
        const [y0, y, { at: [px, ye, ze], across: aEnd }] = [start[1], lane[name], ends[name]]
        const path = [start, [frontX - 1.2, y0, floorZ], [frontX, y0, floorZ + 1.2], [frontX, y0, floorZ + 5], [frontX, y, floorZ + 26],
          [frontX, y, RUN - 1.2], [frontX + 1.2, y, RUN], [px - 6, y, RUN], [px - 3, y, RUN + (ze - RUN) / 4], [px - 0.9, y + 0.9 * (ye - y) / 3, RUN + (ze - RUN) * 0.75], [px, ye, ze]]
        // Flat against the panel up the front, then lying flat over the Pi: its turn onto its end in its own plane.
        const acrossAt = [...path.slice(0, 6).map(() => a), ...flatAcross(path.slice(6), a)]
        if (dot(acrossAt.at(-1), aEnd) < 0.5) throw new Error(`robot: the gripper's ${name} lead ends the wrong way round`)
        const [gnd, vcc, signal] = name === 'lift'
          ? [
            [[px + 1.5, ye + 0.4, ze - 0.2], [px + 3, ySup, RUN + 2], [gx - 1.6, ySup, RUN + 2], [gx - 0.4, ySup, RUN + 3], [gx - 0.4, ySup, sBottom + 0.8]],
            [[px - 0.1, ye + 0.8, ze - 0.9], [px - 2, ySup, RUN + 2], [vx + 1.6, ySup, RUN + 2], [vx + 0.4, ySup, RUN + 3], [vx + 0.4, ySup, sBottom + 0.8]],
            [[px - 1.3, ye + 1, ze + 1.5], [px, Y1 - 2.4, plugTop + 0.8], [px, Y1, plugTop + 0.8], [px, Y1, plugTop]],
          ]
          : [
            [[px - 1.3, ye + 0.3, ze + 1.2], [px - 2.5, ye, RUN + 3], [px - 4, ySup, RUN + 3], [gx + 1.6, ySup, RUN + 3], [gx + 0.4, ySup, RUN + 3.6], [gx + 0.4, ySup, sBottom + 0.8]],
            [[px, ye + 0.9, ze - 0.9], [px - 1.5, Y1 - 3.4, RUN + 0.3], [px - 3, Y1 - 3.4, RUN + 0.3], [vx + 2, Y1 - 3.4, RUN + 0.3], [vx, ySup + 0.5, RUN + 3], [vx - 0.4, ySup, sBottom + 0.8]],
            [[px + 1, ye + 1.3, ze + 2.5], [px + colPitch / 2, Y1 - 1.5, plugTop + 0.7], [px + colPitch / 2, pinAt(G.grip)[1] - 0.9, plugTop + 0.7],
              [px, pinAt(G.grip)[1], plugTop + 0.6], [px, pinAt(G.grip)[1], plugTop]],
          ]
        return lead(path, { count, pitch, across: acrossAt, smooth: true, tails: [gnd, vcc, signal] })
          .map((shape, i) => [shape, LEAD_COLORS[LEAD_KEYS[i]]])
      })
      // From each sleeve's top on into its pin.
      const over = L.lidBottom - CLEAR // against the lid
      const [vPin, gPin] = [pinAt(G.vcc), pinAt(G.gnd)]
      const supply = [
        [wire([[vx, ySup, sTop - 0.8], [vx, ySup - 0.2, over - 0.6], [vx, ySup + 0.3, over], [vx, ySup + 1.5, over], [vx, vPin[1] - 2.5, over], [vx, vPin[1] - 1, plugTop + 1.6], ...intoPlug(G.vcc)], { smooth: true }), LINE_COLORS.vcc],
        [wire([[gx, ySup, sTop - 0.8], [gx, ySup + 1.3, sTop + 1.5], [gx, gPin[1] - 1.7, plugTop + 1.1], ...intoPlug(G.gnd)], { smooth: true }), LINE_COLORS.gnd],
        [sleeve([vx, ySup, sleeveZ], 'z'), 'blackPlastic'],
        [sleeve([gx, ySup, sleeveZ], 'z'), 'blackPlastic'],
      ]
      const plugs = [G.lift, G.grip, G.vcc, G.gnd].map(plugOn)
      return [...place(grabLeads(), GRAB_NECK.place), ...[...leads, ...supply, ...plugs].map(asBody)]
    }

    const used = [...Object.values(PINS.line), PINS.tilt, PINS.pan, ...driverPins.flat()]
    const plugOn = (n) => [plug([...pinAt(n), plugBottom]), 'blackPlastic']
    // cable: left out of the landing's model (scripts/hero.mjs). Stretches are markers.
    const asBody = (b) => (b.span ? b : Array.isArray(b) ? { ...(b[0].shape ? b[0] : { shape: b[0] }), material: b[1], cable: true } : { ...b, cable: true })
    return [
      ...[...ribbonRuns().map((s) => (s.span || s.material ? s : [s, 'ribbon'])), ...tiltLead()].map(asBody),
      ...[...supplyLine(), ...panLead(), ...driverWires(), ...used.map(plugOn)].map(asBody),
      option('buzzer', [...buzzerWires(), ...buzzerPins.map(plugOn)].map(asBody)),
      option('gripper', gripperWires()),
      ...F.wires(),
    ]
  }

  const drawn = {
    under: () => [F.bodies(), atLevel(-1, F.guard())],
    floor: () => tub.main(),
    stack,
    top: () => atLevel(LID_LEVEL, top()),
    lid: () => atLevel(LID_LEVEL, top({ withHead: false })),
    cables,
    panels: () => option('panels', ['body-panel-front', 'body-panel-back', 'body-panel-left', 'body-panel-right'].map((name) => { const p = parts(name); return p.placed(p.main()) })),
    gripper: () => option('gripper', place(grabAssembly(), GRAB_NECK.place)),
  }
  return () => moved(show.map((k) => drawn[k]()), mv(0, 0, onGround ? F.groundClearance : 0))
}

const CHOICES = { propulsion: Object.keys(PROPULSION) }
// The whole robot and its options: compactRobot()'s show.
const WITH_OPTIONS = ['under', 'stack', 'top', 'cables', 'gripper', 'panels']
const main = ({ propulsion = 'wheels' } = {}) => compactRobot(BODY, { tub: parts('body-floor'), lid: parts('body-lid'),
  ...PROPULSION[propulsion], show: WITH_OPTIONS, onGround: false })()
// Rendered besides (scripts/build.mjs): what veezbot.com's build pages and landing show (the configure page: each propulsion,
// gripper and panels combination).
const RENDERS = [['meca', 'gripper'], ['gripper', 'panels'], ['meca', 'panels'], ['meca', 'gripper', 'panels'], ['meca', 'exploded']]
const VIEW = { explode: 22 } // the gap above each level

module.exports = { main, CHOICES, RENDERS, VIEW, compactRobot }
