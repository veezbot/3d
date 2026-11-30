// VeezBot - veezbot.com
// The viewer's dev server's GLBs cached on disk with the files each model read (its sources, lib/, the scripts that
// turn it into a GLB, the lockfile for the kernel's version): a model none of them changed since is served from the
// cache (reloading the page, going back to a model, editing a part another model doesn't use) instead of evaluated
// again. Content hashes, not dates: a file saved unchanged keeps the entry.

import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const root = resolve(import.meta.dirname, '..')
const DIR = join(root, 'node_modules/.cache/veezbot-glbs')
const ALWAYS = ['scripts/models.mjs', 'scripts/mesh-cache.mjs', 'scripts/glb-cache.mjs', 'pnpm-lock.yaml']

const hashOf = (file) => {
  try {
    return createHash('sha1').update(readFileSync(join(root, file))).digest('hex')
  } catch {
    return null // gone: the entry is stale
  }
}
const paths = (id) => {
  const base = join(DIR, id.replaceAll('/', '__'))
  return { glb: `${base}.glb`, deps: `${base}.json` }
}
const writeWhole = (path, data) => {
  const tmp = `${path}.${process.pid}.${Math.random().toString(36).slice(2)}`
  writeFileSync(tmp, data)
  renameSync(tmp, path)
}

// The model's cached GLB (a Buffer) if every file it read is unchanged, else null.
export const cachedGlb = (id) => {
  const { glb, deps } = paths(id)
  try {
    const hashes = JSON.parse(readFileSync(deps, 'utf8'))
    if (Object.entries(hashes).some(([file, hash]) => hashOf(file) !== hash)) return null
    return readFileSync(glb)
  } catch {
    return null
  }
}

// Stores a model's GLB with the files read in this thread so far (call it right after evaluating it alone).
export const storeGlb = (id, data) => {
  const files = Object.keys(require.cache).filter((f) => !f.includes('node_modules')).map((f) => relative(root, f))
    .filter((f) => !f.startsWith('..')).map((f) => f.replaceAll('\\', '/'))
  const hashes = Object.fromEntries([...new Set([...ALWAYS, ...files])].map((f) => [f, hashOf(f)]))
  const { glb, deps } = paths(id)
  mkdirSync(DIR, { recursive: true })
  writeWhole(glb, data)
  writeWhole(deps, JSON.stringify(hashes, null, 2))
}
