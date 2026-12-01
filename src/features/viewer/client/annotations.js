// VeezBot - veezbot.com
// What the viewer draws over a model (measures, dimensions): points, lines and HTML labels, all over the geometry
// (no depth test) so they stay readable through a part. Lengths in mm.

import * as THREE from 'three'
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'

export const fmt = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)
export const xyz = (p) => `x ${fmt(p.x)}  y ${fmt(p.y)}  z ${fmt(p.z)}`

const overlay = (object) => {
  object.renderOrder = 999
  object.material.depthTest = false
  object.material.transparent = true
  return object
}
export const marker = (color) => overlay(new THREE.Points(
  new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)),
  new THREE.PointsMaterial({ color, size: 7, sizeAttenuation: false }),
))
// pairs: how many separate segments the line holds (one per two points).
export const segment = (color, pairs = 1) => overlay(new THREE.LineSegments(
  new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(6 * pairs, 3)),
  new THREE.LineBasicMaterial({ color }),
))
export const setSegment = (line, ...points) => {
  line.geometry.attributes.position.array.set(points.flatMap((p) => p.toArray()))
  line.geometry.attributes.position.needsUpdate = true
  line.geometry.computeBoundingSphere()
}
export const label = (className, center = [0.5, 0.5]) => {
  const div = document.createElement('div')
  div.className = className
  const object = new CSS2DObject(div)
  object.center.set(...center)
  return object
}

export const dispose = (object) => object.traverse((o) => {
  o.geometry?.dispose()
  o.material?.dispose()
  o.element?.remove()
})
