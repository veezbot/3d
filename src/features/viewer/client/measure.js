// VeezBot - veezbot.com
// Measure tool of the viewer: click two points, read their distance and deltas; hover a point for its coordinates.
// Points as pick.js finds them (snapped to hole centers and vertices).

import * as THREE from 'three'
import { createPicker } from './pick.js'
import { dispose, fmt, label as htmlLabel, marker as point, segment as line, setSegment, xyz } from './annotations.js'

const CLICK_PX = 4 // a pointer moving more between down and up was orbiting the view
const COLOR = 0xffd166

const marker = () => point(COLOR)
const segment = () => line(COLOR)
const label = (className, center) => htmlLabel(`dim ${className}`, center)
const distanceText = (a, b) => {
  const d = b.clone().sub(a)
  return `${fmt(d.length())} mm\nΔx ${fmt(Math.abs(d.x))}  Δy ${fmt(Math.abs(d.y))}  Δz ${fmt(Math.abs(d.z))}`
}
const pointText = ({ point, circle }) => (circle ? `${xyz(point)}\nØ ${fmt(2 * circle.radius)} center` : xyz(point))

export const createMeasure = ({ scene, camera, canvas }) => {
  const picker = createPicker({ camera, canvas })
  const done = new THREE.Group() // finished measures
  const live = new THREE.Group() // hover point, start point and the line following the pointer
  scene.add(done, live)

  const cursor = marker()
  const cursorLabel = label('hover', [-0.06, 1.15])
  const startMarker = marker()
  const band = segment()
  live.add(cursor, cursorLabel, startMarker, band)

  let model = null
  let circles = []
  let enabled = false
  let start = null // { point, circle } of the first click
  let down = null

  const refreshLive = (pick) => {
    cursor.visible = cursorLabel.visible = enabled && Boolean(pick)
    startMarker.visible = band.visible = enabled && Boolean(start)
    if (start) startMarker.position.copy(start.point)
    if (!pick) return
    cursor.position.copy(pick.point)
    cursorLabel.position.copy(pick.point)
    cursorLabel.element.textContent = start ? distanceText(start.point, pick.point) : pointText(pick)
    if (start) setSegment(band, start.point, pick.point)
  }

  const pick = (event) => picker(event, model, circles)

  const clearDone = () => { for (const m of [...done.children]) { done.remove(m); dispose(m) } }

  const add = (a, b) => {
    const measure = new THREE.Group()
    const line = segment()
    setSegment(line, a.point, b.point)
    const text = label('done')
    text.position.copy(a.point).lerp(b.point, 0.5)
    text.element.textContent = distanceText(a.point, b.point)
    const ends = [a, b].map(({ point }) => {
      const end = marker()
      end.position.copy(point)
      return end
    })
    measure.add(line, text, ...ends)
    done.add(measure)
    console.log(`[measure] ${a.point.toArray().map(fmt).join(' ')} -> ${b.point.toArray().map(fmt).join(' ')}: ${fmt(a.point.distanceTo(b.point))} mm`)
  }

  const listening = new AbortController()
  const { signal } = listening
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY] }, { signal })
  canvas.addEventListener('pointermove', (e) => { if (enabled) refreshLive(pick(e)) }, { signal })
  canvas.addEventListener('pointerleave', () => refreshLive(null), { signal })
  canvas.addEventListener('pointerup', (e) => {
    const click = down && e.button === 0 && Math.hypot(e.clientX - down[0], e.clientY - down[1]) <= CLICK_PX
    down = null
    if (!enabled || !click) return
    const p = pick(e)
    if (!p) return
    if (start) add(start, p)
    start = start ? null : p
    refreshLive(p)
  }, { signal })

  // Esc: drops the started measure, else every finished one.
  const clear = () => {
    if (start) start = null
    else clearDone()
    refreshLive(null)
  }

  return {
    get enabled() { return enabled },
    toggle() {
      enabled = !enabled
      start = null
      canvas.style.cursor = enabled ? 'crosshair' : ''
      refreshLive(null)
      return enabled
    },
    clear,
    // keep: a reload after a code change keeps the measures (the same points, to compare with the new geometry).
    setModel(object, list, { keep = false } = {}) {
      model = object
      circles = list.map((c) => ({ center: new THREE.Vector3(...c.center), radius: c.radius, mesh: c.mesh }))
      start = null
      if (!keep) clearDone()
      refreshLive(null)
    },
    dispose() {
      listening.abort()
      scene.remove(done, live)
      dispose(done)
      dispose(live)
    },
  }
}
