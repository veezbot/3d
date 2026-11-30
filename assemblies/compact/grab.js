// VeezBot - veezbot.com
// The compact robot's gripper, alone, made like its camera head: the neck (two cheeks, the lift servo's horn in one, a
// pivot screw through the other, a back plate, a tab under the floor), the head hanging between them from the lift
// axis near its top, the lift servo inside it and, in place of the camera, in front of it, the grip servo standing
// shaft down, the two jaws geared together under it. Lifting swings the jaws forward and up, a negative lift down.
// grabAssembly() is what the robot places on its floor's front (assemblies/compact/robot.js, its gripper option,
// through GRAB_NECK.place).
// Its cables (grabLeads()): both servos' leads out of the head's back (parts/grab-head.js leads()), a stretch each the
// lift bends, from the head to the back plate's top; on it, side by side towards the floor, where the robot takes them
// on to the Pi's header. Alone, cut short at the plate's back.
// Joints the viewer turns: lift, grip (the second jaw follows it the other way, through their gears).
// Units: mm. Frame: the gripper's (parts/grab-head.js): the lift axis along y through the origin, front towards -x.

const { bodies, joint, place } = require('../../lib/occ')
const { WIRE_CLEAR: CLEAR, WIRE_DIAMETER, lead, span, vector: { sub } } = require('../../lib/cables')
const { BODY } = require('../../lib/body')
const { SERVO_SG90 } = require('../../hardware/servo-sg90')
const parts = (name) => require(`../../parts/${name}`)

// A servo lead's wires side by side along its `across`, and their colors.
const LEAD_KEYS = ['gnd', 'vcc', 'signal']
const LEAD_COLORS = { gnd: 'wireBrown', vcc: 'wireRed', signal: 'wireOrange' }
// The stretches are as long as the farthest their ends get apart over the lift's range, and this much more.
const SLACK_MARGIN = 1.1

// Turns about the vertical through [x, y], degrees.
const turnedAbout = (list, degrees, [x, y]) => place(list, (s) => s.rotate(degrees, [x, y, 0], [0, 0, 1]))
const moved = (list, at) => place(list, (s) => s.translate(...at))

// A servo's bodies as hardware/servo-sg90.js withHorn() gives them: its case, and what turns with the horn.
const servoSplit = (list) => {
  const [caseBody, ...turning] = bodies(list)
  return { fixed: [caseBody], turning }
}

const grabAssembly = () => {
  const neck = parts('grab-neck')
  const head = parts('grab-head')
  const jaws = parts('grab-jaws')
  const { GRAB_HEAD } = head
  const { GRAB_JAWS } = jaws
  const { liftRange } = neck.GRAB_NECK
  const [liftServoBodies, gripServoBodies] = head.held()
  const liftServo = servoSplit(liftServoBodies) // its horn held by the neck, its case turning with the head
  const gripServo = servoSplit(gripServoBodies)
  const [first, second] = GRAB_HEAD.jaws
  const { range } = GRAB_JAWS
  const [jawA, jawB] = bodies(jaws.main())
  return [
    neck.main(), neck.floorScrews(), liftServo.turning,
    joint('lift', { origin: [0, 0, 0], axis: [0, 1, 0], range: liftRange }, [
      head.main(), liftServo.fixed, gripServo.fixed, head.fasteners(), head.jawPivot(),
      neck.pivotScrew(), // tapped in the head: it turns with it, in the neck's clearance hole
      // At rest each jaw stands turned open: the first towards +y, the second towards -y.
      joint('grip', { origin: [...first, 0], axis: [0, 0, -1], range }, [
        moved(turnedAbout([jawA], -GRAB_JAWS.open, [0, 0]), GRAB_HEAD.jawsAt),
        gripServo.turning,
      ]),
      joint('grip-b', { origin: [...second, 0], axis: [0, 0, 1], range, follows: 'grip' }, [
        moved(turnedAbout([jawB], GRAB_JAWS.open, [0, -GRAB_JAWS.centers]), GRAB_HEAD.jawsAt),
      ]),
    ]),
  ]
}

// Where each lead lies on the back plate's top, from its front edge (this frame): { at, across }, by servo.
const onPlate = () => {
  const { GRAB_HEAD } = parts('grab-head')
  const { GRAB_NECK } = parts('grab-neck')
  const [x, top] = GRAB_NECK.plateTop
  return Object.fromEntries(Object.entries(GRAB_HEAD.leads()).map(([name, { path, across }]) =>
    [name, { at: [x, path.at(-1)[1], top + CLEAR], across: across.at(-1) }]))
}

// The servos' leads, cable bodies: in the head (moving with the lift), the stretch from it to the plate; stub: on
// along the plate to its back (the gripper alone).
const grabLeads = ({ stub = false } = {}) => {
  const { GRAB_HEAD } = parts('grab-head')
  const { GRAB_NECK } = parts('grab-neck')
  const { count, pitch } = SERVO_SG90.lead
  const plate = onPlate()
  const back = BODY.outer.min[0] - GRAB_NECK.offset[0] // the floor's face, the plate's back
  const materials = LEAD_KEYS.map((k) => LEAD_COLORS[k])
  const colored = (list, extra = {}) => list.map((b, i) => ({ ...b, material: materials[i], cable: true, ...extra }))
  // The farthest an end on the head gets from `to` over the lift's range (turning about y through the origin).
  const [lo, hi] = GRAB_NECK.liftRange
  const turned = ([x, y, z], deg) => {
    const a = (deg * Math.PI) / 180
    return [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)]
  }
  const slack = (at, to) => Math.max(...Array.from({ length: 13 }, (_, i) => lo + ((hi - lo) * i) / 12)
    .map((deg) => Math.hypot(...sub(turned(at, deg), to)))) * SLACK_MARGIN - Math.hypot(...sub(at, to))
  return Object.entries(GRAB_HEAD.leads()).flatMap(([name, { path, across }]) => {
    const end = plate[name]
    const exit = path.at(-1)
    return [
      ...colored(lead(path, { count, pitch, across, smooth: true }), { joints: ['lift'] }),
      ...span(`gripper ${name} servo lead`, [
        { at: exit, out: [1, 0, 0], across: across.at(-1), bow: [0, 0, 1], joints: ['lift'] },
        { at: end.at, out: [-1, 0, 0], across: end.across, bow: [0, 0, 1] }],
      { kind: 'wires', count, pitch, diameter: WIRE_DIAMETER, materials, slack: slack(exit, end.at) }),
      ...(stub ? colored(lead([end.at, [back, end.at[1], end.at[2]]], { count, pitch, across: end.across })) : []),
    ]
  })
}

const main = () => [grabAssembly(), grabLeads({ stub: true })]

module.exports = { main, grabAssembly, grabLeads, onPlate, LEAD_KEYS, LEAD_COLORS }
