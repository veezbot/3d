// VeezBot - veezbot.com
// Common base of the Raspberry Pi boards: the PCB with its mounting holes and a catalog of connectors, each a plain
// box. A board file in hardware/ lists only its dimensions and connectors.
// Frame of the official mechanical drawings: origin at the bottom-left corner of the PCB (GPIO along the back edge,
// y = max), PCB bottom face at z = 0. Sketch-first: the PCB is one drawing (outline minus holes), the 40 GPIO pins one
// drawing of squares, each connector a rectangle, all extruded along z.

const { body, diameter, dimension } = require('./occ')
const { circle, extrudeX, extrudeZ, minus, rect, roundedRect, union } = require('./shapes')

const PCB_THICKNESS = 1.4
const CORNER_RADIUS = 3
// Every board (Zero, A+, B) has the same M2.5 hole pattern from its x = 0 corner, 3.5 mm in; only the y span follows
// the board width.
const HOLE_INSET = 3.5
const HOLE_SPAN_X = 58 // the HAT pattern: on the B boards the last 20 mm (USB, Ethernet) stay outside it
const HOLE_DIAMETER = 2.75
const HOLE_SIZE = 'M2.5'

const GPIO_PITCH = 2.54
const GPIO_PIN = 0.64
const GPIO_PIN_HEIGHT = 8.5 // above the PCB
const GPIO_BASE_HEIGHT = 2.5
const JACK_BARREL = { radius: 3, length: 2.5 }

// Box sitting on z = 0, centered on its footprint: [depth (local x, outward for an edge part), width, height].
const box = ([d, w, h]) => extrudeZ(rect([-d / 2, -w / 2], [d / 2, w / 2]), 0, h)

const gpioHeader = () => {
  const pins = Array.from({ length: 40 }, (_, i) => {
    const [x, y] = [(Math.floor(i / 2) - 9.5) * GPIO_PITCH, ((i % 2) - 0.5) * GPIO_PITCH]
    return rect([x - GPIO_PIN / 2, y - GPIO_PIN / 2], [x + GPIO_PIN / 2, y + GPIO_PIN / 2])
  })
  return [
    body(box([20 * GPIO_PITCH, 2 * GPIO_PITCH, GPIO_BASE_HEIGHT]), 'blackPlastic'),
    body(extrudeZ(union(pins), 0, GPIO_PIN_HEIGHT), 'gold'),
  ]
}

// 3.5 mm jack: body flush with the edge, barrel sticking out along x.
const jack = () => {
  const [d, , h] = COMPONENTS.jack.size
  return [body(box(COMPONENTS.jack.size).fuse(extrudeX(circle([0, h / 2], JACK_BARREL.radius), d / 2, d / 2 + JACK_BARREL.length)), 'blackPlastic')]
}

// Datasheet sizes, [depth, width, height].
const COMPONENTS = {
  usbA: { size: [14, 13.1, 7], material: 'stainless' },
  usbADouble: { size: [17, 13.1, 16], material: 'stainless' },
  ethernet: { size: [21, 16, 13.5], material: 'stainless' },
  hdmi: { size: [11.5, 15, 6.5], material: 'stainless' },
  miniHdmi: { size: [7.6, 11.2, 3.3], material: 'stainless' },
  microUsb: { size: [5.6, 8, 3], material: 'stainless' },
  ffc15: { size: [3.5, 22, 5.5], material: 'blackPlastic' }, // flat cable, 15 pins at 1 mm: camera (CSI), display (DSI)
  ffc22: { size: [5, 17, 1.4], material: 'blackPlastic' }, // flat cable, 22 pins at 0.5 mm: Zero camera
  chip: { size: [14, 14, 1.2], material: 'stainless' },
  sdSlot: { size: [11.5, 12, 1.4], material: 'stainless' },
  jack: { size: [12, 7, 6], build: jack },
  gpio: { size: [20 * GPIO_PITCH, 2 * GPIO_PITCH, GPIO_PIN_HEIGHT], build: gpioHeader },
}

const EDGE_ANGLES = { right: 0, back: 90, left: 180, front: 270 }

// Edge part: `at` along the edge, `overhang` past it. Inner part: `at` = [x, y] of its center, `rotate` in degrees.
const placement = ({ edge, at, overhang = 0, rotate = 0 }, depth, [length, width]) => {
  if (!edge) return { center: at, angle: rotate }
  const angle = EDGE_ANGLES[edge]
  if (angle === undefined) throw new Error(`Unknown edge "${edge}", expected one of ${Object.keys(EDGE_ANGLES).join(', ')}`)
  const onEdge = { right: [length, at], left: [0, at], front: [at, 0], back: [at, width] }[edge]
  const a = (angle * Math.PI) / 180
  const out = overhang - depth / 2
  return { center: [onEdge[0] + out * Math.cos(a), onEdge[1] + out * Math.sin(a)], angle }
}

const component = (spec, boardSize) => {
  const type = COMPONENTS[spec.type]
  if (!type) throw new Error(`Unknown component "${spec.type}", expected one of ${Object.keys(COMPONENTS).join(', ')}`)
  const local = type.build?.() ?? [body(box(type.size), spec.material ?? type.material)]
  const { center, angle } = placement(spec, type.size[0], boardSize)
  return local.map((b) => {
    const turned = b.shape.rotate(angle, [0, 0, 0], [0, 0, 1])
    const sided = spec.side === 'bottom' ? turned.mirror('XY') : turned.translateZ(PCB_THICKNESS)
    return { ...b, shape: sided.translate(center[0], center[1], 0) }
  })
}

const holePositions = ([, width]) => [
  [HOLE_INSET, HOLE_INSET],
  [HOLE_INSET + HOLE_SPAN_X, HOLE_INSET],
  [HOLE_INSET, width - HOLE_INSET],
  [HOLE_INSET + HOLE_SPAN_X, width - HOLE_INSET],
]

const pcb = (size) => body(extrudeZ(minus(roundedRect([0, 0], size, CORNER_RADIUS),
  holePositions(size).map((p) => circle(p, HOLE_DIAMETER / 2))), 0, PCB_THICKNESS), 'pcb')

// board: { size: [length, width], components: [{ type, edge | at, ... }] }
const raspberryPi = (board) => [pcb(board.size), ...board.components.flatMap((c) => component(c, board.size))]

// What a printed part needs to hold a board.
const mounting = (board) => ({
  size: board.size,
  thickness: PCB_THICKNESS,
  holes: { size: HOLE_SIZE, diameter: HOLE_DIAMETER, at: holePositions(board.size) },
})

// A board's datasheet: PCB, the mounting hole pattern (same on every board but its y span), hole size.
const boardDimensions = ({ size: [length, width] }) => {
  const [[x0, y0], [x1], [, y1]] = holePositions([length, width])
  const top = PCB_THICKNESS
  return [
    dimension('board', [0, 0, 0], [length, 0, 0], [0, -5, 0]),
    dimension('board', [length, 0, 0], [length, width, 0], [5, 0, 0]),
    dimension('holes', [x0, y1, top], [x1, y1, top], [0, 4, 0]),
    dimension('holes', [x0, y0, top], [x0, y1, top], [-5, 0, 0]),
    dimension('hole inset', [0, y0, top], [x0, y0, top], [0, -3, 0]),
    diameter('hole', [x1, y0, top], HOLE_DIAMETER),
  ]
}

module.exports = { raspberryPi, mounting, boardDimensions, COMPONENTS, PCB_THICKNESS }
