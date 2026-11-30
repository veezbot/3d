// VeezBot - veezbot.com
// Active buzzer, bare (no module board): a Ø12 sealed case, its sound port on top, two leads underneath, cut to the
// same length for Dupont jumpers.
// Generic model: its size and lead pitch to check against the one bought. Units: mm.
// Frame: the case's axis on z, its bottom at z = 0, the leads along x (+ at x > 0) down to -z.
// Sketch-first: case revolved (radius, z); the leads one top view extruded down.

const { body, diameter, dimension, frame } = require('../lib/occ')
const { circle, extrudeZ, polygon, revolveZ } = require('../lib/shapes')

const CASE = { radius: 6, height: 9.5, port: 1, seam: 0.5 } // port: the top hole's radius
const LEADS = { pitch: 7.6, diameter: 0.6, length: 7 } // both cut the same, a Dupont jumper's socket pushed on each

const R = CASE.radius
const H = CASE.height

// The top ring a touch lower than the rim, the port open into the case.
const housing = () => revolveZ(polygon([[0, 0], [R, 0], [R, H - CASE.seam], [R - CASE.seam, H], [CASE.port, H],
  [CASE.port, H - 2], [0, H - 2]]), [0, 0])

const lead = (x, length) => extrudeZ(circle([x, 0], LEADS.diameter / 2), -length, 0)

const main = () => [
  body(housing(), 'blackPlastic'),
  body(lead(LEADS.pitch / 2, LEADS.length).fuse(lead(-LEADS.pitch / 2, LEADS.length)), 'stainless'),
]

// Datasheet: case, lead pitch and length.
const dimensions = () => [
  dimension('height', [R, 0, 0], [R, 0, H], [4, 0, 0]),
  dimension('pitch', [-LEADS.pitch / 2, 0, 0], [LEADS.pitch / 2, 0, 0], [0, -R - 3, 0]),
  dimension('lead', [LEADS.pitch / 2, 0, 0], [LEADS.pitch / 2, 0, -LEADS.length], [4, 0, 0]),
  diameter('case', [0, 0, H], 2 * R),
]

// What a part holding it needs: the case to pocket, the leads to let through; the frame it is held by (its port, z the
// way the sound goes out, x towards its + lead).
const BUZZER = {
  radius: R,
  height: H,
  port: CASE.port,
  leads: { ...LEADS, at: [[LEADS.pitch / 2, 0], [-LEADS.pitch / 2, 0]] },
  front: frame([0, 0, H], [0, 0, 1], [1, 0, 0]),
}

module.exports = { main, dimensions, BUZZER }
