// VeezBot - veezbot.com
// Mini USB microphone, the plug-in kind: a USB-A plug and a flat black head, round at its end, its sound holes on
// one face. Generic model: its size to check against the one bought. Units: mm.
// Frame: plugged in along x, the plug towards -x, its head's face against the socket at x = 0; the plug's wide side
// across y, centered on y = 0 and z = 0, the sound holes on top (+z).
// Sketch-first: the head one top view (its round end sampled) extruded along z, the holes one drawing cut a little
// into its top; the plug one side view extruded across y, its two windows one top view cut into it.

const { body, dimension, frame } = require('../lib/occ')
const { circle, extrudeY, extrudeZ, polygon, rect, union } = require('../lib/shapes')

const PLUG = { length: 12, width: 12, thickness: 4.5, window: { size: 2.3, at: [-6.4, 3] } } // a window: center [x, |y|]
const HEAD = { length: 9.5, width: 18, thickness: 5.5, side: 2 } // side: its straight sides, before the round end
const HOLES = { radius: 0.45, depth: 0.6, rows: [[6.7, 2], [5.1, 1.4]] } // a row: x, the side holes' |y|, one between

const [T, W] = [HEAD.thickness / 2, HEAD.width / 2]

// The round end: half an ellipse from one straight side to the other.
const headOutline = () => {
  const b = HEAD.length - HEAD.side
  const arc = Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * Math.PI
    return [HEAD.side + b * Math.sin(a), -W * Math.cos(a)]
  })
  return polygon([[0, -W], ...arc, [0, W]])
}

const head = () => {
  const holes = HOLES.rows.flatMap(([x, y]) => [-y, 0, y].map((v) => circle([x, v], HOLES.radius)))
  return extrudeZ(headOutline(), -T, T).cut(extrudeZ(union(holes), T - HOLES.depth, T + 1))
}

const plug = () => {
  const [l, w, t] = [PLUG.length, PLUG.width / 2, PLUG.thickness / 2]
  const { size, at: [x, y] } = PLUG.window
  const windows = [-y, y].map((v) => rect([x - size / 2, v - size / 2], [x + size / 2, v + size / 2]))
  return extrudeY(rect([-l, -t], [0, t]), -w, w).cut(extrudeZ(union(windows), t - 0.3, t + 1))
}

const main = () => [body(head(), 'blackPlastic'), body(plug(), 'stainless')]

// Datasheet: the head, the plug's length (what goes into the socket).
const dimensions = () => [
  dimension('head', [0, -W, T], [0, W, T], [-4, 0, 0]),
  dimension('head', [0, W, T], [HEAD.length, W, T], [0, 4, 0]),
  dimension('head', [HEAD.length, 0, -T], [HEAD.length, 0, T], [3, 0, 0]),
  dimension('plug', [-PLUG.length, -PLUG.width / 2, T], [0, -PLUG.width / 2, T], [0, -5, 0]),
]

// What a part or an assembly needs: how far it stands out of the socket, how wide and thick; the frame a socket's
// goes on (the plug's way in, x up: its sound holes).
const USB_MICROPHONE = {
  plug: PLUG.length,
  head: { length: HEAD.length, width: HEAD.width, thickness: HEAD.thickness },
  socket: frame([0, 0, 0], [-1, 0, 0], [0, 0, 1]),
}

module.exports = { main, dimensions, USB_MICROPHONE }
