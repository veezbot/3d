// VeezBot - veezbot.com
// The shown model's joints (servos, wheels), only when it has some: a slider per joint with a range, one slider for
// every endless joint together (the wheels) and a switch that drives them, a reset to rest. The header folds it away.

import { useState } from 'react'
import type { JointsState, ViewerHandle } from './viewer-tools'

export function JointsPanel({ joints, viewer }: { joints: JointsState; viewer: () => ViewerHandle | null }) {
  const [open, setOpen] = useState(true)
  const ranged = joints.list.filter((j) => j.range)
  const endless = joints.list.filter((j) => !j.range)
  if (joints.list.length === 0) return null
  const run = (fn: (v: ViewerHandle) => void) => { const v = viewer(); if (v) fn(v) }
  const slider = (key: string, label: string, [min, max]: [number, number], angle: number, set: (v: ViewerHandle, a: number) => void) => (
    <label key={key} className="joint">
      <span className="joint-head"><span>{label}</span><span className="joint-angle">{Math.round(angle)}°</span></span>
      <input type="range" min={min} max={max} step={1} value={angle} onChange={(e) => run((v) => set(v, Number(e.target.value)))} />
    </label>
  )
  return (
    <section className="display-panel joints-panel">
      <button type="button" className="panel-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        Joints <span className="chevron">{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <>
          {ranged.map((j) => slider(j.name, j.name, j.range!, j.angle, (v, a) => v.setJoint(j.name, a)))}
          {endless.length > 0 && slider('endless', endless.length > 1 ? `${endless.length} wheels` : endless[0].name, [-180, 180],
            endless[0].angle, (v, a) => v.setEndless(a))}
          {endless.length > 0 && (
            <button type="button" role="switch" aria-checked={joints.driving} className="setting" onClick={() => run((v) => v.toggleDrive())}>
              <span className="setting-label">Drive</span>
              <span className="switch" />
            </button>
          )}
          <button type="button" className="setting" onClick={() => run((v) => v.resetJoints())}>
            <span className="setting-label">Rest</span>
          </button>
        </>
      )}
    </section>
  )
}
