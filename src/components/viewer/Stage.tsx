// VeezBot - veezbot.com
// The 3D stage: the imperative viewer (features/viewer/client/viewer.js) in a div, its actions, display and joints panels,
// loading bar and status line. In dev, a source change reloads the shown model, keeping the camera and the measures.
// How the model is shown is the page's address (features/viewer/search.ts): what it is shown with, the printed parts'
// colors, the display switches, the turned joints, the camera; every change written back to it, to share it.

import { useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { createViewer } from '#/features/viewer/client/viewer.js'
import { fetchModelGlb, onModelsChange } from '#/features/viewer/client/model-source'
import { ACTIONS, toolForKey, type JointsState, type ViewerHandle, type ViewerState } from './viewer-tools'
import { DisplayPanel } from './DisplayPanel'
import { JointsPanel } from './JointsPanel'
import { LoadingBar, type Loading } from './LoadingBar'
import { Drawer } from './Drawer'
import { OptionsPanel } from './OptionsPanel'
import { ColorsPanel } from './ColorsPanel'
import { colorsOf, colorsText, displayOf, displayText, jointsOf, jointsText, sameSearch, viewOf, viewText, type ViewerSearch } from '#/features/viewer/search'

const JOINTS_WRITE_MS = 300 // the joints into the address once a slider rests
// The wire picked with the route tool (features/viewer/client/route.js).
type RouteState = { picked: { name: string; key: string; file: string; hand: boolean; corners: number; changed: boolean; reset: boolean } | null;
  pending: number; saving: boolean; error: string | null }

export function Stage({ modelId, search }: { modelId: string | null; search: ViewerSearch }) {
  const navigate = useNavigate()
  const shownKey = search.with ?? ''
  const shown = shownKey ? shownKey.split(',') : []
  const searchNow = useRef(search) // read when a model loads and by the viewer's callbacks
  searchNow.current = search
  // Only what changes, the rest of the address kept; an empty value taken out.
  const setSearch = (patch: ViewerSearch) => {
    const next = { ...searchNow.current, ...patch }
    if (sameSearch(next, searchNow.current)) return
    navigate({ to: '/$', params: { _splat: shownId.current ?? '' }, search: Object.fromEntries(Object.entries(next).filter(([, v]) => v)), replace: true })
  }
  const setSearchNow = useRef(setSearch)
  setSearchNow.current = setSearch
  const container = useRef<HTMLDivElement>(null)
  const viewer = useRef<ViewerHandle | null>(null)
  const shownId = useRef(modelId) // read by the viewer's callbacks, set once
  shownId.current = modelId
  const [toggles, setToggles] = useState<ViewerState>({ wireframe: false, grid: true, ghosts: true, xray: false,
    dimensions: true, dimensionsThrough: false, measuring: false, inspecting: false, routing: false, options: [], choices: [], explodable: false, shown: [],
    printed: [], paints: {}, printedColor: '#ffffff' })
  const [inspected, setInspected] = useState<{ line: string; copied: boolean } | null>(null)
  const [routed, setRouted] = useState<RouteState>({ picked: null, pending: 0, saving: false, error: null })
  const [joints, setJoints] = useState<JointsState>({ list: [], driving: false })
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState<Loading | null>(null)
  const [displayOpen, setDisplayOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const v = createViewer(container.current!, { onChange: setToggles, onJoints: setJoints, onInspect: (found: string) => {
      const line = `${shownId.current} · ${found}`
      setInspected({ line, copied: false })
      navigator.clipboard?.writeText(line).then(() => setInspected({ line, copied: true }), () => {})
    }, onRoute: (state: RouteState) => setRouted(state), onView: (view: { position: number[]; target: number[] }) => setSearchNow.current({ view: viewText(view) }),
    load: (id: string) => fetchModelGlb(id) })
    viewer.current = v
    const onKey = (e: KeyboardEvent) => {
      // Not while typing; a clicked tool button keeps the focus, its keys still work
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return
      if (v.flying) return // W A S D Q E move the camera
      if (e.key === 'Escape') return v.clearMeasures()
      // The route tool's keys: save, undo, redo
      const routeKey = (e.ctrlKey || e.metaKey) && v.state().routing && { s: v.saveRoutes, z: e.shiftKey ? v.redoRoute : v.undoRoute, y: v.redoRoute }[e.key.toLowerCase()]
      if (routeKey) {
        e.preventDefault()
        return routeKey()
      }
      toolForKey(e.key)?.run(v)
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
      const step = (next: Omit<Loading, 'name' | 'inPlace'>) => { if (!stale) setLoading({ name: name!, inPlace: keepView, ...next }) }
      step({ step: 'evaluating', ratio: null })
      setStatus(`${name}: loading…`)
      const started = performance.now()
      try {
        const glb = await fetchModelGlb(modelId, (loaded, total) =>
          step({ step: 'downloading', ratio: total ? Math.min(loaded / total, 1) : null }))
        if (stale || !viewer.current) return
        step({ step: 'building', ratio: null })
        const at = searchNow.current
        const size = await viewer.current.show(glb, { keepView, with: at.with ? at.with.split(',') : [] })
        if (stale) return
        if (!keepView) {
          for (const [name, angle] of jointsOf(at.joints)) viewer.current.setJoint(name, angle)
          const view = viewOf(at.view)
          if (view) viewer.current.setView(view)
        }
        setLoading(null)
        setError(null)
        setStatus(`${name} · ${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} mm · ` +
          `${(glb.byteLength / 1024).toFixed(0)} KB · ${Math.round(performance.now() - started)} ms · ${new Date().toLocaleTimeString()}`)
      } catch (e) {
        if (stale) return
        setLoading(null)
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

  useEffect(() => {
    viewer.current?.setShown(shownKey ? shownKey.split(',') : []).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [shownKey])
  useEffect(() => { viewer.current?.setPaints(colorsOf(search.colors)) }, [search.colors])
  useEffect(() => { viewer.current?.setDisplay(displayOf(search.display)) }, [search.display])
  // The switches and the joints as the viewer has them, into the address: its own state (the one rendered may still
  // be the one before the address's was applied), the joints once a model has some.
  useEffect(() => {
    const v = viewer.current
    if (!modelId || !v) return
    const display = displayText(v.state())
    if (display !== searchNow.current.display) setSearch({ display })
  }, [toggles])
  useEffect(() => {
    if (!modelId || joints.driving || joints.list.length === 0) return
    const timer = setTimeout(() => setSearchNow.current({ joints: jointsText(joints.list) }), JOINTS_WRITE_MS)
    return () => clearTimeout(timer)
  }, [joints])
  const showWith = (words: string[]) => setSearch({ with: words.join(',') || undefined })
  const paint = (part: string, color: string | null) => {
    const colors = { ...colorsOf(search.colors) }
    if (color) colors[part] = color
    else delete colors[part]
    setSearch({ colors: colorsText(colors) })
  }
  // An option or exploded, on or off.
  const toggleWord = (word: string) => showWith(shown.includes(word) ? shown.filter((w) => w !== word) : [...shown, word])
  // A choice's value: its others out of the list, the first (the default) left implicit.
  const pick = (name: string, value: string) => {
    const values = toggles.choices.find((c) => c.name === name)?.values ?? []
    const rest = shown.filter((w) => !values.includes(w))
    showWith(value === values[0] ? rest : [value, ...rest])
  }

  return (
    <main ref={container} className="stage">
      <div className="tools">
        <div className="actions">
          {ACTIONS.map((t) => (
            <button key={t.key} type="button" title={t.title} className={t.on && toggles[t.on] ? 'on' : undefined}
              onClick={() => viewer.current && t.run(viewer.current)}>
              {t.label} <kbd>{t.key.toUpperCase()}</kbd>
            </button>
          ))}
          <button type="button" className="drawer-toggle" aria-expanded={displayOpen} onClick={() => setDisplayOpen(!displayOpen)}>
            Display
          </button>
        </div>
        <Drawer side="right" open={displayOpen} onClose={() => setDisplayOpen(false)}>
          <OptionsPanel state={toggles} onToggle={toggleWord} onPick={pick} />
          <DisplayPanel state={toggles} viewer={() => viewer.current} />
          <ColorsPanel state={toggles} onPaint={paint} />
          <JointsPanel joints={joints} viewer={() => viewer.current} />
        </Drawer>
      </div>
      {loading && <LoadingBar loading={loading} />}
      {toggles.routing && (
        <div className="inspected">
          {routed.picked ? (
            <code>{routed.picked.name} · {routed.picked.key} · {routed.picked.corners} corners
              {routed.picked.reset ? ' · back to computed once saved' : routed.picked.changed ? ' · changed' : routed.picked.hand ? ' · placed by hand' : ''}</code>
          ) : <code>Drag a wire&apos;s corner to move it</code>}
          <span>{routed.error ?? (routed.saving ? 'Saving…' : routed.pending ? `${routed.pending} not saved` : 'All saved')}</span>
          {routed.picked?.hand && !routed.picked.reset && <button type="button" onClick={() => viewer.current?.resetRoute()}>Reset</button>}
          {routed.pending > 0 && <button type="button" onClick={() => viewer.current?.discardRoutes()}>Discard</button>}
          <button type="button" disabled={!routed.pending || routed.saving} onClick={() => viewer.current?.saveRoutes()}>Save <kbd>Ctrl S</kbd></button>
        </div>
      )}
      {toggles.inspecting && inspected && (
        <div className="inspected">
          <code>{inspected.line}</code>
          <span>{inspected.copied ? 'Copied' : 'Select to copy'}</span>
        </div>
      )}
      <div className="status">{status}</div>
      {error && <pre className="error">{error}</pre>}
    </main>
  )
}
