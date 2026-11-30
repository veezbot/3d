// VeezBot - veezbot.com
// Dev-only Vite plugin of the viewer: answers the model list and each model's GLB evaluated live (same paths as the
// static files of the built site: /models/index.json, /models/<id>.glb), and tells the page when a model source changes.

import { SOURCE_DIRS, evaluate, listModels, modelIndex, root, toGlb } from './models.mjs'

const CHANGE_EVENT = 'models:change' // read by src/features/viewer/client/model-source.ts
const WATCH_DEBOUNCE_MS = 150

const log = (...args) => console.log(`[models ${new Date().toLocaleTimeString()}]`, ...args)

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
    const glb = toGlb(await evaluate(model, { fresh: true }))
    log(`${model.source} evaluated in ${Date.now() - started} ms`)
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

export const liveModels = () => ({
  name: 'veezbot-live-models',
  configureServer(server) {
    server.middlewares.use(serveModels)
    let pending = null
    const changed = new Set()
    server.watcher.on('all', (_, file) => {
      const relative = file.replaceAll('\\', '/').slice(root.replaceAll('\\', '/').length + 1)
      if (!relative.endsWith('.js') || !SOURCE_DIRS.includes(relative.split('/')[0])) return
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
