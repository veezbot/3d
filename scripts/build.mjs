// VeezBot - veezbot.com
// Builds every model: public/models/<category>/<name>.glb (the viewer site's) and images/<category>/<name>.png for
// all (plus <name>+<word>.png for each word of its `with` list alone: its options, its choices' other values, exploded;
// and its RENDERS: <name>+<word>+<word>.png), stl/<name>.stl for printed parts, site/robot-hero.* (scripts/hero.mjs) on a full build, then rewrites the models
// index and the tables of README.md. Usage: node scripts/build.mjs [name...]   (name: path under its category, e.g. motor-mount)

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { CATEGORIES, MODELS_DIR, evaluate, listModels, missingRefs, modelIndex, refIndex, root, toGlb, toStl } from './models.mjs'
import { checkHeaders } from './check.mjs'
import { openRenderer } from './render.mjs'
import { buildHero } from './hero.mjs'

const missingHeaders = checkHeaders()
if (missingHeaders.length > 0) {
  console.error(`Missing the VeezBot header (pnpm check): ${missingHeaders.join(', ')}`)
  process.exit(1)
}

const readmePath = join(root, 'README.md')
const models = listModels()

const wanted = process.argv.slice(2)
const unknown = wanted.filter((n) => !models.some((m) => m.name === n))
if (unknown.length > 0) {
  console.error(`Unknown model(s): ${unknown.join(', ')}. Available: ${models.map((m) => m.name).join(', ')}`)
  process.exit(1)
}

// A full build starts from empty output folders, so a deleted or moved model leaves no stale file behind.
if (wanted.length === 0) for (const dir of ['images', 'stl', 'site', MODELS_DIR]) rmSync(join(root, dir), { recursive: true, force: true })

const write = (path, data) => {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), data)
}

// The `with` lists a model is rendered with: none, each word alone, its own combinations.
const renderLists = ({ options, choices, explode, renders }) => [[], ...[...choices.flatMap((c) => c.values.slice(1)), ...options,
  ...(explode ? ['exploded'] : [])].map((w) => [w]), ...renders]

// Parts and bought parts first: the assemblies reference their meshes (models.mjs refIndex()).
const assembly = (m) => m.category.dir === 'assemblies'
const order = [...models.filter((m) => !assembly(m)), ...models.filter(assembly)]
const renderer = await openRenderer()
let refs = null
for (const model of wanted.length > 0 ? order.filter((m) => wanted.includes(m.name)) : order) {
  const started = Date.now()
  const evaluated = await evaluate(model)
  if (assembly(model)) refs ??= refIndex()
  const glb = toGlb(evaluated, assembly(model) ? { refs, self: model.id } : {})
  write(model.glb, glb)
  const images = renderLists(evaluated).map((words) => [model.image.replace(/\.png$/, words.map((w) => `+${w}`).join('') + '.png'), words])
  for (const [image, words] of images) write(image, await renderer.render(glb, undefined, words))
  const optionImages = images.slice(1).map(([image]) => image)
  if (model.stl) write(model.stl, toStl(evaluated))
  console.log(`[${model.source}] ${[model.glb, model.image, ...optionImages, model.stl].filter(Boolean).join(', ')} (${Date.now() - started} ms)`)
}
if (wanted.length === 0) {
  const { png, glb } = await buildHero(renderer)
  write('site/robot-hero.png', png)
  write('site/robot-hero.glb', glb)
  console.log(`[hero] site/robot-hero.png, site/robot-hero.glb (${(glb.length / 1e6).toFixed(2)} MB)`)
}
await renderer.close()
write(`${MODELS_DIR}/index.json`, JSON.stringify(modelIndex(), null, 2))
// An assembly built before a part it references changed: that mesh is gone from the part's GLB.
const stale = models.filter(assembly).map((m) => {
  try {
    return [m, missingRefs(readFileSync(join(root, m.glb)))]
  } catch {
    return [m, []]
  }
}).filter(([, missing]) => missing.length)
if (stale.length) {
  console.error(`Assemblies referencing meshes their parts no longer hold, rebuild them: ${stale.map(([m]) => m.name).join(', ')}`)
  process.exitCode = 1
}

const TABLE_START = '<!-- models:start -->'
const TABLE_END = '<!-- models:end -->'
const sections = CATEGORIES.map((category) => {
  const rows = models.filter((m) => m.category === category).map((m) => {
    const cells = [`<img src="${m.image}" width="240">`, `[${m.name}](${m.source})`]
    if (category.stl) cells.push(`[${m.name}.stl](${m.stl})`)
    return `| ${cells.join(' | ')} |`
  })
  if (rows.length === 0) return null
  const header = category.stl ? '| Preview | Model | STL |\n|---|---|---|' : '| Preview | Model |\n|---|---|'
  return `### ${category.title}\n\n${header}\n${rows.join('\n')}`
}).filter(Boolean)

const readme = readFileSync(readmePath, 'utf8')
const start = readme.indexOf(TABLE_START)
const end = readme.indexOf(TABLE_END)
if (start < 0 || end < start) throw new Error(`README.md misses the ${TABLE_START} / ${TABLE_END} markers`)
writeFileSync(readmePath, `${readme.slice(0, start + TABLE_START.length)}\n${sections.join('\n\n')}\n${readme.slice(end)}`)
console.log(`README.md updated (${models.length} models)`)
