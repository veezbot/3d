// VeezBot - veezbot.com
// What the shown model may be shown with, only when it may: its choices (one value each, the first the default), its
// options (the parts it may carry: lib/occ.js option()) and its exploded view (lib/occ.js level()), all in the page's
// `?with=` list. The header folds it away.

import { useState } from 'react'
import type { ViewerState } from './viewer-tools'

// `gripper` -> Gripper, `camera-leds` -> Camera leds.
const label = (name: string) => name.charAt(0).toUpperCase() + name.slice(1).replaceAll('-', ' ')

export function OptionsPanel({ state, onToggle, onPick }: { state: ViewerState; onToggle: (word: string) => void; onPick: (choice: string, value: string) => void }) {
  const [open, setOpen] = useState(true)
  const { choices, options, explodable, shown } = state
  if (choices.length === 0 && options.length === 0 && !explodable) return null
  const toggle = (word: string) => (
    <button key={word} type="button" role="switch" aria-checked={shown.includes(word)} className="setting" onClick={() => onToggle(word)}>
      <span className="setting-label">{label(word)}</span>
      <span className="switch" />
    </button>
  )
  return (
    <section className="display-panel">
      <button type="button" className="panel-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        Options <span className="chevron">{open ? '▾' : '▸'}</span>
      </button>
      {open && choices.map(({ name, values }) => {
        const picked = values.find((v) => shown.includes(v)) ?? values[0]
        return (
          <div key={name} role="radiogroup" aria-label={label(name)} className="choice">
            <span className="setting-label">{label(name)}</span>
            {values.map((v) => (
              <button key={v} type="button" role="radio" aria-checked={v === picked} className={v === picked ? 'on' : undefined} onClick={() => onPick(name, v)}>
                {label(v)}
              </button>
            ))}
          </div>
        )
      })}
      {open && options.map(toggle)}
      {open && explodable && toggle('exploded')}
    </section>
  )
}
