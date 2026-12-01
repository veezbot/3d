// VeezBot - veezbot.com
// The 3D stage: the imperative viewer (features/viewer/client/viewer.js) in a div, its toolbar and status line. In
// dev, a source change reloads the shown model, keeping the camera and the measures.

import { useEffect, useRef, useState } from 'react'
import { createViewer } from '#/features/viewer/client/viewer.js'
import { fetchModelGlb, onModelsChange } from '#/features/viewer/client/model-source'

type ViewerHandle = ReturnType<typeof createViewer>

const TOOLS = [
  { key: 'f', label: 'Fit', title: 'Fit view (F)', run: (v: ViewerHandle) => v.fit(), on: null },
  { key: 'w', label: 'Wire', title: 'Wireframe (W)', run: (v: ViewerHandle) => v.toggleWireframe(), on: 'wireframe' },
  { key: 'g', label: 'Grid', title: 'Grid (G)', run: (v: ViewerHandle) => v.toggleGrid(), on: 'grid' },
  { key: 'h', label: 'Hardware', title: 'Held hardware, see-through (H)', run: (v: ViewerHandle) => v.toggleGhosts(), on: 'ghosts' },
  { key: 'x', label: 'X-ray', title: 'The part see-through (X): its holes and the held hardware through the walls',
    run: (v: ViewerHandle) => v.toggleXray(), on: 'xray' },
  { key: 'd', label: 'Dims', title: 'Dimensions (D): overall size, and the datasheet ones the model declares',
    run: (v: ViewerHandle) => v.toggleDimensions(), on: 'dimensions' },
  { key: 't', label: 'Through', title: 'Dimensions drawn through the part (T), else faint where it hides them',
    run: (v: ViewerHandle) => v.toggleDimensionsThrough(), on: 'dimensionsThrough' },
  { key: 'm', label: 'Measure', on: 'measuring', run: (v: ViewerHandle) => v.toggleMeasure(),
    title: 'Measure (M): click two points, snaps to hole centers and vertices. Esc: cancel, then clear' },
] as const

export function Stage({ modelId }: { modelId: string | null }) {
  const container = useRef<HTMLDivElement>(null)
  const viewer = useRef<ViewerHandle | null>(null)
  const [toggles, setToggles] = useState({ wireframe: false, grid: true, ghosts: true, xray: false, dimensions: true, dimensionsThrough: false, measuring: false })
  const [status, setStatus] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const v = createViewer(container.current!, { onChange: setToggles })
    viewer.current = v
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== document.body) return
      if (e.key === 'Escape') return v.clearMeasures()
      TOOLS.find((t) => t.key === e.key.toLowerCase())?.run(v)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      v.dispose()
      viewer.current = null
    }
  }, [])

  useEffect(() => {
    if (!modelId) return
    let stale = false
    const name = modelId.split('/').pop()
    const load = async (keepView: boolean) => {
      setStatus(`${name}: evaluating…`)
      const started = performance.now()
      try {
        const glb = await fetchModelGlb(modelId)
        if (stale || !viewer.current) return
        const size = await viewer.current.show(glb, { keepView })
        setError(null)
        setStatus(`${name} · ${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} mm · ` +
          `${(glb.byteLength / 1024).toFixed(0)} KB · ${Math.round(performance.now() - started)} ms · ${new Date().toLocaleTimeString()}`)
      } catch (e) {
        if (stale) return
        console.error(`[viewer] ${modelId} failed`, e)
        setError(e instanceof Error ? e.message : String(e))
        setStatus(`${name}: error`)
      }
    }
    load(false)
    const off = onModelsChange(() => load(true))
    return () => {
      stale = true
      off()
    }
  }, [modelId])

  return (
    <main ref={container} className="stage">
      <div className="tools">
        {TOOLS.map((t) => (
          <button key={t.key} type="button" title={t.title} className={t.on && toggles[t.on] ? 'on' : undefined}
            onClick={() => viewer.current && t.run(viewer.current)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="status">{status}</div>
      {error && <pre className="error">{error}</pre>}
    </main>
  )
}
