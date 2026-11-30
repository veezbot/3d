// VeezBot - veezbot.com
// The stage's display settings: one switch per setting with its key, a sub-setting indented under its parent.
// The header folds it away.

import { useState } from 'react'
import { SETTINGS, type ViewerHandle, type ViewerState } from './viewer-tools'

export function DisplayPanel({ state, viewer }: { state: ViewerState; viewer: () => ViewerHandle | null }) {
  const [open, setOpen] = useState(true)
  return (
    <section className="display-panel">
      <button type="button" className="panel-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        Display <span className="chevron">{open ? '▾' : '▸'}</span>
      </button>
      {open && SETTINGS.map((s) => {
        const disabled = s.parent ? !state[s.parent] : false
        return (
          <button key={s.key} type="button" role="switch" aria-checked={state[s.on]} title={s.title} disabled={disabled}
            className={s.parent ? 'setting sub' : 'setting'} onClick={() => { const v = viewer(); if (v) s.run(v) }}>
            <span className="setting-label">{s.label}</span>
            <span className="switch" />
            <kbd>{s.key.toUpperCase()}</kbd>
          </button>
        )
      })}
    </section>
  )
}
