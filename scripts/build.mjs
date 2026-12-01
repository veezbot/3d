// VeezBot - veezbot.com
// Builds every model: public/models/<category>/<name>.glb (the viewer site's) and images/<category>/<name>.png for
// all, stl/<name>.stl for printed parts, then rewrites the models index and the tables of README.md. Usage: node scripts/build.mjs [name...]   (name: path under its category, e.g. motor-mount)

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { CATEGORIES, MODELS_DIR, evaluate, listModels, modelIndex, root, toGlb, toStl } from './models.mjs'
import { checkHeaders } from './check.mjs'
import { openRenderer } from './render.mjs'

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
if (wanted.length === 0) for (const dir of ['images', 'stl', MODELS_DIR]) rmSync(join(root, dir), { recursive: true, force: true })

const write = (path, data) => {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), data)
}

const renderer = await openRenderer()
for (const model of wanted.length > 0 ? models.filter((m) => wanted.includes(m.name)) : models) {
  const started = Date.now()
  const evaluated = await evaluate(model)
  const glb = toGlb(evaluated)
  write(model.glb, glb)
  write(model.image, await renderer.render(glb))
  if (model.stl) write(model.stl, toStl(evaluated.bodies))
  console.log(`[${model.source}] ${[model.glb, model.image, model.stl].filter(Boolean).join(', ')} (${Date.now() - started} ms)`)
}
await renderer.close()
write(`${MODELS_DIR}/index.json`, JSON.stringify(modelIndex(), null, 2))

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
