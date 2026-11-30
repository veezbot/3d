// VeezBot - veezbot.com
// Dev-only Vite plugin of the viewer: answers the model list and each model's GLB evaluated live (same paths as the
// static files of the built site: /models/index.json, /models/<id>.glb), tells the page when a model source changes,
// and saves the wire routes its route tool places by hand (POST /routes: lib/cables.js handRoutes()).
// Each model is evaluated in a worker of its own (scripts/model-worker.mjs), its kernel thrown away with it: the
// kernel's WASM heap only grows (shapes are never freed), and after a few dozen evaluations in one process it broke
// ("memory access out of bounds"), every later one failing until a restart. A fresh worker also reads every source
// anew.

import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { Worker } from 'node:worker_threads'
import { SOURCE_DIRS, listModels, modelIndex, root } from './models.mjs'

const CHANGE_EVENT = 'models:change' // read by src/features/viewer/client/model-source.ts
const WATCH_DEBOUNCE_MS = 150

const log = (...args) => console.log(`[models ${new Date().toLocaleTimeString()}]`, ...args)

// The model's GLB (a Buffer) and whether it came from the cache, from a worker; rejects with the model's error.
const evaluateInWorker = (model) => new Promise((resolve, reject) => {
  const worker = new Worker(new URL('./model-worker.mjs', import.meta.url), { workerData: { id: model.id } })
  worker.once('message', ({ glb, cached, error }) => (error
    ? reject(Object.assign(new Error(error.message), { stack: error.stack }))
    : resolve({ glb: Buffer.from(glb), cached })))
  worker.once('error', reject)
  worker.once('exit', (code) => code && reject(new Error(`model worker exited with code ${code}`)))
})

// Served before Vite's public/ files: in dev the GLBs of the last `pnpm build` would be stale.
const serveModels = async (req, res, next) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
  if (path === '/models/index.json') {
    res.setHeader('content-type', 'application/json')
    return res.end(JSON.stringify(modelIndex()))
  }
  const id = path.match(/^\/models\/(.+)\.glb$/)?.[1]
  if (!id) return next()
  const model = listModels().find((m) => m.id === id)
  if (!model) {
    res.statusCode = 404
    return res.end(`Unknown model "${id}"`)
  }
  const started = Date.now()
  try {
    const { glb, cached } = await evaluateInWorker(model)
    log(`${model.source} ${cached ? 'unchanged, from the cache' : 'evaluated'} in ${Date.now() - started} ms`)
    res.setHeader('content-type', 'model/gltf-binary')
    res.setHeader('cache-control', 'no-store')
    res.end(glb)
  } catch (error) {
    log(`${model.source} failed: ${error.message}`)
    res.statusCode = 500
    res.setHeader('content-type', 'text/plain')
    res.end(error.stack ?? String(error))
  }
}

// A routes file as people read it: a configuration's wires by name, each path on one line, points to 0.01 mm.
const routesText = (data) => {
  const path = (p) => JSON.stringify(p.map((q) => q.map((v) => Math.round(v * 100) / 100)))
  const config = ([key, wires]) => `  ${JSON.stringify(key)}: {\n${Object.entries(wires)
    .map(([name, p]) => `    ${JSON.stringify(name)}: ${path(p)}`).join(',\n')}\n  }`
  return `{\n${Object.entries(data).map(config).join(',\n')}\n}\n`
}

// [{ file, key, name, path }]: wires' routes placed by hand (path null: back to the computed one), saved together. Only
// `.wires.json` files in the repo; each written whole once, then the watcher reloads the models reading it.
const saveRoutes = (req, res, next) => {
  if (req.method !== 'POST' || req.url !== '/routes') return next()
  let body = ''
  req.on('data', (chunk) => { body += chunk })
  req.on('end', () => {
    try {
      const routes = JSON.parse(body)
      if (!Array.isArray(routes)) throw new Error('expected a list of routes')
      const files = new Map()
      for (const { file, key, name, path } of routes) {
        const full = resolve(root, file)
        if (!file.endsWith('.wires.json') || relative(root, full).startsWith('..')) throw new Error(`not a routes file: ${file}`)
        if (path !== null && !(Array.isArray(path) && path.length >= 2 && path.every((p) => p.length === 3 && p.every(Number.isFinite)))) {
          throw new Error(`bad path for ${name}`)
        }
        if (!files.has(full)) files.set(full, { file, data: existsSync(full) ? JSON.parse(readFileSync(full, 'utf8')) : {} })
        const { data } = files.get(full)
        data[key] = { ...data[key] }
        if (path) data[key][name] = path
        else delete data[key][name]
        log(`route ${path ? 'saved' : 'reset'}: ${file} ${key} / ${name}`)
      }
      const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)))
      for (const [full, { data }] of files) {
        const next = sorted(Object.fromEntries(Object.entries(data).filter(([, w]) => Object.keys(w).length).map(([k, w]) => [k, sorted(w)])))
        const tmp = `${full}.${process.pid}.tmp`
        writeFileSync(tmp, routesText(next))
        renameSync(tmp, full)
      }
      res.setHeader('content-type', 'application/json')
      res.end('{"ok":true}')
    } catch (error) {
      log(`routes not saved: ${error.message}`)
      res.statusCode = 400
      res.end(error.message)
    }
  })
}

export const liveModels = () => ({
  name: 'veezbot-live-models',
  configureServer(server) {
    server.middlewares.use(saveRoutes)
    server.middlewares.use(serveModels)
    let pending = null
    const changed = new Set()
    server.watcher.on('all', (_, file) => {
      const relative = file.replaceAll('\\', '/').slice(root.replaceAll('\\', '/').length + 1)
      if (!/\.js$|\.wires\.json$/.test(relative) || !SOURCE_DIRS.includes(relative.split('/')[0])) return
      changed.add(relative)
      clearTimeout(pending)
      pending = setTimeout(() => {
        const files = [...changed]
        changed.clear()
        log(`changed: ${files.join(', ')}`)
        server.ws.send({ type: 'custom', event: CHANGE_EVENT, data: { files } })
      }, WATCH_DEBOUNCE_MS)
    })
  },
})
