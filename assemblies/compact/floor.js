// VeezBot - veezbot.com
// The compact robot's floor and what hangs under it: the four motor mounts with their motors and wheels, the motor
// drivers upside down between them (one: each side's two motors in parallel on one of its channels, the left, y = 0,
// side's on A; two: driver A the left motors', B the right ones', a motor per channel) and their wires: each motor's two to its driver's outputs, the
// supply line and the drivers' inputs from their pads to the floor's wire slot, where the robot takes them on up to
// the Pi's header (assemblies/compact/robot.js). compactFloor() builds it on any version of the body
// (assemblies/compact/open-3s.js), wheels and number of drivers; shown with the robot's propulsions (PROPULSION, a
// choice: scripts/models.mjs CHOICES).
// Joints the viewer turns: the 4 wheels.
// Units: mm. Frame: lib/body.js (the floor's underside at z = 0).

const { against, copy, joint, onto, place } = require('../../lib/occ')
const { BODY } = require('../../lib/body')
const { SIZES, counterboreRadius } = require('../../lib/fasteners')
const { WIRE_CLEAR: CLEAR, WIRE_DIAMETER, WIRE_STEP: STEP, cornered, handRoutes, pointThrough, vector: { sub }, wire } = require('../../lib/cables')
const parts = (name) => require(`../../parts/${name}`)
// Its wires' routes placed by hand (the viewer's route tool), by configuration and wire name.
const route = handRoutes(__dirname, 'floor.wires.json')
const hardware = (name) => require(`../../hardware/${name}`)

const { MOTOR_MOUNT } = parts('motor-mount')
const { WHEEL_28 } = hardware('wheel-28')
const { MECANUM_50 } = hardware('mecanum-50')
const { L298N_MINI } = hardware('l298n-mini')
const { N20_MOTOR } = hardware('n20-motor')
const { RPI_3B_PLUS: PI } = hardware('rpi-3b-plus')

// The wheels a robot can take: size ({ radius, width, hub: the frame it goes on the shaft by }) and bodies (build(hand),
// in the wheel's frame). Mecanum wheels by hand: the rollers touching the ground
// lean towards the robot's center, so that it turns on the spot and moves sideways.
const WHEELS = {
  round: { size: WHEEL_28, build: () => hardware('wheel-28').main() },
  mecanum: { size: MECANUM_50, build: (hand) => hardware('mecanum-50').mecanum(hand) },
}
const WHEEL_GAP = 0.5 // between the motor mount and the rim

// What goes on which GPIO header pin: the standard wiring (server-lib's wiring.ts), which the model follows, never
// the other way: the supply line's 5 V and GND, each servo's signal, each driver's IN1 to IN4 (driver A, then B). One wire per header column, so that none crosses another over the header; the drivers' wires come up
// through the floor's wire slot in their pins' order (driver A's IN1, IN4, IN3, IN2 along the header: their order there,
// IN3 / IN4 swapped onto its pins as wired, pinOf()). GPIO 16 (pin 36) stays free (maintenance jumper).
const PINS = {
  line: { vcc: 2, gnd: 6 },
  tilt: 7,
  pan: 11,
  drivers: [[19, 26, 22, 24], [29, 31, 33, 37]], // as L298N_MINI.inputs
  buzzer: { signal: 15, gnd: 14 }, // AUX 1 (the server's wiring) and the GND beside it
  // The gripper's servos: their signals (the server's gripper arm and jaw), their supply spliced together onto a 5 V
  // and a GND pin of their own, all reached from the Pi's middle (-y).
  gripper: { lift: 13, grip: 32, vcc: 4, gnd: 25 },
}
const LINE_COLORS = { vcc: 'wireRed', gnd: 'wireBlack' }
// One color for every driver input, one for every motor wire: which input or tab is which, the wiring test finds
// (../server, wiring-test.ts); only the supply's polarity must be right.
// One driver: a motor's + wire green, its - yellow; two (mecanum): all green.
const WIRE_COLORS = { input: 'wireBlue', motor: ['wireGreen', 'wireYellow'] }

// Transforms as functions of a shape, applied in order (degrees, about axes through the origin or `at`).
const rx = (a) => (s) => s.rotate(a, [0, 0, 0], [1, 0, 0])
const ry = (a) => (s) => s.rotate(a, [0, 0, 0], [0, 1, 0])
const rz = (a, at = [0, 0, 0]) => (s) => s.rotate(a, at, [0, 0, 1])
const mv = (x, y, z) => (s) => s.translate(x, y, z)
const moved = (list, ...fns) => place(list, (s) => fns.reduce((acc, fn) => fn(acc), s))
// A cable body, or [shape or cable body (lib/cables.js wire()), material].
const asCable = (b) => (Array.isArray(b) ? { ...(b[0].shape ? b[0] : { shape: b[0] }), material: b[1], cable: true } : { ...b, cable: true })

// The floor of one version of the body (lib/body.js layout()), its printed part `tub`, in the floor's frame (not
// lifted): bodies(), the wires that stay under it (wires()) and those going on up through the slot (throughSlot()).
const compactFloor = (BODY, { tub, wheel = WHEELS.round, drivers = 2 }) => {
  // Where each driver sits (BODY.driverTurns: A on the floor slot's side, its inputs short, B on the y = 0 side, its
  // inputs along the board in one bundle; in their pins' order, A's go through the slot first). One: A.
  const driverTurns = BODY.driverTurns.slice(0, drivers)
  const near = 0 // A, by the slot, its inputs side by side against the board (nearInputs)
  const side = drivers === 1 ? -1 : 1 // B, the y = 0 side's: its wires along its board (flatBundle)
  const driverPins = PINS.drivers.slice(0, drivers)
  const routed = (name, path) => route(drivers === 1 ? 'one driver' : 'two drivers', name, path)
  const LINE_NAMES = { vcc: '5 V', gnd: 'GND' }
  const [CX, CY] = BODY.center
  // The mounts hang under the floor: its bottom face stands this high above the ground.
  const groundClearance = wheel.size.radius + MOTOR_MOUNT.motor.at[2]
  const pinX = (n) => PI.gpio.pin(n)[0]

  // Motor mount, its motor and wheel, hanging under the floor (mount upside down, shaft to `facing`). The wheel goes on
  // hub first, its spoked face outside, the hub boss against the mount's side. The wheel and the motor's shaft turn
  // about the shaft, its axis declared towards +y once placed: every wheel rolls forward the same way. A mecanum wheel's
  // hand from its corner: once placed, its ground roller's axle runs along (1, -hand) (hardware/mecanum-50.js frame
  // through the placing below), along the corner's diagonal for hand = -(x side)(y side).
  const drive = (built, { at: [x, y], facing }, index, withWheels = true) => {
    const hand = -Math.sign(x - CX) * Math.sign(y - CY)
    const onShaft = onto(wheel.size.hub, against(MOTOR_MOUNT.shaft, WHEEL_GAP))
    const axisZ = MOTOR_MOUNT.motor.at[2]
    const [can, plates, gears, shaft, boss, tabs] = copy(built.motor) // hardware/n20-motor.js main()
    const local = [
      copy(built.mount),
      [can, plates, gears, boss, tabs],
      joint(`wheel ${index + 1}`, { origin: [0, 0, axisZ], axis: [0, facing, 0] }, [
        shaft,
        ...(withWheels ? [place(copy(built.wheels[hand]), onShaft.place)] : []), // bore flat on the shaft's
      ]),
    ]
    return moved(local, facing < 0 ? rx(180) : ry(180), mv(x, y, 0))
  }

  // withWheels / withDrivers off: an assembly step before them (assemblies/compact/steps/*mounts.js).
  const bodies = ({ withWheels = true, withDrivers = true } = {}) => {
    const built = { mount: parts('motor-mount').main(), motor: parts('motor-mount').held(), wheels: withWheels ? { [-1]: wheel.build(-1), 1: wheel.build(1) } : {} }
    const driver = hardware('l298n-mini').main()
    return [
      tub.main(),
      tub.held({ drivers: withDrivers ? drivers : 0 }),
      BODY.motorMounts.map((m, i) => drive(built, m, i, withWheels)),
      withDrivers ? driverTurns.map((turn) => moved(copy(driver), ry(180), mv(...BODY.driver.at, 0), rz(turn, [CX, CY, 0]))) : [],
    ]
  }

  // A driver pad in place: the board upside down under the floor (its pads facing down), turned with the driver.
  const padAt = (d, [px, py]) => BODY.aroundCenter(driverTurns[d], [BODY.driver.at[0] - px, BODY.driver.at[1] + py])
  const padZ = -(L298N_MINI.thickness + 0.05)
  const HUG = padZ - CLEAR // just under the pads
  const underHead = -(L298N_MINI.thickness + SIZES[L298N_MINI.holes.size].socket.k) - CLEAR // under a driver's screw

  // The floor's wire slot (the y = max one): the supply line, then the drivers' wires.
  const floorSlot = BODY.wireSlots.reduce((a, b) => (b.center[1] > a.center[1] ? b : a))
  const slotY = floorSlot.center[1]

  // The motor wires' top level: under the bundle, or under the drivers' capacitors where one of their x-runs passes
  // them (the 3-cell body's drivers stand over the motors' wires).
  const capsY = driverTurns.flatMap((_, d) => L298N_MINI.capacitors.at.map((p) => padAt(d, p)[1]))
  const pastCaps = (y) => capsY.some((cy) => Math.abs(y - cy) < L298N_MINI.capacitors.diameter / 2 + CLEAR + 0.1)
  // Each motor to its driver's outputs (the server's standard wiring): two drivers, a driver per axle, each channel the
  // motor on its side of the outputs (A's face the rear: rear-left on its first, rear-right on its second; B's the
  // front: front-right on its first, front-left on its second); one driver, a side's two motors on one pair.
  // Its two wires along lanes beside the pads (towards the motor), then along x behind the motor and onto its tabs,
  // all on one level, side by side, none crossing: the nearer tab's wire on the x-run nearer the tabs, the inner
  // lane's from the pad nearer them (between: the runs between the pads and the tabs) and on the run further along;
  // a motor so wired the other way round on the near driver has its two inputs swapped (pinOf), on the far one it
  // turns the other way (the wiring test finds it).
  const channels = BODY.motorMounts.map(({ at: [mx, my], facing }) => {
    const flip = facing < 0 ? rx(180) : ry(180)
    const tabs = N20_MOTOR.tabs.map((p) => pointThrough(p, (s) => mv(mx, my, 0)(flip(s.translate(...MOTOR_MOUNT.motor.at)))))
    // Front towards -x, left at y = 0. One driver: the left side's motors on A, both on its pads.
    const atRear = mx > CX
    const left = my < CY
    const [d, pair] = drivers === 2 ? [atRear ? 0 : 1, atRear === left ? 0 : 1] : [0, left ? 0 : 1]
    const pads = L298N_MINI.outputs[pair].map((p) => padAt(d, p))
    const nearTabs = [...tabs].sort((a, b) => Math.abs(a[0] - pads[0][0]) - Math.abs(b[0] - pads[0][0]))
    const between = Math.sign(tabs[0][1] - pads[0][1]) !== Math.sign(tabs[0][1] - my)
    const padFor = [...pads].sort((a, b) => (between ? 1 : -1) * (Math.abs(a[1] - tabs[0][1]) - Math.abs(b[1] - tabs[0][1])))
    return { mx, my, d, pair, pads, tabs, nearTabs, padFor, between, name: `${atRear ? 'rear' : 'front'}-${left ? 'left' : 'right'} motor` }
  })
  // A channel wired the other way round has its two inputs (IN1, IN2: outputs[0]) swapped onto the header's pins: the
  // motor keeps the standard wiring's direction.
  // Not on the far driver: its inputs' bundle would have one go round another's pad.
  // One driver: a pair's two motors (in parallel) both wired the same way round, or one would fight the other.
  const swapped = (d, pair) => {
    const ways = channels.filter((c) => c.d === d && c.pair === pair).map((c) => c.padFor[0] !== c.pads[0])
    if (ways.some((w) => w !== ways[0])) throw new Error(`floor: driver ${d}'s pair ${pair} has its motors wired opposite ways round`)
    return d !== side && ways[0]
  }
  const pinOf = (d, i) => driverPins[d][swapped(d, i >> 1) ? i ^ 1 : i]
  // The capacitors, which the motor wires' lanes keep a lane's gap off.
  const caps = driverTurns.flatMap((_, d) => L298N_MINI.capacitors.at.map((p) => padAt(d, p)))
  const capRoom = L298N_MINI.capacitors.diameter / 2 + STEP - WIRE_DIAMETER / 2
  const offCaps = ([x0, y0], [x1, y1]) => caps.every(([cx, cy]) => {
    const t = Math.max(0, Math.min(1, ((cx - x0) * (x1 - x0) + (cy - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2 || 1)))
    return Math.hypot(x0 + t * (x1 - x0) - cx, y0 + t * (y1 - y0) - cy) >= capRoom - 1e-6
  })
  const motorWays = () => {
    // Each pair's motors on their own side of the pads, none crossing, the second pair's two lanes further out (both
    // run the same way). One driver: a pair's two motors one each way off the same pads, the lanes towards the
    // capacitors from the pads' own x, the others a lane out; a driver's lanes all shifted away from its capacitors
    // as far as the nearest needs to pass them.
    const capsOf = (d) => caps.filter((_, n) => n >> 1 === d)
    const lanes = channels.map(({ d, mx, pair, pads, padFor, between }) => {
      const toward = Math.sign(mx - pads[0][0])
      const both = channels.some((c) => c.d === d && Math.sign(c.mx - c.pads[0][0]) !== toward)
      const [cx] = capsOf(d).sort((a, b) => Math.abs(a[0] - pads[0][0]) - Math.abs(b[0] - pads[0][0]))[0]
      const first = both && toward === Math.sign(cx - pads[0][0]) ? 0 : 1
      return [0, 1].map((k) => padFor[k][0] + toward * STEP * (first + 2 * pair + (between ? k : 1 - k)))
    })
    const shift = (d) => {
      const own = channels.flatMap((c, n) => (c.d === d ? c.nearTabs.map((tab, k) => [lanes[n][k], c.padFor[k][1], tab[1]]) : []))
      const px = channels.find((c) => c.d === d).pads[0][0]
      const out = Math.sign(px - capsOf(d).sort((a, b) => Math.abs(a[0] - px) - Math.abs(b[0] - px))[0][0])
      const need = capsOf(d).flatMap(([cx, cy]) => own.filter(([, a, b]) => Math.min(a, b) < cy + capRoom && Math.max(a, b) > cy - capRoom)
        .map(([x]) => capRoom - out * (x - cx)))
      return out * Math.max(0, ...need)
    }
    return channels.flatMap(({ d, mx, my, pads, tabs, nearTabs, padFor, name }, n) => {
      const toward = Math.sign(mx - pads[0][0])
      const rear = Math.sign(tabs[0][1] - my) // out of the motor's rear
      const xs = lanes[n].map((x) => x + shift(d))
      // Behind the motor, out of the capacitors' reach if there is room: under them, every motor wire would go lower.
      // The farther tab's wire the further behind; two drivers: both off the supply jumpers' flat runs they pass.
      const behind = (k, out) => nearTabs[k][1] + rear * (out + 1.1 * k)
      const clear = (k, y) => {
        const [x0, x1] = [Math.min(xs[k], nearTabs[k][0]), Math.max(xs[k], nearTabs[k][0])]
        return !pastCaps(y) && (supply?.bands ?? []).every(({ x: [a, b], y: [c, e] }) => b < x0 || a > x1 || y <= c - STEP + 1e-6 || y >= e + STEP - 1e-6)
      }
      const out = Array.from({ length: 11 }, (_, o) => 0.9 + 0.3 * o).find((o) => [0, 1].every((k) => clear(k, behind(k, o)))) ?? 0.9
      return [0, 1].map((k) => ({ k, d, toward, x: xs[k], yw: behind(k, out), pad: padFor[k], tab: nearTabs[k], name: `${name} ${k + 1}` }))
    })
  }
  const motorTop = (ways) => (ways.some(({ yw }) => pastCaps(yw)) ? -(L298N_MINI.height + CLEAR) : HUG - STEP)
  // A side's lanes turn onto their x-runs at 45°, a lane past the driver's pads, the bundle a lane apart all round
  // (the lane nearest the pads outermost); square where a cut would near a capacitor or overshoot a tab.
  const bends = (ways) => {
    const cut = new Map()
    for (const key of new Set(ways.map(({ d, toward }) => `${d} ${toward}`))) {
      const side = ways.filter(({ d, toward }) => `${d} ${toward}` === key).sort((a, b) => a.toward * (a.x - b.x))
      const [{ d, toward: h, pad, yw }] = side
      const v = Math.sign(yw - pad[1])
      const edge = Math[v > 0 ? 'max' : 'min'](...L298N_MINI.outputs.flat().map((p) => padAt(d, p)[1])) + v * STEP
      const c0 = v * side[0].x - h * edge
      const legs = side.map((w, k) => {
        const c = c0 + Math.sign(v * h) * k * STEP * Math.SQRT2
        return [w, [w.x, (v * w.x - c) / h], [(c + h * w.yw) / v, w.yw]]
      })
      if (legs.every(([w, a, b]) => v * (b[1] - a[1]) > 0 && v * (a[1] - w.pad[1]) >= 0 && h * (w.tab[0] - b[0]) >= 0 && offCaps(a, b))) {
        for (const [w, a, b] of legs) cut.set(w, [a, b])
      }
    }
    return cut
  }
  const motorPaths = () => {
    const ways = motorWays()
    const z = motorTop(ways)
    const cut = bends(ways)
    return ways.map((w) => {
      const { k, x, yw, pad: [px, py], tab: [tx, ty, tz], name } = w
      const turn = cut.has(w) ? cut.get(w).map(([qx, qy]) => [qx, qy, z]) : [[x, yw, z]]
      return { k, name, path: [[px, py, padZ], [px, py, HUG], [x, py, z], ...turn, [tx, yw, z], [tx, yw, tz], [tx, ty, tz]] }
    })
  }

  // Each driver's inputs from their pads to the floor's wire slot (the y = 0 side's in its bundle, two drivers: the
  // near one's beside its pads), up through it side by side in their pins' order.
  const driverInputs = driverTurns.flatMap((turn, d) => L298N_MINI.inputs.map((pad, i) => ({ d, i, pad, n: pinOf(d, i) })))
    .sort((a, b) => pinX(a.n) - pinX(b.n))
  // The near driver's inputs side by side, none over another, each along x then straight on along y to the slot (the
  // nearest pad's straight along y), the farther from the slot the farther out on its side. One driver: ranked as
  // their pins (the pads nearing the slot up to the nearest one's, then going away from it), those before it on one
  // side, those after on the other: none crosses another on to the header. Two: only the farthest pad on the line's
  // side (-x), the others on the other side, as many as the pads allow: PINS give driver A's in that order.
  const nearSlot = (() => {
    const own = driverInputs.filter(({ d }) => d === near).map((e) => ({ ...e, at: padAt(e.d, e.pad) }))
    const far = own.map(({ at: [, y] }) => Math.abs(slotY - y))
    const m = far.indexOf(Math.min(...far))
    const [colX] = own[m].at
    if (drivers === 1) {
      if (!far.every((r, k) => !k || (k <= m ? r < far[k - 1] : r > far[k - 1]))) throw new Error("floor: the near driver's inputs can't go straight to the slot side by side")
      return Object.fromEntries(own.map((e, k) => [e.i, { ...e, x: colX + STEP * (k - m) }]))
    }
    const outmost = far.indexOf(Math.max(...far))
    const others = own.map((_, k) => k).filter((k) => k !== m && k !== outmost).sort((a, b) => far[a] - far[b])
    const x = (k) => (k === m ? colX : k === outmost ? colX - STEP : colX + STEP * (1 + others.indexOf(k)))
    return Object.fromEntries(own.map((e, k) => [e.i, { ...e, x: x(k) }]))
  })()
  // The supply line before the drivers' wires, short of the near ones'.
  const lineX = (([x0]) => ({ vcc: x0 - 1.6 - STEP, gnd: x0 - 1.6 }))([Math.min(...Object.values(nearSlot).map(({ x }) => x))])

  // The line from the slot onto the near driver's supply pads (round its screw's head, the GND inner, over to its
  // place in the slot past the near inputs' turns, the 5 V right at it); two drivers: a jumper from each on
  // to the far driver's, none crossing another: straight from its pad out of the far driver's motor wires' way, along
  // the gap between the boards (the 5 V a row nearer the far board), down at 45° short of the near driver's motor
  // lanes (the two cuts a lane apart), the 5 V straight onto
  // its pad, the GND past it, round it and onto its own. Each wire's path, from its pad (line: to under the slot).
  const supply = (() => {
    const [n0, n1] = L298N_MINI.supply.map((p) => padAt(near, p)) // +, -
    const [hx] = padAt(near, L298N_MINI.holes.at[0])
    const out = -Math.sign(nearSlot[0].at[0] - hx) // away from the input pads
    const round = { gnd: hx + out * (counterboreRadius(L298N_MINI.holes.size) + CLEAR), vcc: hx + out * (counterboreRadius(L298N_MINI.holes.size) + CLEAR + STEP) }
    const line = (k, [x, y]) => {
      const turn = k === 'vcc' ? slotY : slotY - STEP
      return [[x, y, padZ], [x, y, HUG], [round[k], y, HUG], [round[k], turn, HUG], [lineX[k], turn, HUG]]
    }
    if (side < 0) return { line: { vcc: line('vcc', n0), gnd: line('gnd', n1) }, jumpers: {}, bands: [] }
    const [f0, f1] = L298N_MINI.supply.map((p) => padAt(side, p))
    const [sx, sy] = [Math.sign(f0[0] - n0[0]), Math.sign(f0[1] - n0[1])]
    const pastMotors = padAt(side, L298N_MINI.outputs[0][0])[0] // their lanes run the other way
    const downM = padAt(near, L298N_MINI.outputs[0][0])[0] // the near driver's motor lanes run past it
    const [rowP, rowM] = [n0[1] + sy * 2 * STEP, n0[1] + sy * STEP]
    const jumpers = {
      vcc: [[...n0, padZ], [...n0, HUG], [pastMotors, rowP, HUG], [downM - sx * (STEP + Math.abs(rowP - f0[1])), rowP, HUG],
        [downM - sx * STEP, f0[1], HUG], [...f0, HUG], [...f0, padZ]],
      gnd: [[...n1, padZ], [...n1, HUG], [pastMotors + sx * STEP, rowM, HUG], [downM - sx * Math.abs(rowM - f0[1] + sy * STEP), rowM, HUG],
        [downM, f0[1] - sy * STEP, HUG], [f0[0] + sx * STEP, f0[1] - sy * STEP, HUG],
        [f0[0] + sx * STEP, f1[1], HUG], [...f1, HUG], [...f1, padZ]],
    }
    // Where they run flat under the boards along x or y, for the motor wires to keep off (a cut at 45° they cross).
    const bands = Object.values(jumpers).flatMap((p) => p.slice(1, -1).map((q, n, a) => [q, a[n + 1]]).slice(0, -1)
      .filter(([a, b]) => a[0] === b[0] || a[1] === b[1]).map(([a, b]) => ({ x: [Math.min(a[0], b[0]), Math.max(a[0], b[0])], y: [Math.min(a[1], b[1]), Math.max(a[1], b[1])] })))
    // The far driver's inputs pass the GND jumper's lane, a lane further out, and come back in past its run there.
    const pastLane = { x: f0[0] + sx * STEP, y: f0[1] - sy * 2 * STEP }
    return { line: { vcc: line('vcc', n0), gnd: line('gnd', n1) }, jumpers, bands, pastLane }
  })()

  // Side by side (their slopes up the boards' edge keep clear), the near driver's where they come up.
  const slotXs = driverInputs.reduce((xs, e) => [...xs, e.d === near ? nearSlot[e.i].x : Math.max(lineX.gnd, ...xs) + 1.6], [])

  // Two drivers: B's inputs in one bundle along y beside its input pads, past the supply pads and the GND jumper's
  // lane, under its screw's head and under the motors' wires and the supply jumpers all along; past A's pads, each
  // up to the others' level and along x to its place in the floor's slot, the farther out the later (none cross).
  // Each wire's path from its pad to under the slot, by input index.
  const flatBundle = side < 0 ? {} : (() => {
    const vccX = padAt(side, L298N_MINI.supply[0])[0]
    const slotX = (i) => slotXs[driverInputs.findIndex((e) => e.d === side && e.i === i)]
    const rank = (i) => L298N_MINI.inputs.filter((_, j) => slotX(j) < slotX(i)).length // its place in the slot
    const nearTop = Math.max(...[...L298N_MINI.inputs, ...L298N_MINI.outputs.flat()].map((p) => padAt(near, p)[1])) + STEP
    const low = Math.min(underHead, motorTop(motorWays()) - STEP)
    return Object.fromEntries(L298N_MINI.inputs.map((p, i) => {
      const [px, py] = padAt(side, p)
      const [x, sx, y] = [vccX + STEP * (2 + rank(i)), slotX(i), nearTop + STEP * rank(i)]
      // Back in by a lane past the GND jumper's run, short of the motor mount.
      const back = x - Math.sign(x - supply.pastLane.x) * STEP
      const path = [[px, py, padZ], [px, py, low], [x, py, low], [x, supply.pastLane.y, low], [back, supply.pastLane.y + 3, low],
        [back, y, low], [back + Math.sign(sx - back) * 3, y, HUG], [sx, y, HUG], ...(y < slotY - 1.5 ? [[sx, slotY - 1.5, HUG]] : [])]
      return [i, path]
    }))
  })()

  // The wires going on up through the slot, each from its pad to under the slot (its corners: `edit`, for wire()), and
  // its x there: the supply line's by key, the drivers' inputs in their pins' order.
  const nearInputs = Object.fromEntries(Object.values(nearSlot).map(({ i, x: sx, at: [x, y] }) => [i,
    [[x, y, padZ], [x, y, HUG], [sx, y, HUG], [sx, slotY - 1.5, HUG]].filter((q, n, a) => !n || Math.hypot(...sub(q, a[n - 1])) > 0.1)]))
  const throughSlot = () => ({
    line: Object.fromEntries(['vcc', 'gnd'].map((k) => {
      const { path, edit } = routed(LINE_NAMES[k], supply.line[k])
      return [k, { x: lineX[k], path: cornered(path, 1.2), edit }]
    })),
    inputs: driverInputs.map(({ d, i, n }, k) => {
      const { path, edit } = routed(`${'AB'[d]} IN${i + 1}`, d === side ? flatBundle[i] : nearInputs[i])
      return { n, i, x: slotXs[k], path: cornered(path, d === side ? 1.2 : 1), edit }
    }),
  })

  // The wires that stay under the floor: the motors', two drivers' supply jumpers.
  const wires = () => [
    ...motorPaths().map(({ k, name, path: computed }) => {
      const { path, edit } = routed(name, computed)
      return [wire(cornered(path, 1), { smooth: true, edit }), WIRE_COLORS.motor[drivers === 1 ? k : 0]]
    }),
    ...Object.entries(supply.jumpers).map(([k, computed]) => {
      const { path, edit } = routed(`${LINE_NAMES[k]} jumper`, computed)
      return [wire(cornered(path, 1.2), { smooth: true, edit }), LINE_COLORS[k]]
    }),
  ].map(asCable)

  // The guard under it all, on the standoffs in the mounts' inner ears (parts/body-floor-guard.js): apart, the floor's own views show the
  // wires it covers.
  const guard = () => {
    const part = parts('body-floor-guard')
    const { main, held } = part.guardPart(BODY)
    return moved([main(), held()], mv(0, 0, part.BODY_FLOOR_GUARD.top - part.BODY_FLOOR_GUARD.thickness))
  }

  return { groundClearance, slotY, driverPins, bodies, guard, wires, throughSlot }
}

// The floor alone, without its guard: the wires through the slot cut short over it.
const floorModel = (BODY, options) => {
  const F = compactFloor(BODY, options)
  const { line, inputs } = F.throughSlot()
  const up = (x) => [[x, F.slotY, -1], [x, F.slotY, BODY.levels.floorTop + 2]]
  const out = [
    ...['vcc', 'gnd'].map((k) => [wire([...line[k].path, ...up(line[k].x)], { smooth: true, edit: line[k].edit }), LINE_COLORS[k]]),
    ...inputs.map(({ x, path, edit }) => [wire([...path, ...up(x)], { smooth: true, edit }), WIRE_COLORS.input]),
  ].map(asCable)
  return [F.bodies(), F.wires(), out]
}

// The compact robot's propulsions, as the server's hardware selection names them (the first the default): `wheels`,
// 34 mm round wheels, each side's two motors on one driver; `meca`, 50 mm mecanum wheels, a motor per channel of two
// drivers.
const PROPULSION = { wheels: { wheel: WHEELS.round, drivers: 1 }, meca: { wheel: WHEELS.mecanum, drivers: 2 } }
const CHOICES = { propulsion: Object.keys(PROPULSION) }
const main = ({ propulsion = 'wheels' } = {}) => floorModel(BODY, { tub: parts('body-floor'), ...PROPULSION[propulsion] })

// Shown upside down, its wires on top (scripts/models.mjs).
const VIEW = { upsideDown: true }

module.exports = { main, CHOICES, VIEW, compactFloor, PROPULSION, WHEELS, PINS, LINE_COLORS, WIRE_COLORS }
