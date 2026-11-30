// VeezBot - veezbot.com
// Moving through the view as in a game engine's editor, no mode: the left mouse button held, a press of W A S D (forward,
// left, back, right) or Q E (down, up; Shift: faster) moves the camera, and from then on until it is released the drag
// looks around from the camera itself instead of turning about the orbit's point; released, the orbit turns about the
// point as far ahead as before. A press without those keys orbits as ever; the wheel moves forward and back at the
// keys' pace; the right button keeps panning. Units: mm.
// One speed for both, a share of the distance to the point turned about: slow near a detail, fast from afar. The
// orbit controls' own zoom only scaled that distance, crawling near the point and never passing it, while the keys
// went at the model's size: the two disagreed.

import * as THREE from 'three'

const SPEED = 1 // the distance to the point turned about, per second
const FAST = 3
const WHEEL = 0.15 // that distance, per wheel notch
const NOTCH = 100 // a wheel notch, in pixels
const NEAREST = 0.02 // the model's size: the least distance kept to the point turned about
const SLOWEST = 0.1 // the model's size: the least distance the speed is a share of (past the point, it still moves)
const LOOK = 0.004 // radians per pixel
const PITCH_LIMIT = 0.02 // radians short of straight up or down
const MOVES = { w: [0, 0, 1], s: [0, 0, -1], a: [-1, 0, 0], d: [1, 0, 0], q: [0, -1, 0], e: [0, 1, 0] } // [right, up, forward]

/**
 * @param {{ camera: THREE.PerspectiveCamera, canvas: HTMLCanvasElement, controls: import('three/addons/controls/OrbitControls.js').OrbitControls }} stage
 * @param {() => number} size the shown model's size (mm)
 * @returns {{ readonly active: boolean, update(dt: number): void, dispose(): void }} active: the left button is held
 *   (the stage's key shortcuts stand aside); update: each frame.
 */
export const createFly = ({ camera, canvas, controls }, size) => {
  const held = new Set()
  let active = false // the left button held
  let flying = false // and a move key pressed since: the drag looks from the camera
  let distance = 0 // from the camera to the orbit's point, kept while flying
  controls.enableZoom = false // the wheel is ours

  const nearest = () => Math.max(size() * NEAREST, 0.05)
  const reach = () => Math.max(camera.position.distanceTo(controls.target), size() * SLOWEST, 0.5)
  const look = () => camera.getWorldDirection(new THREE.Vector3())

  const takeOff = () => {
    flying = true
    distance = camera.position.distanceTo(controls.target)
    controls.enabled = false // its drag stops; its pointerup still runs, its state stays clean
  }
  const end = () => {
    if (flying) {
      controls.target.copy(camera.position).addScaledVector(look(), distance)
      controls.enabled = true
    }
    active = flying = false
    held.clear()
  }

  const listening = new AbortController()
  const { signal } = listening
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 0) active = true }, { signal })
  window.addEventListener('pointerup', (e) => { if (e.button === 0) end() }, { signal })
  window.addEventListener('blur', end, { signal })
  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase()
    if (key === 'shift') held.add(key)
    if (active && MOVES[key]) {
      if (!flying) takeOff()
      held.add(key)
      e.preventDefault()
    }
  }, { signal })
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()), { signal })
  canvas.addEventListener('pointermove', (e) => {
    if (!flying) return
    const up = camera.up
    const dir = look().applyAxisAngle(up, -e.movementX * LOOK)
    const right = dir.clone().cross(up).normalize()
    const pitched = dir.clone().applyAxisAngle(right, -e.movementY * LOOK)
    if (Math.abs(pitched.dot(up)) < Math.cos(PITCH_LIMIT)) dir.copy(pitched)
    camera.lookAt(camera.position.clone().add(dir))
  }, { signal })
  // Forward: the camera alone, closing in on the point; at the nearest, the point goes ahead with it (it never stalls).
  // Back: the camera alone.
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault()
    const notches = (e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) / NOTCH
    const dir = look()
    camera.position.addScaledVector(dir, -notches * WHEEL * reach())
    const ahead = controls.target.clone().sub(camera.position).dot(dir)
    if (ahead < nearest()) controls.target.copy(camera.position).addScaledVector(dir, nearest())
  }, { signal, passive: false })

  return {
    get active() { return active },
    update(dt) {
      if (!flying) return
      const [r, u, f] = [...held].reduce((sum, k) => (MOVES[k] ? sum.map((v, i) => v + MOVES[k][i]) : sum), [0, 0, 0])
      if (!r && !u && !f) return
      const forward = look()
      const right = forward.clone().cross(camera.up).normalize()
      const step = SPEED * Math.max(distance, size() * SLOWEST, 0.5) * (held.has('shift') ? FAST : 1) * dt
      camera.position.add(right.multiplyScalar(r * step).addScaledVector(camera.up, u * step).addScaledVector(forward, f * step))
    },
    dispose() {
      listening.abort()
    },
  }
}
