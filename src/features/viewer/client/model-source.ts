// VeezBot - veezbot.com
// Where the viewer reads the models: /models/index.json and /models/<id>.glb, static files of the built site (written
// by `pnpm build`) or, in dev, evaluated live by scripts/vite-models.mjs, which also signals source changes.

export type ModelEntry = { id: string; name: string; category: string }

const CHANGE_EVENT = 'models:change'

const log = (message: string) => console.info(`[models] ${message}`)

export const fetchModelIndex = async (): Promise<ModelEntry[]> => {
  const res = await fetch('/models/index.json', { cache: 'no-store' })
  if (!res.ok) throw new Error(`Model list: HTTP ${res.status}`)
  return res.json()
}

// The error body is the model's evaluation stack in dev: shown as is.
export const fetchModelGlb = async (id: string): Promise<ArrayBuffer> => {
  const res = await fetch(`/models/${id}.glb`, { cache: import.meta.env.DEV ? 'no-store' : 'default' })
  if (!res.ok) throw new Error((await res.text()) || `${id}: HTTP ${res.status}`)
  return res.arrayBuffer()
}

// Dev only (a no-op on the built site): fn(files) after a model or lib source changed.
export const onModelsChange = (fn: (files: string[]) => void) => {
  const hot = import.meta.hot
  if (!hot) return () => {}
  const listener = ({ files }: { files: string[] }) => {
    log(`changed: ${files.join(', ')}`)
    fn(files)
  }
  hot.on(CHANGE_EVENT, listener)
  return () => hot.off(CHANGE_EVENT, listener)
}
