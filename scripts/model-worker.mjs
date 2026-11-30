// VeezBot - veezbot.com
// One model evaluated in a worker thread of its own, for the viewer's dev server (scripts/vite-models.mjs): posts
// { glb } (an ArrayBuffer) and whether it came from the cache (scripts/glb-cache.mjs), or { error }, then ends, its
// kernel with it.

import { parentPort, workerData } from 'node:worker_threads'
import { cachedGlb, storeGlb } from './glb-cache.mjs'
import { evaluate, listModels, toGlb } from './models.mjs'

try {
  const model = listModels().find((m) => m.id === workerData.id)
  const cached = cachedGlb(model.id)
  const glb = cached ?? toGlb(await evaluate(model))
  if (!cached) storeGlb(model.id, glb)
  const buffer = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength)
  parentPort.postMessage({ glb: buffer, cached: Boolean(cached) }, [buffer])
} catch (error) {
  parentPort.postMessage({ error: { message: error.message, stack: error.stack } })
}
