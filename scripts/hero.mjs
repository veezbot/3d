// VeezBot - veezbot.com
// The robot on veezbot.com's landing: site/robot-hero.png (the still, also in the social banners) and
// site/robot-hero.glb, a light model the landing turns live, its camera following the pointer. Both show the open
// robot on mecanum wheels with its gripper from a lower front-left angle: the same turns, baked into the still's
// shapes, written in the model's scene extras (`turns`) for the page to apply. Without its cables (bodies flagged
// `cable`, the stretches): the frame and its parts alone, and a light model (all the wires would weigh 3.6 times it).
// Called by the build.

import { evaluate, listModels, toGlb } from './models.mjs'

const MODEL = 'assemblies/compact/robot'
const SHOWN = ['meca', 'gripper'] // its `with` list (scripts/models.mjs): the other options left out
// Degrees about an axis through the origin, in order: the front towards the eye, then seen a little from below.
const TURNS = [[65, [0, 0, 1]], [-8, [1, 1, 0]]]
const SIZE = 1200 // px, square
// Chord height 0.1 mm, 0.4 rad: a tenth of the viewer's triangles, no visible facet at the landing's size.
const MESHING = { tolerance: 0.1, angularTolerance: 0.4 }

const turned = (shape) => TURNS.reduce((s, [degrees, axis]) => s.rotate(degrees, [0, 0, 0], axis), shape)

// -> { png, glb } Buffers. renderer: scripts/render.mjs openRenderer().
export const buildHero = async (renderer) => {
  const model = listModels().find((m) => m.id === MODEL)
  const full = await evaluate(model)
  // Its configuration and options alone, untagged: the page asks for none.
  const config = full.configs.findIndex(({ config }) => full.choices.every(({ name, values }) => config[name] === (values.find((v) => SHOWN.includes(v)) ?? values[0])))
  const shown = (b) => (b.options ?? []).every((n) => SHOWN.includes(n)) && (!b.when || b.when.includes(config))
  const kept = (list) => list.filter(shown).map(({ options, when, level, ...b }) => b)
  const lift = full.configs[config]?.lift ?? 0
  const frame = { ...full.frame, shift: full.frame.shift.map((v, i) => (i === 2 ? v + lift : v)) }
  const evaluated = { ...full, bodies: kept(full.bodies.filter((b) => !b.cable)), cables: [], wires: [], options: [], choices: [], configs: [],
    explode: null, frame, joints: kept(full.joints).map((j) => ({ ...j, origin: j.origin.map((v, i) => (i === 2 ? v + lift : v)) })) }
  const light = toGlb(evaluated, { meshing: MESHING, circles: false, extras: { turns: TURNS } })
  const { bodies } = evaluated
  const inView = (shape) => turned(shape.translate(...frame.shift)) // the bodies come in the model's own frame
  const still = toGlb({ bodies: bodies.filter((b) => !b.ghost).map(({ local, probes, ...b }) => ({ ...b, shape: inView(b.shape.clone()) })), dimensions: [] })
  return { glb: light, png: await renderer.render(still, { width: SIZE, height: SIZE }) }
}
