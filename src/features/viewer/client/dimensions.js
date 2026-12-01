// VeezBot - veezbot.com
// Datasheet dimensions of the shown model: the overall size of its printed or bought bodies (ghosts left out), for
// every model, and the ones it declares (its dimensions() export, carried by the GLB). The value drawn is the distance
// between the declared points, never a typed number. Lengths in mm.

import * as THREE from 'three'
import { dispose, fmt, label, marker, segment, setSegment } from './annotations.js'

const COLOR = 0x8ee6a8
const DIAMETER_COLOR = 0xf49ac1
const SIZE_COLOR = 0x7a8a9e
const BEHIND_OPACITY = 0.05

// box: the bodies' bounding box. The size lines sit off its bottom front-left edges, at a gap growing with the model.
const sizeDimensions = (box) => {
  const { min, max } = box
  const gap = Math.max(...box.getSize(new THREE.Vector3()).toArray()) * 0.2 // past the declared ones, usually
  return [
    { name: 'x', from: [min.x, min.y, min.z], to: [max.x, min.y, min.z], offset: [0, -gap, 0] },
    { name: 'y', from: [max.x, min.y, min.z], to: [max.x, max.y, min.z], offset: [gap, 0, 0] },
    { name: 'z', from: [min.x, min.y, min.z], to: [min.x, min.y, max.z], offset: [-gap, -gap, 0] },
  ]
}

// Extension lines from the points out to the dimension line (pushed by offset), the line, its ends, its value.
const draw = ({ name, from, to, offset, kind }, { color, className }) => {
  const [a, b, shift] = [from, to, offset].map((p) => new THREE.Vector3(...p))
  const [a2, b2] = [a.clone().add(shift), b.clone().add(shift)]
  const group = new THREE.Group()
  const lines = segment(color, 3)
  setSegment(lines, a, a2, b, b2, a2, b2)
  // The same lines, faint, only where the part hides them (shown when the dimensions don't go through the part).
  const behind = new THREE.LineSegments(lines.geometry, new THREE.LineBasicMaterial({ color, transparent: true,
    opacity: BEHIND_OPACITY, depthFunc: THREE.GreaterDepth, depthWrite: false }))
  behind.userData.behind = true
  // A diameter's label beside the hole, not over it (the hole is often smaller than the label).
  const text = label(`datasheet ${className}`, kind === 'diameter' ? [-0.08, 1.25] : undefined)
  text.position.copy(a2).lerp(b2, 0.5)
  text.element.textContent = `${name} ${fmt(a.distanceTo(b))}`
  const ends = [a2, b2].map((p) => {
    const end = marker(color)
    end.position.copy(p)
    return end
  })
  for (const o of [lines, ...ends]) o.userData.front = true
  group.add(lines, behind, text, ...ends)
  return group
}

export const createDimensions = ({ scene }) => {
  const group = new THREE.Group()
  scene.add(group)

  let through = false // drawn over the part, else hidden behind it (faint)
  const applyThrough = () => group.traverse((o) => {
    if (o.userData.front) o.material.depthTest = !through
    if (o.userData.behind) o.visible = !through
  })

  const clear = () => { for (const d of [...group.children]) { group.remove(d); dispose(d) } }

  return {
    object: group,
    get visible() { return group.visible },
    toggle() {
      group.visible = !group.visible
      return group.visible
    },
    get through() { return through },
    toggleThrough() {
      through = !through
      applyThrough()
      return through
    },
    // declared: the model's dimensions (GLB scene extras), box: its bodies' bounding box.
    setModel(declared, box) {
      clear()
      for (const d of sizeDimensions(box)) group.add(draw(d, { color: SIZE_COLOR, className: 'size' }))
      for (const d of declared) {
        group.add(draw(d, d.kind === 'diameter' ? { color: DIAMETER_COLOR, className: 'diameter' } : { color: COLOR, className: 'declared' }))
      }
      applyThrough()
      console.log(`[dimensions] ${declared.length} declared: ${declared.map((d) => d.name).join(', ') || 'none'}`)
    },
    dispose() {
      clear()
      scene.remove(group)
    },
  }
}
