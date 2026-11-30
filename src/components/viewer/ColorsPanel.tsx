// VeezBot - veezbot.com
// The printed parts' colors: one for all of them, one per part of the shown model, in the address (the stage's
// onPaint). The header folds it away.

import { useState } from 'react'
import type { ViewerState } from './viewer-tools'

export function ColorsPanel({ state, onPaint }: { state: ViewerState; onPaint: (part: string, color: string | null) => void }) {
  const [open, setOpen] = useState(false)
  const { printed, paints, printedColor } = state
  if (printed.length === 0) return null
  const row = (key: string, label: string, fallback: string) => (
    <label key={key} className="setting color">
      <span className="setting-label">{label}</span>
      <input type="color" value={paints[key] ?? fallback} onChange={(e) => onPaint(key, e.target.value)} />
      <button type="button" title="Back to the default" disabled={!paints[key]} onClick={() => onPaint(key, null)}>↺</button>
    </label>
  )
  return (
    <section className="display-panel">
      <button type="button" className="panel-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        Colors <span className="chevron">{open ? '▾' : '▸'}</span>
      </button>
      {open && row('all', 'All printed', printedColor)}
      {open && printed.map((part) => row(part, part, paints.all ?? printedColor))}
    </section>
  )
}
